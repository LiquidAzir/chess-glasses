const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  fs = require('node:fs');
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 600, height: 600 } });
    p.setDefaultTimeout(10000);
    const dir = process.env.CHECK_DIR || '../checks/chess27';
    fs.mkdirSync(dir, { recursive: true });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.log('error', e.message, e.stack?.slice(0, 280));
    });
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text().slice(0, 180));
    });
    const act = (a) => p.click('[data-action="' + a + '"]'),
      k = (key) => p.keyboard.press(key),
      sq = (s) => p.click('[data-sq="' + s + '"]'),
      wait = (t) => p.waitForTimeout(t),
      state = () => p.evaluate(() => JSON.parse(render_game_to_text())),
      shot = (name) => p.screenshot({ path: require('path').join(dir, name + '.png') });
    const url = process.env.CHESS_URL || 'http://127.0.0.1:5273/';
    await p.goto(url);
    await p.waitForFunction(() => window.render_game_to_text);

    const { LICHESS, TACTICS, MATES, knightMoves, knightDistance } = await import('../compass/academy.js');
    const { Chess } = await import('../chess-rules.js');
    const { PUZZLE_THEMES, inTheme } = await import('../compass/puzzle-sets.js');
    const puzzles = new Map([...LICHESS, ...TACTICS, ...MATES].map((x) => [x.id, x]));
    const move = async (u) => {
      await sq(u.slice(0, 2));
      await sq(u.slice(2, 4));
      if (u[4]) await act('promote-' + u[4]);
    };
    const esc = () => k('Escape');
    const waitFor = (fn) => p.waitForFunction(fn, null, { timeout: 12000 });
    const human = () =>
      waitFor(() => {
        const s = JSON.parse(render_game_to_text());
        return s.turn === s.human && !s.thinking && !s.modal;
      });
    const ready = () => waitFor(() => !!window.render_game_to_text);
    const reload = async () => {
      await p.reload();
      await ready();
    };
    const reset = async (save) => {
      await p.evaluate((save) => {
        localStorage.clear();
        if (save) localStorage.setItem('mrbd_chess_v1', JSON.stringify(save));
      }, save);
      await reload();
    };
    const progress = () => p.evaluate(() => JSON.parse(localStorage.getItem('mrbd_chess_training')).progress);
    const train = async () => (await state()).training;
    const solve = async () => {
      const t = await train(),
        moves = puzzles.get(t.id).solution;
      for (let i = t.step; i < moves.length; i += 2) await move(moves[i]);
      assert.equal((await train()).status, 'solved');
    };
    const answer = async () => {
      await act('open-pause');
      await act('answer');
      assert.equal((await train()).status, 'answer');
    };
    const to = async (action) => {
      await act('open-pause');
      await act(action);
    };
    await waitFor(() => !!navigator.serviceWorker.controller);
    await p.context().setOffline(true);
    await reload();
    await shot('home');
    await act('display');
    await act('boards');
    await shot('boards');
    await act('board-plum');
    await act('sets');
    await shot('sets');
    await act('pieces-arcade');
    await act('position');
    await act('markers');
    await esc();
    await reload();
    assert.equal((await state()).display.board, 'plum');
    await act('play');
    await act('family-maia');
    await shot('maia');
    assert.equal(await p.locator('[data-action^="diff-"]').count(), 20);
    await act('diff-maia1600');
    await act('side-b');
    await human();
    await shot('offline-maia');
    assert.equal((await state()).flipped, false);
    await to('difficulty');
    await act('family-stockfish');
    assert.equal(await p.locator('[data-action^="diff-"]').count(), 11);
    await act('diff-novice');
    await move('e7e5');
    await human();
    const fen = (await state()).fen;
    await reload();
    assert.equal((await state()).fen, fen);
    await to('display');
    await act('evaluation');
    await esc();
    await act('resume');
    await waitFor(() => document.getElementById('status-text').textContent.includes('Eval'));
    await to('hint');
    await waitFor(() => JSON.parse(render_game_to_text()).selected);
    assert.equal((await state()).fen, fen);
    await shot('hint');
    await esc();
    await to('log');
    await shot('log');
    await esc();
    await act('switch-side');
    await act('side-w');
    await esc();
    await esc();
    await act('resume');
    assert.equal((await state()).fen, fen);
    await to('puzzles');
    await act('set-mix');
    await solve();
    const first = await train();
    assert.ok(first.auto && first.rating > 600);
    await wait(1600);
    assert.notEqual((await train()).id, first.id);
    await solve();
    await k('ArrowLeft');
    const held = await train();
    await wait(1550);
    assert.equal((await train()).id, held.id);
    assert.ok(!held.auto);
    await act('next-puzzle');
    await answer();
    assert.equal((await train()).streak, 0);
    const miss = await train();
    await wait(1550);
    assert.equal((await train()).id, miss.id);
    await to('puzzles');
    await act('toggle-auto');
    await act('offset');
    await act('offset-harder');
    await shot('trainer');
    for (const kind of ['mateIn2', 'fork', 'pin', 'skewer', 'backRank']) {
      await act('themes');
      await act('set-' + kind);
      const t = await train(),
        puzzle = puzzles.get(t.id);
      assert.ok(
        inTheme(
          puzzle.tags,
          PUZZLE_THEMES.find((x) => x.id === kind),
        ),
      );
      if (kind === 'mateIn2') {
        await move(puzzle.solution[0]);
        const before = await state();
        assert.equal(before.training.step, 2);
        await reload();
        assert.equal((await state()).fen, before.fen);
        assert.equal((await train()).step, 2);
        await shot('saved-puzzle');
      }
      await solve();
      assert.equal((await train()).auto, false);
      await act('next-puzzle');
      const answerMove = puzzles.get((await train()).id).solution[0];
      const wrong = new Chess((await state()).fen)
        .moves({ verbose: true })
        .find((m) => m.lan !== answerMove && !m.san.endsWith('#'));
      if (wrong && wrong.lan !== answerMove) {
        await move(wrong.lan);
        assert.equal((await train()).status, 'miss');
      } else await answer();
      await to('puzzles');
    }
    await act('set-survival');
    const initial = (await train()).rating;
    await solve();
    await act('next-puzzle');
    for (let i = 0; i < 3; i++) {
      await answer();
      if (i < 2) await act('next-puzzle');
    }
    assert.equal((await train()).rating, initial);
    assert.equal((await progress()).survival, 1);
    await shot('run-over');
    await to('puzzles');
    await act('set-daily');
    await solve();
    const daily = await progress();
    assert.equal(daily.daily.streak, 1);
    assert.equal(daily.puzzles, initial);
    await act('next-puzzle');
    assert.equal((await train()).kind, 'mix');
    await to('puzzles');
    await act('set-daily');
    await answer();
    assert.deepEqual((await progress()).daily, daily.daily);
    await to('puzzles');
    await act('continue');
    assert.equal((await state()).fen, fen);
    console.log('PASS offline, themes, saved match, hint, eval, auto, puzzle resume, survival and daily');
    await to('academy');
    await act('set-coordinates');
    await sq((await train()).goal);
    assert.equal((await train()).status, 'solved');
    await to('academy');
    await act('set-knight');
    await shot('knight');
    while (!(await train()).status) {
      const t = await train(),
        x = t.path.at(-1);
      const d = knightDistance(x, t.goal);
      await sq(knightMoves(x).find((s) => knightDistance(s, t.goal) === d - 1));
    }
    assert.equal((await train()).status, 'solved');
    for (const kind of ['mate', 'tactics']) {
      await to('academy');
      await act('set-' + kind);
      await solve();
      assert.ok((await progress()).rating[kind] > 600);
    }
    await to('academy');
    await act('studies');
    await act('study-0');
    await k('ArrowRight');
    await k('Enter');
    await k('ArrowLeft');
    assert.equal((await state()).study, 1);
    await shot('study');
    await esc();
    await esc();
    await act('continue');
    assert.equal((await state()).fen, fen);
    await reset();
    await act('blitz');
    await act('time-1');
    await act('diff-beginner');
    await act('side-w');
    assert.equal((await state()).clock.started, false);
    await move('e2e4');
    await human();
    assert.ok((await state()).clock.w > 63000);
    await shot('blitz');
    await act('open-pause');
    const paused = (await state()).clock;
    await wait(300);
    assert.deepEqual((await state()).clock, paused);
    for (const a of ['undo', 'hint']) assert.ok(await p.isDisabled('[data-action=' + a + ']'));
    await act('to-menu');
    const timed = await p.evaluate(() => JSON.parse(localStorage.getItem('mrbd_chess_v1')));
    timed.clock.w = 450;
    await reset(timed);
    await act('continue');
    await p.waitForSelector('#over-result');
    assert.equal(await p.innerText('#over-result'), 'Time out');
    console.log('PASS academy levels, knight shortest path, studies, live blitz, pause, increment and flag');
    const fool = new Chess();
    for (const m of ['f3', 'e5', 'g4', 'Qh4#']) fool.move(m);
    await reset({ pgn: fool.pgn(), human: 'w', difficulty: 'expert' });
    await act('continue');
    await act('review');
    await act('back');
    assert.equal((await state()).screen, 'over');
    await act('review');
    await waitFor(() => JSON.parse(render_game_to_text()).mode === 'review');
    assert.ok((await state()).review.count >= 1);
    await shot('played');
    await k('Enter');
    await shot('better');
    assert.equal((await state()).review.better, true);
    await esc();
    await p.context().grantPermissions(['clipboard-write', 'clipboard-read']);
    await act('copy');
    const text = await p.evaluate(() => navigator.clipboard.readText());
    assert.match(text, /Qh4#/);
    assert.match(text, /0-1/);
    await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await act('copy');
    await shot('export');
    assert.equal((await state()).screen, 'pgn');
    assert.deepEqual(errors, []);
    console.log('PASS review, cancel, better move, PGN clipboard and fallback');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
