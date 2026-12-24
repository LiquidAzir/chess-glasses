// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Academy content. The starter puzzle positions, famous games and knight-path search are
// adapted from EvenChess (https://github.com/dmyster145/EvenChess), MIT License,
// Copyright (c) 2026 Dustin Harmon. See public/licenses/EvenChess-MIT.txt.
// The graded puzzles come from the Lichess puzzle database (CC0), see puzzles-data.ts.
// scripts/academy-test.ts replays every position and game with chess.js.
import { Chess } from '../chess-rules.js';
import { LICHESS_PUZZLES } from './puzzles-data.js';
import { THEME_ORDER } from './puzzle-sets.js';
import { fit, width, PANEL_WIDTH } from './text.js';
export const DRILLS = ['daily', 'coordinates', 'tactics', 'mate', 'knight', 'study'];
export const DRILL_LABELS = { daily: 'Daily Puzzle', coordinates: 'Coordinates', tactics: 'Tactics', mate: 'Checkmate', knight: 'Knight Path', study: 'PGN Study', puzzles: 'Puzzles' };
export const THEMES = { fork: 'Fork', pin: 'Pin', skewer: 'Skewer', discovered: 'Discovered attack', backRank: 'Back rank', mate: 'Mate in 1',
    discoveredAttack: 'Discovered attack', doubleCheck: 'Double check', deflection: 'Deflection', attraction: 'Attraction', trappedPiece: 'Trapped piece',
    hangingPiece: 'Hanging piece', capturingDefender: 'Remove defender', intermezzo: 'In-between move', clearance: 'Clearance', interference: 'Interference',
    xRayAttack: 'X-ray attack', zugzwang: 'Zugzwang', promotion: 'Promotion', sacrifice: 'Sacrifice', quietMove: 'Quiet move', defensiveMove: 'Defensive move',
    advancedPawn: 'Advanced pawn', kingsideAttack: 'Kingside attack', queensideAttack: 'Queenside attack', endgame: 'Endgame', middlegame: 'Middlegame',
    opening: 'Opening', mateIn1: 'Mate in 1', mateIn2: 'Mate in 2', mateIn3: 'Mate in 3', mateIn4: 'Mate in 4', mateIn5: 'Mate in 5',
    exposedKing: 'Exposed king', attackingF2F7: 'Attack on f2/f7' };
