// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Puzzle progress and the daily puzzle, opening names, the game-review arithmetic and PGN export.
import assert from 'node:assert/strict';
import { Chess } from '../chess-rules.js';
import { width as getTextWidth } from '../compass/text.js';
import { TACTICS, MATES, PUZZLES } from '../compass/academy.js';
import { DAILY_POOL, START_RATING, SOLVED_LIMIT, dailyPuzzle, dailyStreak, dateKey, dayNumber, decodeProgress, defaultProgress, nextPuzzle, recordResult } from '../compass/progress.js';
import { LICHESS } from '../compass/academy.js';
import { DIFFICULTIES, DIFFICULTY_OFFSET, PUZZLE_THEMES, SURVIVAL_LIVES, isPuzzleSet, pickPuzzle, puzzlePool, puzzleTarget, setLabel, survivalTarget } from '../compass/puzzles.js';
import { THEME_ORDER, inTheme } from '../compass/puzzle-sets.js';
import { OPENING_LINES } from '../compass/openings-data.js';
import { MAX_OPENING_PLIES, openingCount, openingName, shortOpening } from '../compass/openings.js';
import { centipawns, mistake, pickMistakes, reviewBudget, scoreLabel, severity, winChance } from '../compass/review.js';
import { gamePgn, pgnResult } from '../compass/pgn.js';
import { Game, newClock } from '../compass/game.js';
import { PANEL } from '../compass/layout.js';
import { PANEL_WIDTH } from '../compass/text.js';
let seed = 99;
const random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
// ---- progress
{
    const fresh = defaultProgress();
    assert.deepEqual(decodeProgress(null), fresh);
    assert.deepEqual(decodeProgress('not json'), fresh);
    assert.deepEqual(decodeProgress('{"rating":"high","solved":7,"daily":[]}'), fresh);
    assert.deepEqual(decodeProgress(JSON.stringify({ rating: { tactics: 99999, mate: -5 }, streak: 4, best: 2, solved: ['0000D', 'bad id!', 12, '0000D'], daily: { attempted: 'yesterday', solved: '2026-11-24', streak: 3, best: 1 } })), { rating: { tactics: 2400, mate: 400 }, streak: 4, best: 4, solved: ['0000D'], daily: { attempted: '', solved: '2026-11-24', streak: 3, best: 3 }, puzzles: 2400, survival: 0 }, 'Out-of-range values are clamped, never trusted');
    // Solving raises the level, missing lowers it, and a harder puzzle is worth more.
    const easy = TACTICS[0], hard = TACTICS.at(-1);
    const up = recordResult(fresh, easy, true), down = recordResult(fresh, easy, false), big = recordResult(fresh, hard, true);
    assert(up.rating.tactics > START_RATING && down.rating.tactics < START_RATING && big.rating.tactics > up.rating.tactics);
    assert.equal(up.rating.mate, START_RATING, 'Each puzzle type has its own level');
    assert.deepEqual([up.streak, up.best, up.solved], [1, 1, [easy.id]]);
    assert.deepEqual([down.streak, down.best, down.solved], [0, 0, []]);
    let p = fresh;
    for (let i = 0; i < 5; i++)
        p = recordResult(p, TACTICS[i], true);
    assert.deepEqual([p.streak, p.best], [5, 5]);
    p = recordResult(p, TACTICS[5], false);
    assert.deepEqual([p.streak, p.best], [0, 5], 'A miss ends the run and keeps the best');
    assert.deepEqual(fresh, defaultProgress(), 'Recording never changes the record it was given');
    assert.deepEqual(decodeProgress(JSON.stringify(p)), p, 'A saved record reads back unchanged');
    // The next puzzle is near the player's level, unsolved, and never the one just shown.
    for (const kind of ['tactics', 'mate'])
        for (const rating of [400, 600, 1000, 1500, 2000, 2400]) {
            const at = { ...fresh, rating: { tactics: rating, mate: rating } };
            for (let i = 0; i < 40; i++) {
                const previous = PUZZLES[kind][Math.floor(random() * PUZZLES[kind].length)], next = nextPuzzle(kind, at, previous, random);
                assert.equal(next.kind, kind);
                assert.notEqual(next, previous);
                assert(Math.abs(next.rating - rating) <= 260, `${kind} at ${rating} offered ${next.rating}`);
            }
        }
    const done = { ...fresh, solved: TACTICS.slice(0, 13).map(t => t.id) };
    for (let i = 0; i < 40; i++)
        assert(!done.solved.includes(nextPuzzle('tactics', done, null, random).id), 'Solved puzzles are not offered again');
    // Working through the whole set: every puzzle comes up, then the set starts over.
    let all = fresh;
    const seen = new Set();
    let previous = null;
    for (let i = 0; i < MATES.length; i++) {
        const next = nextPuzzle('mate', all, previous, random);
        assert(!seen.has(next.id), 'No repeats before the set is finished');
        seen.add(next.id);
        all = recordResult(all, next, true);
        previous = next;
    }
    assert.equal(seen.size, MATES.length);
    assert.equal(all.solved.length, 0, 'A finished set starts over');
    assert.equal(all.streak, MATES.length);
    assert(all.rating.mate > 1500, `Level climbs with the puzzles: ${all.rating.mate}`);
}
// ---- Puzzles mode
{
    const fresh = defaultProgress();
    // A record from before Puzzles mode starts its level at the tactics level; bad values are clamped.
    assert.equal(decodeProgress(JSON.stringify({ rating: { tactics: 1234, mate: 800 } })).puzzles, 1234);
    assert.deepEqual([decodeProgress('{"puzzles":99999,"survival":-3}').puzzles, decodeProgress('{"puzzles":99999,"survival":-3}').survival], [2400, 0]);
    assert.deepEqual([decodeProgress('{"puzzles":1777,"survival":31}').puzzles, decodeProgress('{"puzzles":1777,"survival":31}').survival], [1777, 31]);
    // Puzzles mode has its own level; Survival moves no level at all, but both count towards the streak.
    const puzzle = LICHESS[500], rated = recordResult(fresh, puzzle, true, false, '2026-12-17', 'puzzles'), plain = recordResult(fresh, puzzle, true, false, '2026-12-17', 'none');
    assert(rated.puzzles > START_RATING);
    assert.deepEqual(rated.rating, fresh.rating, 'The Academy levels are untouched');
    assert.deepEqual([plain.puzzles, plain.rating, plain.streak, plain.solved], [START_RATING, fresh.rating, 1, [puzzle.id]]);
    assert(recordResult(fresh, puzzle, false, false, '2026-12-17', 'puzzles').puzzles < START_RATING);
    // The solved list keeps the newest ids within its limit.
    let many = fresh;
    for (const p of LICHESS.slice(0, SOLVED_LIMIT + 20))
        many = recordResult(many, p, true, false, '2026-12-17', 'none');
    assert.equal(many.solved.length, SOLVED_LIMIT);
    assert.equal(many.solved.at(-1), LICHESS[SOLVED_LIMIT + 19].id);
    assert.deepEqual(decodeProgress(JSON.stringify(many)).solved, many.solved, 'A full solved list reads back whole');
    // Every theme has enough puzzles, each really of that theme, across the range.
    assert(isPuzzleSet('mix') && isPuzzleSet('survival') && !isPuzzleSet('nope') && PUZZLE_THEMES.every(t => isPuzzleSet(t.id)));
    assert.equal(new Set(PUZZLE_THEMES.map(t => t.id)).size, PUZZLE_THEMES.length);
    assert(PUZZLE_THEMES.length >= 25);
    for (const theme of PUZZLE_THEMES) {
        const pool = puzzlePool(theme.id);
        assert(pool.length >= 80, `${theme.label}: ${pool.length} puzzles`);
        assert(pool.every(p => inTheme(p.tags, theme)), theme.label);
        assert.equal(setLabel(theme.id), theme.label);
        assert(theme.id.startsWith('mateIn') || theme.id === 'oneMove' || pool.some(p => p.rating >= 2000), `${theme.label} has hard puzzles`);
        assert(theme.id === 'oneMove' || pool.some(p => p.rating < 800), `${theme.label} has easy puzzles`);
    }
    assert(puzzlePool('mateIn1').every(p => p.solution.length === 1 && p.kind === 'mate'));
    assert(puzzlePool('mateIn2').every(p => p.solution.length === 3 && p.kind === 'mate'));
    assert(puzzlePool('long').every(p => p.solution.length >= 5));
    assert(puzzlePool('oneMove').every(p => p.solution.length === 1 && p.kind === 'tactics'));
    assert.equal(puzzlePool('mix'), LICHESS);
    assert.equal(puzzlePool('survival'), LICHESS);
    assert(THEME_ORDER.every(t => !t.startsWith('mate')));
    // Picks are from the set, near the target, unsolved, and never the one just shown.
    for (const set of ['mix', 'fork', 'mateIn2', 'endgame', 'long', 'zugzwang'])
        for (const target of [500, 900, 1400, 1900, 2400]) {
            let previous = null;
            for (let i = 0; i < 25; i++) {
                const next = pickPuzzle(set, target, fresh, previous, random);
                assert(puzzlePool(set).includes(next));
                assert.notEqual(next, previous);
                assert(Math.abs(next.rating - target) <= 300, `${set} at ${target} offered ${next.rating}`);
                previous = next;
            }
        }
    const done = { ...fresh, solved: puzzlePool('pin').slice(0, 60).map(p => p.id) };
    for (let i = 0; i < 40; i++)
        assert(!done.solved.includes(pickPuzzle('pin', 600, done, null, random).id), 'Solved puzzles are not offered again');
    // A theme worked right through starts over instead of running dry.
    const allPins = { ...fresh, solved: puzzlePool('pin').map(p => p.id) };
    assert(puzzlePool('pin').includes(pickPuzzle('pin', 1500, allPins, null, random)));
    // Difficulty moves the target by the Lichess steps, and Survival climbs with every solve.
    assert.deepEqual(DIFFICULTIES.map(d => puzzleTarget({ ...fresh, puzzles: 1500 }, d)), [900, 1200, 1500, 1800, 2100]);
    assert.equal(DIFFICULTY_OFFSET.normal, 0);
    assert.equal(SURVIVAL_LIVES, 3);
    assert.equal(survivalTarget(0), 600);
    assert(survivalTarget(10) > survivalTarget(9));
    assert.equal(survivalTarget(1000), 2700);
}
// ---- daily puzzle
{
    assert.equal(dateKey(new Date(2026, 10, 24, 23, 59)), '2026-11-24');
    assert.equal(dateKey(new Date(2026, 0, 5, 0, 0)), '2026-01-05');
    assert.equal(dayNumber('2026-11-25') - dayNumber('2026-11-24'), 1);
    assert.equal(dayNumber('2027-01-01') - dayNumber('2026-12-31'), 1);
    assert.equal(dayNumber('2028-03-01') - dayNumber('2028-02-28'), 2);
    assert(DAILY_POOL.length >= 150, `Daily pool: ${DAILY_POOL.length}`);
    assert(DAILY_POOL.every(p => p.rating >= 900 && p.rating < 1700 && p.setup));
    assert.equal(dailyPuzzle('2026-11-24'), dailyPuzzle('2026-11-24'));
    assert.notEqual(dailyPuzzle('2026-11-24'), dailyPuzzle('2026-11-25'));
    const year = new Set(Array.from({ length: DAILY_POOL.length }, (_, i) => dailyPuzzle(dateKey(new Date(2026, 10, 24 + i))).id));
    assert.equal(year.size, DAILY_POOL.length, 'No daily puzzle repeats until the pool has been used up');
    const puzzle = dailyPuzzle('2026-11-24');
    let p = defaultProgress();
    p = recordResult(p, puzzle, true, true, '2026-11-24');
    assert.deepEqual(p.daily, { attempted: '2026-11-24', solved: '2026-11-24', streak: 1, best: 1 });
    assert.equal(p.rating[puzzle.kind], START_RATING, 'The daily puzzle does not move the level');
    const replay = recordResult(p, puzzle, false, true, '2026-11-24');
    assert.deepEqual(replay.daily, p.daily, 'Only the first attempt of the day counts');
    assert.equal(replay.streak, p.streak);
    p = recordResult(p, dailyPuzzle('2026-11-25'), true, true, '2026-11-25');
    assert.equal(p.daily.streak, 2);
    assert.equal(dailyStreak(p, '2026-11-25'), 2);
    assert.equal(dailyStreak(p, '2026-11-26'), 2, 'Still alive the next day');
    assert.equal(dailyStreak(p, '2026-11-27'), 0, 'A skipped day ends the run');
    const late = recordResult(p, dailyPuzzle('2026-11-28'), true, true, '2026-11-28');
    assert.deepEqual([late.daily.streak, late.daily.best], [1, 2]);
    const missed = recordResult(p, dailyPuzzle('2026-11-26'), false, true, '2026-11-26');
    assert.deepEqual([missed.daily.streak, missed.daily.best, missed.daily.solved], [0, 2, '2026-11-25']);
}
// ---- openings
{
    assert.equal(openingName([]), null);
    assert.equal(openingName(['a3', 'a6', 'h3', 'h6', 'Ra2']), openingName(['a3']), 'An unknown continuation keeps the last known name');
    assert.equal(openingName(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']), 'Italian Game');
    assert.equal(openingName(['e4', 'c5']), 'Sicilian Defense');
    assert.equal(openingName(['d4', 'd5', 'c4']), "Queen's Gambit");
    assert.equal(openingName(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']), 'Ruy Lopez');
    assert.equal(openingName(['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'd5']), 'Grunfeld Defense');
    assert.equal(openingName(['e4', 'e6']), 'French Defense');
    assert.equal(openingName(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+', 'Nc3', 'Nxe4', 'O-O']), openingName(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd4', 'exd4', 'cxd4', 'Bb4+']), 'Only the first twelve plies are looked up');
    // Every stored line is a playable game whose notation matches what the app produces, and every name fits one line.
    let previous = [], lines = 0, widest = '';
    for (const line of OPENING_LINES.trim().split('\n')) {
        const bar = line.indexOf('|'), moves = [...previous.slice(0, parseInt(line[0], 36)), ...line.slice(1, bar).split(' ')], name = line.slice(bar + 1);
        previous = moves;
        lines++;
        assert(moves.length >= 1 && moves.length <= MAX_OPENING_PLIES);
        assert(/^[\x20-\x7e]+$/.test(name), `ASCII name: ${name}`);
        const chess = new Chess();
        for (const san of moves)
            assert.equal(chess.move(san).san, san, `${name}: ${san}`);
        assert.equal(openingName(moves), name);
        const short = shortOpening(name);
        assert(short.length > 2 && getTextWidth(short) <= PANEL.width, `"${short}" fits`);
        assert(!short.endsWith(':') && !short.endsWith(','));
        if (getTextWidth(short) > getTextWidth(widest))
            widest = short;
    }
    assert.equal(lines, openingCount());
    assert(lines > 2500);
    assert.equal(shortOpening('Italian Game'), 'Italian Game');
    assert.equal(shortOpening('Sicilian Defense: Najdorf Variation, English Attack'), 'Sicilian Defense: Najdorf');
    assert.equal(shortOpening("Queen's Gambit Declined: Semi-Tarrasch Defense, Exchange Variation"), "Queen's Gambit Declined");
    assert.equal(shortOpening('A name that is far too long to fit on the panel in any of its forms whatsoever').endsWith('…'), true);
    console.log(`Openings: ${lines} lines; widest shown name "${widest}" ${getTextWidth(widest)}px of ${PANEL.width}px (budget ${PANEL_WIDTH}px).`);
}
// ---- review arithmetic
{
    assert.equal(centipawns({ cp: 35, mate: null }), 35);
    assert.equal(centipawns({ cp: 99999, mate: null }), 9000);
    assert.equal(centipawns({ cp: 0, mate: 3 }), 9997);
    assert.equal(centipawns({ cp: 0, mate: -2 }), -9998);
    assert(centipawns({ cp: 0, mate: 1 }) > centipawns({ cp: 0, mate: 5 }), 'A quicker mate is better');
    assert(centipawns({ cp: 0, mate: -1 }) < centipawns({ cp: 0, mate: -5 }));
    assert.equal(winChance(0), .5);
    assert(winChance(300) > .7 && winChance(300) < .8);
    assert(winChance(9997) > .999 && winChance(-9997) < .001);
    assert.equal(scoreLabel(0), 'Even');
    assert.equal(scoreLabel(-14), 'Even');
    assert.equal(scoreLabel(123), 'You +1.2');
    assert.equal(scoreLabel(-80), 'AI +0.8');
    assert.equal(scoreLabel(9000), 'You +90.0');
    assert.equal(scoreLabel(9997), 'You mate 3');
    assert.equal(scoreLabel(-9999), 'AI mate 1');
    assert.equal(severity(.35), 'BLUNDER');
    assert.equal(severity(.25), 'MISTAKE');
    assert.equal(severity(.12), 'SLIP');
    const list = [mistake(0, 'e2e4', 'd2d4', 20, 10), mistake(4, 'f1c4', 'f1b5', 50, -250), mistake(8, 'd1h5', 'g1f3', 0, -900), mistake(12, 'a2a3', 'a2a3', 0, -900),
        mistake(16, 'h2h4', 'c1e3', 900, 600), mistake(20, 'g2g4', 'e1g1', -100, -9998), mistake(24, 'b2b3', 'b2b4', 100, -60)];
    assert.deepEqual(pickMistakes(list).map(m => m.ply), [4, 8, 20], 'The three costliest moves, in game order');
    assert.deepEqual(pickMistakes(list, 2).map(m => m.ply), [8, 20]);
    assert.deepEqual(pickMistakes([list[0]]), [], 'Search noise is not a mistake');
    assert(list[4].loss < .1, 'Still winning easily is not flagged');
    assert(pickMistakes(list).every(m => m.played !== m.best));
    assert.equal(reviewBudget(1), 280);
    assert.equal(reviewBudget(40), 235);
    assert.equal(reviewBudget(200), 90);
    for (const moves of [1, 10, 40, 80, 150])
        assert(reviewBudget(moves) * moves * 1.7 <= Math.max(16_000, 90 * moves * 1.7) + moves * 1.7, 'A whole review stays near sixteen seconds of search');
}
// ---- PGN
{
    const game = new Game('w', 'club');
    for (const m of ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6', 'h5f7'])
        game.move(m);
    const pgn = gamePgn(game, new Date(2026, 10, 24));
    assert.equal(pgnResult(game), '1-0');
    assert.match(pgn, /\[Event "Chess Compass"\]/);
    assert.match(pgn, /\[Date "2026\.11\.24"\]/);
    assert.match(pgn, /\[White "Player"\]/);
    assert.match(pgn, /\[Black "Stockfish 18 Lite \(Club\)"\]/);
    assert.match(pgn, /\[Result "1-0"\]/);
    assert.match(pgn, /1\. e4 e5 2\. Qh5 Nc6 3\. Bc4 Nf6 4\. Qxf7# 1-0\s*$/);
    // The text loads back as the same game.
    const back = new Chess();
    back.loadPgn(pgn);
    assert.equal(back.fen(), game.chess.fen());
    assert.equal(back.history().length, 7);
    const black = new Game('b', 'beginner');
    black.move('e2e4');
    assert.equal(pgnResult(black), '*');
    assert.match(gamePgn(black), /\[White "Stockfish 18 Lite \(Beginner\)"\]/);
    assert.match(gamePgn(black), /1\. e4 \*\s*$/);
    black.clock = newClock(3);
    black.flagged = 'b';
    assert.equal(pgnResult(black), '1-0');
    assert.match(gamePgn(black), /\[TimeControl "180\+5"\]/);
    assert.match(gamePgn(black), /\[Termination "Time forfeit"\]/);
    black.flagged = 'w';
    assert.equal(pgnResult(black), '0-1');
    const draw = new Game('w', 'standard', '7k/5Q2/8/8/8/8/8/K7 b - - 0 1');
    assert.equal(pgnResult(draw), '1/2-1/2');
    assert.match(gamePgn(draw), /\[FEN "7k\/5Q2\/8\/8\/8\/8\/8\/K7 b - - 0 1"\]/);
    const before = game.chess.fen(), headers = JSON.stringify(game.chess.getHeaders());
    gamePgn(game);
    assert.equal(game.chess.fen(), before);
    assert.equal(JSON.stringify(game.chess.getHeaders()), headers, 'Exporting never touches the game itself');
}
console.log('Features passed: puzzle levels and streaks, set completion, daily puzzle calendar, opening names, review arithmetic and PGN export.');
