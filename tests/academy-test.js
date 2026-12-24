// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Every Academy position, solution and famous game is replayed with chess.js.
import assert from 'node:assert/strict';
import { Chess } from '../chess-rules.js';
import { TACTICS, MATES, LICHESS, FAMOUS_GAMES, THEMES, describeSolution, solvedFen, startFen, puzzleSide, puzzleMoves, judgeMove, knightMoves, knightDistance, knightPuzzle, pick, randomSquare } from '../compass/academy.js';
import { PANEL_WIDTH, width } from '../compass/text.js';
import { Game, formatClock, newClock, decode, TIME_CONTROLS } from '../compass/game.js';
import { files } from '../compass/navigation.js';
import { decodeSettings, DEFAULT_SETTINGS } from '../compass/settings.js';
// Every bundled puzzle: the Academy's starters and the whole Lichess set, including the longer puzzles only Puzzles mode plays.
const ALL = [...TACTICS.filter(p => !p.setup), ...MATES.filter(p => !p.setup), ...LICHESS];
assert(ALL.length >= 2500, `A few thousand puzzles: ${ALL.length}`);
assert.equal(new Set(ALL.map(p => p.id)).size, ALL.length, 'Puzzle ids are unique');
assert([...TACTICS, ...MATES].every(p => p.solution.length <= 3), 'The Academy keeps to one- and two-move puzzles');
assert.equal([...TACTICS, ...MATES].filter(p => p.setup).length, LICHESS.filter(p => p.solution.length <= 3).length);
for (const puzzle of ALL) {
    const tag = `puzzle ${puzzle.id}`;
    assert(/^[0-9A-Za-z]{1,8}$/.test(puzzle.id), tag);
    assert(puzzle.theme === '' ? puzzle.kind === 'tactics' : THEMES[puzzle.theme], `Theme label for ${puzzle.theme}`);
    assert(Number.isInteger(puzzle.rating) && puzzle.rating >= 400 && puzzle.rating < 2700, `${tag} rating`);
    assert([1, 3, 5, 7].includes(puzzle.solution.length), `${tag}: one to four moves to find`);
    assert.equal(puzzleMoves(puzzle), (puzzle.solution.length + 1) / 2);
    assert.equal(puzzle.kind === 'mate', puzzle.theme.startsWith('mate'), `${tag} kind`);
    assert.equal(puzzle.kind === 'mate', puzzle.tags.includes('mate') || puzzle.theme === 'mate', `${tag} tags`);
    // The player's side is to move after the opponent's set-up move, and never starts in a finished game.
    const side = puzzleSide(puzzle), game = new Game(side, 'standard', puzzle.fen);
    if (puzzle.setup) {
        assert.notEqual(new Chess(puzzle.fen).turn(), side, `${tag}: the opponent moves first`);
        game.move(puzzle.setup);
    }
    assert.equal(game.chess.fen(), startFen(puzzle));
    assert.equal(game.yourTurn, true, tag);
    if (puzzle.setup)
        assert.equal(game.recap().lastAiMove?.from + game.recap().lastAiMove.to, puzzle.setup.slice(0, 4), `${tag}: the set-up move shows as the last move`);
    // Play the whole line the way the app does: judge, play, reply.
    puzzle.solution.forEach((uci, step) => {
        if (step % 2) {
            game.move(uci);
            return;
        }
        assert(game.legal().some(m => m.from + m.to + (m.promotion ?? '') === uci), `${tag}: ${uci} is legal`);
        // The navigation must be able to reach the answer.
        assert(files(game).includes(uci[0]) && game.destinations(uci.slice(0, 2)).includes(uci.slice(2, 4)), `${tag}: ${uci} is reachable`);
        const last = step === puzzle.solution.length - 1;
        assert.equal(judgeMove(puzzle, game.chess.fen(), step, uci), last ? 'solved' : 'next', `${tag}: ${uci} judged`);
        const other = game.legal().map(m => m.from + m.to + (m.promotion ?? '')).find(m => m !== uci && judgeMove(puzzle, game.chess.fen(), step, m) === 'wrong');
        if (other)
            assert.equal(judgeMove(puzzle, game.chess.fen(), step, other), 'wrong');
        game.move(uci);
    });
    assert.equal(game.chess.fen(), solvedFen(puzzle), tag);
    if (puzzle.kind === 'mate')
        assert(game.chess.isCheckmate(), `${tag} mates`);
    const steps = describeSolution(puzzle);
    assert.equal(steps.length, puzzle.solution.length);
    steps.forEach((line, i) => { assert(width(line) <= PANEL_WIDTH, `${tag}: "${line}" fits`); assert.equal(line.startsWith('… '), i % 2 === 1); });
    if (puzzle.kind === 'mate')
        assert(/( mate|#)$/.test(steps.at(-1)), `${tag}: ${steps.at(-1)}`);
}
// Any mating move is accepted, not only the listed one; a move that is not legal is simply wrong.
{
    const twoMates = { id: 'x1', kind: 'mate', fen: '6k1/5ppp/8/8/8/8/8/R3R1K1 w - - 0 1', solution: ['e1e8'], theme: 'mate', description: '', rating: 500, tags: ['mate'] };
    assert.equal(judgeMove(twoMates, twoMates.fen, 0, 'a1a8'), 'solved');
    assert.equal(judgeMove(twoMates, twoMates.fen, 0, 'a1a7'), 'wrong');
    assert.equal(judgeMove(twoMates, twoMates.fen, 0, 'a1h8'), 'wrong');
}
for (const puzzle of TACTICS.filter(p => p.theme === 'backRank'))
    assert(new Chess(solvedFen(puzzle)).isCheckmate());
// Difficulty is spread across the whole range for both kinds.
for (const list of [TACTICS, MATES])
    for (let from = 500; from < 2200; from += 200)
        assert(list.filter(p => p.rating >= from && p.rating < from + 200).length >= 8, `Puzzles rated ${from}-${from + 200}`);
for (const game of FAMOUS_GAMES) {
    const chess = new Chess();
    for (const san of game.moves)
        assert.equal(chess.move(san).san, san, `${game.name}: ${san}`);
    assert(chess.isCheckmate(), `${game.name} ends in mate`);
}
// Knight paths.
assert.deepEqual(knightMoves('a1').sort(), ['b3', 'c2']);
assert.equal(knightMoves('d4').length, 8);
assert.equal(knightDistance('a1', 'a1'), 0);
assert.equal(knightDistance('a1', 'c2'), 1);
assert.equal(knightDistance('a1', 'h8'), 6);
let seed = 7;
const random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
for (let i = 0; i < 300; i++) {
    const p = knightPuzzle(random);
    assert(p.optimal >= 2 && p.optimal <= 4 && p.start !== p.target && knightDistance(p.start, p.target) === p.optimal);
    assert(/^[a-h][1-8]$/.test(randomSquare(random)));
}
for (let i = 0; i < 50; i++)
    assert.notEqual(pick(TACTICS, TACTICS[3], random), TACTICS[3], 'The next puzzle is never the same one');
assert.equal(pick(['only'], 'only'), 'only');
// Bullet clock model and saves.
assert.equal(formatClock(180_000), '3:00');
assert.equal(formatClock(59_001), '1:00');
assert.equal(formatClock(1), '0:01');
assert.equal(formatClock(0), '0:00');
assert.equal(formatClock(-5), '0:00');
TIME_CONTROLS.forEach((tc, i) => { const c = newClock(i); assert.deepEqual([c.w, c.b, c.increment, c.control, c.started], [tc.initial, tc.initial, tc.increment, i, false]); });
assert.equal(newClock(99).control, 2, 'Unknown time controls fall back to 3+0');
{
    const game = new Game('b', 'club');
    game.clock = newClock(3);
    game.clock.started = true;
    game.clock.w = 1234;
    game.move('e2e4');
    const copy = decode(JSON.stringify(game.save(true))).game;
    assert.deepEqual(copy.clock, game.clock);
    assert.equal(copy.flagged, null);
    assert.equal(copy.over, false);
    game.flagged = 'b';
    assert.equal(game.result(), 'You lost on time');
    assert.equal(decode(JSON.stringify(game.save(true))).game.result(), 'You lost on time');
    game.flagged = 'w';
    assert.equal(game.result(), 'You win on time');
    const plain = new Game('w', 'standard');
    assert.equal(decode(JSON.stringify(plain.save())).game.clock, null, 'Older saves without a clock stay untimed');
    const broken = JSON.parse(JSON.stringify(game.save()));
    broken.clock.w = 'soon';
    assert.equal(decode(JSON.stringify(broken)).game.clock, null, 'A damaged clock is ignored, not trusted');
}
// Board orientation follows the Position option, and navigation order follows the screen.
{
    const game = new Game('w', 'standard');
    assert.deepEqual(files(game), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
    game.view = 'b';
    assert.deepEqual(files(game), ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'], 'Flipped board lists columns left to right as drawn');
}
// Settings validation.
assert.deepEqual(decodeSettings(null), DEFAULT_SETTINGS);
assert.deepEqual(decodeSettings('not json'), DEFAULT_SETTINGS);
{
    const full = { playAs: 'random', level: 'expert', markers: true, position: 'top', timeControl: 5, evaluation: true, puzzleSet: 'fork', puzzleDifficulty: 'harder', autoNext: false };
    assert.deepEqual(decodeSettings(JSON.stringify(full)), full);
    assert.deepEqual(decodeSettings(JSON.stringify({ ...full, puzzleSet: 'survival' })).puzzleSet, 'survival');
}
assert.deepEqual(decodeSettings(JSON.stringify({ playAs: 'purple', level: 9, markers: 'yes', position: 'left', timeControl: 44, evaluation: 'on', puzzleSet: 'nonsense', puzzleDifficulty: 'impossible', autoNext: 'yes' })), DEFAULT_SETTINGS);
assert.deepEqual([DEFAULT_SETTINGS.puzzleSet, DEFAULT_SETTINGS.puzzleDifficulty, DEFAULT_SETTINGS.autoNext], ['mix', 'normal', true], 'Puzzles start on the mix, at the player level, moving on by themselves');
assert.equal(decodeSettings(JSON.stringify({ level: 'club' })).evaluation, false, 'Settings saved before the evaluation option keep it off');
console.log(`Academy passed: ${ALL.length} puzzles replayed (${TACTICS.length} Academy tactics, ${MATES.length} Academy mates, ${LICHESS.length} from Lichess), ${FAMOUS_GAMES.length} famous games, knight paths, bullet clock saves, orientation and settings.`);
