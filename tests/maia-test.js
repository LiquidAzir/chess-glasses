// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// The app's Maia-3 forward pass against CSSLab's PyTorch model (scripts/maia-reference.py),
// on game positions at several ratings, plus move encoding, mirroring and move choice.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Chess } from '../chess-rules.js';
import { MaiaNet, readWeights, boardCodes, moveIndex, chooseMove } from '../compass/maia-net.js';
const root = new URL('../', import.meta.url);
const bytes = fs.readFileSync(new URL('engine/maia3-5m-int8.bin', root));
const net = new MaiaNet(readWeights(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)));
const fixture = JSON.parse(fs.readFileSync(new URL('tests/fixtures/maia3-reference.json', root), 'utf8'));
// Encoding: own pieces first, Black's view mirrored.
{
    const start = boardCodes(new Chess().fen());
    assert.equal(start[4], 5, 'White king on e1 is an own king');
    assert.equal(start[60], 11, 'Black king on e8 is the opponent king');
    const black = boardCodes('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1');
    assert.equal(black[4], 5, 'Black to move: the black king, mirrored to e1, is the own king');
    assert.equal(black[60], 11);
    assert.equal(black[8 * 4 + 4], 6, 'The white pawn on e4 is mirrored to e5 as an opponent pawn');
    assert.equal(moveIndex('e2', 'e4', undefined, false), 12 * 64 + 28);
    assert.equal(moveIndex('e7', 'e5', undefined, true), 12 * 64 + 28, 'Black moves are mirrored');
    assert.equal(moveIndex('a7', 'a8', 'q', false), 4096);
    assert.equal(moveIndex('h2', 'g1', 'n', true), 4096 + (7 * 8 + 6) * 4 + 3);
}
// Forward pass against PyTorch.
let worst = 0, sameAsQuant = 0, sameAsFloat = 0, tv = 0;
const top = (d) => Object.keys(d).reduce((a, b) => d[a] >= d[b] ? a : b);
const probs = (values) => { const m = Math.max(...values), e = values.map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b, 0); return e.map(v => v / s); };
const started = performance.now();
for (const c of fixture.cases) {
    const scored = net.score(c.fen, c.elo, c.elo), mine = Object.fromEntries(scored.map(s => [s.uci, s.logit]));
    assert.deepEqual(Object.keys(mine).sort(), Object.keys(c.quant).sort(), `${c.fen}: same legal moves`);
    for (const [move, logit] of Object.entries(c.quant))
        worst = Math.max(worst, Math.abs(mine[move] - logit));
    if (top(mine) === top(c.quant))
        sameAsQuant++;
    if (top(mine) === top(c.float))
        sameAsFloat++;
    const keys = Object.keys(c.float), a = probs(keys.map(k => mine[k])), b = probs(keys.map(k => c.float[k]));
    tv += a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / 2;
}
const perMove = (performance.now() - started) / fixture.cases.length;
assert(worst < 2e-3, `Largest score difference from PyTorch with the same weights: ${worst}`);
assert.equal(sameAsQuant, fixture.cases.length, 'Same top move as PyTorch with the same weights');
assert(sameAsFloat >= fixture.cases.length * 0.98, `Top move matches the original float model in ${sameAsFloat}/${fixture.cases.length}`);
// Rating changes the choice: across these positions a 600 and a 2400 player do not always agree.
const best = (fen, elo) => top(Object.fromEntries(net.score(fen, elo, elo).map(s => [s.uci, s.logit])));
const differ = fixture.cases.filter(c => c.elo === 600 && best(c.fen, 600) !== best(c.fen, 2400)).length;
assert(differ > 0, 'Rating conditioning changes some moves');
// Move choice.
{
    const scored = [{ uci: 'a', logit: 3 }, { uci: 'b', logit: 2 }, { uci: 'c', logit: -6 }];
    assert.equal(chooseMove(scored, 0, 1), 'a');
    assert.equal(chooseMove([], 1, 1), null);
    let seed = 3;
    const random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);
    const counts = { a: 0, b: 0, c: 0 };
    for (let i = 0; i < 4000; i++)
        counts[chooseMove(scored, 1, 0.9, random)]++;
    assert.equal(counts.c, 0, 'The unlikely tail is never played');
    assert(counts.a > counts.b * 2 && counts.b > 400, JSON.stringify(counts));
    assert.equal(chooseMove(scored, 1, 0.5, random), 'a', 'A tight top-p keeps only the favourite');
}
// Every legal move is scored on positions with promotions, castling and en passant, for both sides.
for (const fen of ['8/P6k/8/8/8/8/7p/K7 w - - 0 1', '8/P6k/8/8/8/8/7p/K7 b - - 0 1', 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3', 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1']) {
    const scored = net.score(fen, 1500, 1500);
    assert.equal(scored.length, new Chess(fen).moves().length);
    assert(scored.every(s => Number.isFinite(s.logit)));
}
console.log(`Maia passed: ${fixture.cases.length} positions match PyTorch (largest score difference ${worst.toExponential(1)}; same top move as the original float model ${sameAsFloat}/${fixture.cases.length}; probability difference ${(tv / fixture.cases.length).toFixed(4)}); ${differ} of the 600-rated positions change at 2400; ${perMove.toFixed(0)} ms a position in Node.`);
