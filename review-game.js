import { Chess } from './chess-rules.js';
import { uci, asMove } from './compass/game.js';
import { reviewBudget, mistake, pickMistakes, centipawns } from './compass/review.js';

export async function reviewGame(game, engine, progress) {
  const moves = game.history(),
    line = moves.map(uci),
    found = [];
  const mine = moves.flatMap((m, i) => (m.color === game.side ? [i] : []));
  const time = reviewBudget(mine.length);
  for (const [n, i] of mine.entries()) {
    progress(n + 1, mine.length);
    const before = await engine.evaluate(game.initialFen, line.slice(0, i), time);
    if (!before.best || before.best === line[i]) continue;
    const after = new Chess(moves[i].after);
    if (after.isCheckmate()) continue;
    const isDraw = after.isGameOver() || (game.chess.isThreefoldRepetition() && i === line.length - 1);
    const score = isDraw
      ? 0
      : -centipawns(await engine.evaluate(game.initialFen, line.slice(0, i + 1), time));
    found.push(mistake(i, line[i], before.best, centipawns(before), score));
  }
  return pickMistakes(found).map((m) => {
    const played = moves[m.ply];
    return { ...m, played, best: new Chess(played.before).move(asMove(m.best)) };
  });
}
