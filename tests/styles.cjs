const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const dir = process.env.CHECK_DIR || '../checks/chess-art';
const url = process.env.CHESS_URL || 'http://127.0.0.1:5273/';
(async () => {
  const browser = await chromium.launch();
  try {
    fs.mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const state = () => page.evaluate(() => JSON.parse(window.render_game_to_text()));
    const click = (a) => page.click(`[data-action="${a}"]`);
    const key = (k) => page.keyboard.press(k);
    const back = () => key('Escape');
    const shot = (name) => page.screenshot({ path: require('node:path').join(dir, `${name}.png`) });
    const reload = async () => {
      await page.reload();
      await page.waitForFunction(() => window.render_game_to_text);
    };
    await page.goto(url);
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60000 });
    await page.context().setOffline(true);
    await reload();
    // Render every position through the real offline renderer. Compare every occupied
    // square against a bare board, so a missing sprite can't silently pass the test.
    const counts = await page.evaluate(async () => {
      const { boards, sets, prepare, paintBoard } = await import('./art.js');
      const { Chess } = await import('./chess-rules.js');
      const boardIds = Object.keys(boards),
        setIds = Object.keys(sets);
      const game = new Chess(),
        empty = new Chess(),
        canvas = document.createElement('canvas');
      empty.clear();
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      function pixels(pos, board, set) {
        paintBoard(canvas, pos, false, { board, set, markers: true });
        return new Uint32Array(ctx.getImageData(0, 0, 500, 500).data.buffer);
      }
      const samples = new Set();
      await Promise.all(setIds.map(prepare));
      for (const board of boardIds) {
        const bare = pixels(empty, board, setIds[0]);
        for (const set of setIds) {
          const art = pixels(game, board, set);
          let sample = '';
          // Include bare center squares, since oversized tokens may cover every
          // sampled point inside a piece.
          for (let i = 250 * 500 + 15; i < 250 * 500 + 485; i += 9)
            sample += String.fromCharCode(art[i] & 65535, art[i] >>> 16);
          for (const rank of [0, 1, 6, 7])
            for (let file = 0; file < 8; file++) {
              let changed = 0;
              for (let y = 4; y < 56; y += 4)
                for (let x = 4; x < 56; x += 4) {
                  const i = (14 + rank * 59 + y) * 500 + 14 + file * 59 + x;
                  if (bare[i] !== art[i]) changed++;
                  if (y % 16 === 0 && x % 16 === 0)
                    sample += String.fromCharCode(art[i] & 65535, art[i] >>> 16);
                }
              if (changed < 8) throw new Error(`Missing ${board}/${set} piece at ${file},${rank}`);
            }
          samples.add(sample);
        }
      }
      return [boardIds.length, setIds.length, samples.size];
    });
    assert.deepEqual(counts, [24, 16, 384]);
    console.log('384 distinct offline combinations with 32 visible pieces each');
    await click('display');
    await shot('appearance');
    const original = (await state()).display;
    for (const [gallery, prefix, length] of [
      ['boards', 'board-', 24],
      ['sets', 'pieces-', 16],
      ['pairings', 'pair-', 24],
    ]) {
      await click(gallery);
      const previews = await page.evaluate(async (prefix) => {
        const rows = [...document.querySelectorAll(`button[data-action^="${prefix}"]`)];
        const seen = [];
        for (const row of rows) {
          row.focus();
          const strip = document.querySelector('#style-sample');
          const images = [...strip.querySelectorAll('img')];
          if (images.length !== 16) throw new Error('Missing preview');
          await Promise.all(images.map((img) => img.decode()));
          const { preview } = JSON.parse(window.render_game_to_text());
          if (
            !preview ||
            row.dataset.action !== prefix + (prefix === 'pieces-' ? preview.set : preview.board)
          )
            throw new Error('Incorrect preview');
          seen.push(preview);
        }
        return seen;
      }, prefix);
      assert.equal(previews.length, length);
      if (gallery === 'pairings') assert.equal(new Set(previews.map((s) => s.set)).size, 16);
      await key('ArrowLeft');
      assert.equal(
        (await state()).focus,
        await page
          .locator('.gallery .choice')
          .nth(length - 6)
          .getAttribute('data-action'),
      );
      await key('ArrowRight');
      await shot(gallery);
      await back();
      assert.deepEqual((await state()).display, original);
    }
    await click('shuffle');
    const offered = (await state()).preview;
    await click('again');
    const another = (await state()).preview;
    assert.notEqual(another.board, offered.board);
    assert.notEqual(another.set, offered.set);
    await back();
    assert.deepEqual((await state()).display, original);
    await click('shuffle');
    const selected = (await state()).preview;
    await click('use-shuffle');
    assert.deepEqual((await state()).display, { ...original, ...selected });
    await click('boards');
    await click('board-sakura');
    await click('sets');
    await click('pieces-deco');
    await reload();
    assert.deepEqual((await state()).display, { ...original, board: 'sakura', set: 'deco' });
    await click('play');
    await click('diff-beginner');
    await click('side-w');
    await page.click('[data-sq=e2]');
    const before = await state();
    await shot('independent');
    await click('open-pause');
    await click('display');
    await click('pairings');
    await click('pair-circuit');
    await back();
    await click('resume');
    const after = await state();
    assert.equal(after.fen, before.fen);
    assert.equal(after.selected, 'e2');
    assert.deepEqual(after.legalTargets, before.legalTargets);
    assert.deepEqual(after.display, { ...before.display, board: 'circuit', set: 'neon' });
    await shot('neon');
    await page.click('[data-sq=e4]');
    await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).turn === 'w');
    assert.notEqual((await state()).fen, before.fen);
    await reload();
    assert.deepEqual((await state()).display, after.display);
    await click('open-pause');
    await click('display');
    for (const width of [600, 390, 320]) {
      await page.setViewportSize({ width, height: width === 600 ? 600 : width === 390 ? 844 : 568 });
      for (const gallery of ['boards', 'sets', 'pairings']) {
        await click(gallery);
        await key('ArrowLeft');
        const visible = await page.evaluate(() => {
          const row = document.activeElement.getBoundingClientRect(),
            panel = document.querySelector('.gallery .choices'),
            box = panel.getBoundingClientRect();
          return (
            row.top >= box.top - 1 && row.bottom <= box.bottom + 1 && panel.scrollWidth <= panel.clientWidth
          );
        });
        assert.ok(visible, `${gallery} at width ${width}`);
        await back();
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      'Passed gallery previews, shortcuts, cancellation, shuffle, saved choices, paused game, AI reply and small layouts',
    );
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
