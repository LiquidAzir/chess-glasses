// A second chess worker drives White through the real UI in disposable profiles.
const { chromium } = require('playwright');
const url = process.env.CHESS_URL || 'http://127.0.0.1:5273/';
(async () => {
  const browser = await chromium.launch();
  try {
    const cases = ['beginner', 'novice', 'casual', 'maia600', 'maia1400', 'maia2500'];
    async function run() {
      while (cases.length) {
        const level = cases.shift(),
          p = await browser.newPage({ viewport: { width: 600, height: 600 }, serviceWorkers: 'block' });
        await p.goto(url);
        await p.waitForFunction(() => window.render_game_to_text);
        const result = await p.evaluate(async (level) => {
          const { Engine } = await import('./compass/stockfish.js'),
            { Chess } = await import('./chess-rules.js');
          const ref = new Chess(),
            engine = new Engine();
          const act = (id) => document.querySelector('[data-action="' + id + '"]').click();
          const state = () => JSON.parse(render_game_to_text());
          act('play');
          if (level.startsWith('maia')) act('family-maia');
          act('diff-' + level);
          act('side-w');
          for (let n = 0; n < 240; n++) {
            const save = JSON.parse(localStorage.getItem('mrbd_chess_v1'));
            if (save?.moves.length !== n * 2) throw Error('Unexpected ply');
            const value = await engine.best(save.initialFen, save.moves, 'expert', false, 100);
            for (const square of [value.slice(0, 2), value.slice(2, 4)])
              document.getElementById('square-' + square).click();
            if (value.length > 4) act('promote-' + value[4]);
            const end = performance.now() + 35000;
            while (
              state().screen !== 'over' &&
              state().turn === 'b' &&
              !state().modal &&
              performance.now() < end
            )
              await new Promise((r) => setTimeout(r, 25));
            if (state().modal) throw Error(level + ' ' + state().modal);
            if (state().screen === 'over') {
              const moves = JSON.parse(localStorage.getItem('mrbd_chess_result')).moves;
              for (const m of moves) ref.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
              if (!ref.isGameOver()) throw Error('Early end');
              return [
                moves.length,
                document.getElementById('over-result').textContent,
                document.getElementById('over-detail').textContent,
              ];
            }
          }
          throw Error('Match too long');
        }, level);
        console.log(level, ...result);
        await p.close();
      }
    }
    await Promise.all([run(), run()]);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