const STARTER_TACTICS = [
    { fen: 'r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', solution: ['b5c7'], theme: 'fork', description: 'Knight checks the king and attacks the rook' },
    { fen: '6k1/5ppp/2q5/3N4/8/8/5PPP/6K1 w - - 0 1', solution: ['d5e7'], theme: 'fork', description: 'Knight checks the king and attacks the queen' },
    { fen: '4k3/8/3b1n2/8/3PP3/8/8/6K1 w - - 0 1', solution: ['e4e5'], theme: 'fork', description: 'Pawn forks bishop and knight' },
    { fen: 'r5k1/8/8/8/8/8/8/3Q2K1 w - - 0 1', solution: ['d1d5'], theme: 'fork', description: 'Queen checks the king and attacks the rook' },
    { fen: '4k3/8/8/4q3/8/8/8/R4K2 w - - 0 1', solution: ['a1e1'], theme: 'pin', description: 'Rook pins the queen to the king' },
    { fen: 'k7/1r6/8/8/8/8/2B5/6K1 w - - 0 1', solution: ['c2e4'], theme: 'pin', description: 'Bishop pins the rook to the king' },
    { fen: '8/8/8/3k3r/8/8/8/R5K1 w - - 0 1', solution: ['a1a5'], theme: 'skewer', description: 'Rook check skewers the king and rook' },
    { fen: '6q1/8/8/3k4/8/8/8/3B3K w - - 0 1', solution: ['d1b3'], theme: 'skewer', description: 'Bishop check skewers the king and queen' },
    { fen: '4k3/8/8/7q/4N3/8/8/4R1K1 w - - 0 1', solution: ['e4f6'], theme: 'discovered', description: 'Double check, then the knight takes the queen' },
    { fen: '3q2k1/7p/8/8/8/3B4/8/3Q2K1 w - - 0 1', solution: ['d3h7'], theme: 'discovered', description: 'Bishop check uncovers the queen on d8' },
    { fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', solution: ['e1e8'], theme: 'backRank', description: 'Back rank mate in one' },
    { fen: '4r1k1/5ppp/8/8/8/8/4QPPP/4R1K1 w - - 0 1', solution: ['e2e8'], theme: 'backRank', description: 'Queen takes the rook with mate' },
    { fen: '3r2k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1', solution: ['d1d8'], theme: 'backRank', description: 'Double rook back rank mate' },
];
const STARTER_MATES = [
    { fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', solution: ['e1e8'], theme: 'mate', description: 'Rook back rank mate' },
    { fen: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', solution: ['a1a8'], theme: 'mate', description: 'Rook delivers back rank mate' },
    { fen: '6k1/5ppp/8/8/8/8/8/Q5K1 w - - 0 1', solution: ['a1a8'], theme: 'mate', description: 'Queen back rank mate' },
    { fen: '6k1/5ppp/8/8/8/8/8/4Q1K1 w - - 0 1', solution: ['e1e8'], theme: 'mate', description: 'Queen mates on e8' },
    { fen: '6k1/R7/8/8/8/8/8/1R4K1 w - - 0 1', solution: ['b1b8'], theme: 'mate', description: 'Rook ladder mate' },
    { fen: '7k/R7/8/8/8/8/8/1R4K1 w - - 0 1', solution: ['b1b8'], theme: 'mate', description: 'Double rook mate' },
    { fen: '7k/8/5N2/8/5K2/8/8/6R1 w - - 0 1', solution: ['g1g8'], theme: 'mate', description: 'Arabian mate' },
    { fen: '5k2/5P2/5K2/8/8/8/8/7Q w - - 0 1', solution: ['h1h8'], theme: 'mate', description: 'Queen and pawn mate' },
    { fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 0 1', solution: ['h5f7'], theme: 'mate', description: "Scholar's mate" },
    { fen: '6k1/5ppp/8/8/8/8/8/3Q2K1 w - - 0 1', solution: ['d1d8'], theme: 'mate', description: 'Corridor mate' },
    { fen: '5k2/8/4BK2/8/8/8/8/7Q w - - 0 1', solution: ['h1h8'], theme: 'mate', description: 'Queen and bishop mate' },
    { fen: '1k6/1B6/1K6/8/8/8/8/R7 w - - 0 1', solution: ['a1a8'], theme: 'mate', description: 'Opera mate' },
    { fen: '7k/5Q1p/8/8/8/8/8/6K1 w - - 0 1', solution: ['f7f8'], theme: 'mate', description: 'Triangle mate' },
];
// The starter puzzles are the easiest step; the Lichess puzzles carry their own ratings.
const starters = (list, kind, prefix) => list.map((p, i) => ({ ...p, id: prefix + (i + 1), kind, rating: 500 + i * 10, tags: [p.theme] }));
/** The hint shown with a puzzle: its mate length, or its main tactic. */
function primaryTheme(tags) {
    return tags.find(t => /^mateIn\d$/.test(t)) ?? THEME_ORDER.find(t => tags.includes(t)) ?? '';
}
export const LICHESS = LICHESS_PUZZLES.trim().split('\n').map(line => {
    const [id, fen, moves, rating, tagText] = line.split('|'), [setup, ...solution] = moves.split(' '), tags = tagText.split(' ').filter(Boolean);
    return { id, kind: tags.includes('mate') ? 'mate' : 'tactics', fen, setup, solution, theme: primaryTheme(tags), description: '', rating: Number(rating), tags };
});
// The Academy keeps its one- and two-move puzzles; the longer ones are played in Puzzles mode.
const short = (p) => p.solution.length <= 3;
export const TACTICS = [...starters(STARTER_TACTICS, 'tactics', 't'), ...LICHESS.filter(p => p.kind === 'tactics' && short(p))];
export const MATES = [...starters(STARTER_MATES, 'mate', 'm'), ...LICHESS.filter(p => p.kind === 'mate' && short(p))];
export const PUZZLES = { tactics: TACTICS, mate: MATES };
export const FAMOUS_GAMES = [
    { name: 'Opera Game', white: 'Morphy', black: 'Duke & Count', year: 1858, moves: [
            'e4', 'e5', 'Nf3', 'd6', 'd4', 'Bg4', 'dxe5', 'Bxf3', 'Qxf3', 'dxe5', 'Bc4', 'Nf6', 'Qb3', 'Qe7', 'Nc3', 'c6',
            'Bg5', 'b5', 'Nxb5', 'cxb5', 'Bxb5+', 'Nbd7', 'O-O-O', 'Rd8', 'Rxd7', 'Rxd7', 'Rd1', 'Qe6', 'Bxd7+', 'Nxd7', 'Qb8+', 'Nxb8', 'Rd8#'
        ] },
    { name: 'Immortal Game', white: 'Anderssen', black: 'Kieseritzky', year: 1851, moves: [
            'e4', 'e5', 'f4', 'exf4', 'Bc4', 'Qh4+', 'Kf1', 'b5', 'Bxb5', 'Nf6', 'Nf3', 'Qh6', 'd3', 'Nh5', 'Nh4', 'Qg5',
            'Nf5', 'c6', 'g4', 'Nf6', 'Rg1', 'cxb5', 'h4', 'Qg6', 'h5', 'Qg5', 'Qf3', 'Ng8', 'Bxf4', 'Qf6', 'Nc3', 'Bc5',
            'Nd5', 'Qxb2', 'Bd6', 'Bxg1', 'e5', 'Qxa1+', 'Ke2', 'Na6', 'Nxg7+', 'Kd8', 'Qf6+', 'Nxf6', 'Be7#'
        ] },
    { name: 'Evergreen Game', white: 'Anderssen', black: 'Dufresne', year: 1852, moves: [
            'e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'b4', 'Bxb4', 'c3', 'Ba5', 'd4', 'exd4', 'O-O', 'd3', 'Qb3', 'Qf6',
            'e5', 'Qg6', 'Re1', 'Nge7', 'Ba3', 'b5', 'Qxb5', 'Rb8', 'Qa4', 'Bb6', 'Nbd2', 'Bb7', 'Ne4', 'Qf5', 'Bxd3', 'Qh5',
            'Nf6+', 'gxf6', 'exf6', 'Rg8', 'Rad1', 'Qxf3', 'Rxe7+', 'Nxe7', 'Qxd7+', 'Kxd7', 'Bf5+', 'Ke8', 'Bd7+', 'Kf8', 'Bxe7#'
        ] },
    { name: 'Game of the Century', white: 'D. Byrne', black: 'Fischer', year: 1956, moves: [
            'Nf3', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7', 'd4', 'O-O', 'Bf4', 'd5', 'Qb3', 'dxc4', 'Qxc4', 'c6', 'e4', 'Nbd7',
            'Rd1', 'Nb6', 'Qc5', 'Bg4', 'Bg5', 'Na4', 'Qa3', 'Nxc3', 'bxc3', 'Nxe4', 'Bxe7', 'Qb6', 'Bc4', 'Nxc3', 'Bc5', 'Rfe8+',
            'Kf1', 'Be6', 'Bxb6', 'Bxc4+', 'Kg1', 'Ne2+', 'Kf1', 'Nxd4+', 'Kg1', 'Ne2+', 'Kf1', 'Nc3+', 'Kg1', 'axb6', 'Qb4', 'Ra4',
            'Qxb6', 'Nxd1', 'h3', 'Rxa2', 'Kh2', 'Nxf2', 'Re1', 'Rxe1', 'Qd8+', 'Bf8', 'Nxe1', 'Bd5', 'Nf3', 'Ne4', 'Qb8', 'b5',
            'h4', 'h5', 'Ne5', 'Kg7', 'Kg1', 'Bc5+', 'Kf1', 'Ng3+', 'Ke1', 'Bb4+', 'Kd1', 'Bb3+', 'Kc1', 'Ne2+', 'Kb1', 'Nc3+', 'Kc1', 'Rc2#'
        ] },
];
const PIECE_NAMES = { k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn' };
const play = (chess, uci) => chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
const starts = new Map();
/** The position the player sees: after the opponent's set-up move, when there is one. */
export function startFen(puzzle) {
    if (!puzzle.setup)
        return puzzle.fen;
    let fen = starts.get(puzzle.id);
    if (!fen) {
        const chess = new Chess(puzzle.fen);
        play(chess, puzzle.setup);
        fen = chess.fen();
        starts.set(puzzle.id, fen);
    }
    return fen;
}
export const puzzleSide = (puzzle) => startFen(puzzle).split(' ')[1];
/** How many moves the player has to find. */
export const puzzleMoves = (puzzle) => Math.ceil(puzzle.solution.length / 2);
/**
 * The solution as readable steps, for example "Rook e1 → e8 mate". The opponent's replies
 * start with "…". A step too wide for the panel falls back to shorter notation.
 */
export function describeSolution(puzzle) {
    const chess = new Chess(startFen(puzzle)), steps = [];
    puzzle.solution.forEach((uci, i) => {
        let move;
        try {
            move = play(chess, uci);
        }
        catch {
            return;
        }
        const prefix = i % 2 ? '… ' : '', suffix = chess.isCheckmate() ? ' mate' : chess.inCheck() ? ' check' : '';
        const forms = [`${prefix}${PIECE_NAMES[move.piece]} ${move.from}${move.captured ? ' takes ' : ' → '}${move.to}${suffix}`,
            `${prefix}${PIECE_NAMES[move.piece]} ${move.from}${move.captured ? 'x' : '-'}${move.to}${suffix}`, `${prefix}${move.san}`];
        steps.push(forms.find(text => width(text) <= PANEL_WIDTH) ?? fit(forms[2]));
    });
    return steps;
}
/** Position after the full solution line, used to show the answer on the board. */
export function solvedFen(puzzle) {
    const chess = new Chess(startFen(puzzle));
    for (const uci of puzzle.solution)
        play(chess, uci);
    return chess.fen();
}
/**
 * Judge the player's move at `step` of the solution, from the position `fen`.
 * As on Lichess, any move that delivers checkmate is accepted.
 */
export function judgeMove(puzzle, fen, step, uci) {
    const chess = new Chess(fen);
    try {
        play(chess, uci);
    }
    catch {
        return 'wrong';
    }
    if (chess.isCheckmate())
        return 'solved';
    if (uci !== puzzle.solution[step])
        return 'wrong';
    return step >= puzzle.solution.length - 1 ? 'solved' : 'next';
}
/** A random item that is not the one just shown. */
export function pick(list, previous, random = Math.random) {
    const candidates = list.length > 1 ? list.filter(item => item !== previous) : list;
    return candidates[Math.floor(random() * candidates.length)] ?? list[0];
}
const JUMPS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
export const square = (file, rank) => (String.fromCharCode(97 + file) + (rank + 1));
export function knightMoves(from) {
    const file = from.charCodeAt(0) - 97, rank = Number(from[1]) - 1;
    return JUMPS.map(([df, dr]) => [file + df, rank + dr]).filter(([f, r]) => f >= 0 && f < 8 && r >= 0 && r < 8).map(([f, r]) => square(f, r));
}
export function knightDistance(start, end) {
    if (start === end)
        return 0;
    const seen = new Set([start]);
    let frontier = [start];
    for (let distance = 1; frontier.length; distance++) {
        const next = [];
        for (const from of frontier)
            for (const to of knightMoves(from)) {
                if (to === end)
                    return distance;
                if (!seen.has(to)) {
                    seen.add(to);
                    next.push(to);
                }
            }
        frontier = next;
    }
    return -1;
}
export function knightPuzzle(random = Math.random, min = 2, max = 4) {
    for (let attempt = 0; attempt < 200; attempt++) {
        const start = square(Math.floor(random() * 8), Math.floor(random() * 8)), target = square(Math.floor(random() * 8), Math.floor(random() * 8));
        const optimal = knightDistance(start, target);
        if (optimal >= min && optimal <= max)
            return { start, target, optimal };
    }
    return { start: 'b1', target: 'd5', optimal: knightDistance('b1', 'd5') };
}
export function randomSquare(random = Math.random) { return square(Math.floor(random() * 8), Math.floor(random() * 8)); }
