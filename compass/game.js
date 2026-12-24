// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
import { Chess, DEFAULT_POSITION } from '../chess-rules.js';
/** Stockfish strengths, weakest first. The original six keep their settings; the others sit between them. */
export const STOCKFISH_LEVELS = ['beginner', 'novice', 'casual', 'intermediate', 'standard', 'advanced', 'club', 'strong', 'challenging', 'tough', 'expert'];
/** Maia-3 plays like a person of this Lichess rating. */
export const MAIA_RATINGS = Array.from({ length: 20 }, (_, i) => 600 + i * 100);
export const MAIA_LEVELS = MAIA_RATINGS.map(rating => `maia${rating}`);
export const LEVELS = [...STOCKFISH_LEVELS, ...MAIA_LEVELS];
const stockfish = (label, detail, skill, depth, time) => ({ label, detail, engine: 'stockfish', skill, depth, time, elo: 0 });
export const SETTINGS = {
    beginner: stockfish('Beginner', 'Short lookahead', 0, 2, 150),
    novice: stockfish('Novice', 'Gentle, misses tactics', 1, 4, 250),
    casual: stockfish('Casual', 'Relaxed, some mistakes', 3, 7, 350),
    intermediate: stockfish('Intermediate', 'Steady, some slips', 5, 10, 600),
    standard: stockfish('Standard', 'Balanced play', 8, 13, 900),
    advanced: stockfish('Advanced', 'Solid and alert', 10, 15, 1200),
    club: stockfish('Club', 'Sharper tactics', 13, 18, 1600),
    strong: stockfish('Strong', 'Punishes mistakes', 15, 20, 2000),
    challenging: stockfish('Challenging', 'Strong, few slips', 18, 23, 2500),
    tough: stockfish('Tough', 'Near full strength', 19, 26, 3200),
    expert: stockfish('Expert', 'Full strength, 4s a move', 20, 0, 4000),
    ...Object.fromEntries(MAIA_RATINGS.map(rating => [`maia${rating}`,
        { label: `Maia ${rating}`, detail: `Plays like a ${rating} player`, engine: 'maia', skill: 0, depth: 0, time: 0, elo: rating }])),
};
export const isMaia = (level) => SETTINGS[level].engine === 'maia';
/** Who is playing, for headings and the game record. */
export const opponentName = (level) => isMaia(level) ? 'Maia' : 'Stockfish';
export const TIME_CONTROLS = [
    { label: '1+0', initial: 60_000, increment: 0 }, { label: '1+5', initial: 60_000, increment: 5_000 },
    { label: '3+0', initial: 180_000, increment: 0 }, { label: '3+5', initial: 180_000, increment: 5_000 },
    { label: '5+0', initial: 300_000, increment: 0 }, { label: '5+5', initial: 300_000, increment: 5_000 },
];
export function newClock(control) {
    const tc = TIME_CONTROLS[control] ?? TIME_CONTROLS[2];
    return { w: tc.initial, b: tc.initial, increment: tc.increment, control: TIME_CONTROLS.indexOf(tc), started: false };
}
/** M:SS, rounded up so 0:00 appears only when the time has actually run out. */
export function formatClock(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
export const NAMES = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
export const CAPTURE_TYPES = ['q', 'r', 'b', 'n', 'p'];
const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export function materialLabel(recap) {
    const balance = recap.material.balance;
    return balance === 0 ? 'Even' : `${balance > 0 ? 'You' : 'AI'} +${Math.abs(balance)}`;
}
export function aiMoveLabel(recap) {
    const move = recap.lastAiMove;
    return move ? `${NAMES[move.piece]} ${move.from} → ${move.to}${move.promotion ? ` = ${move.promotion.toUpperCase()}` : ''}` : 'No AI move yet';
}
export function capturesLabel(captures) {
    return CAPTURE_TYPES.filter(type => captures[type]).map(type => `${NAMES[type]} ×${captures[type]}`).join(', ') || 'None';
}
export const uci = (move) => move.from + move.to + (move.promotion ?? '');
export function asMove(value) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(value))
        throw new Error('Invalid move');
    return { from: value.slice(0, 2), to: value.slice(2, 4), ...(value[4] ? { promotion: value[4] } : {}) };
}
export class Game {
    chess;
    side;
    level;
    initialFen;
    resigned = false;
    /** Colour drawn at the bottom of the board; navigation order follows the screen. */
    view;
    clock = null;
    /** Side whose bullet clock ran out. */
    flagged = null;
    legalFen = '';
    legalMoves = [];
    resultKey = '';
    resultText = '';
    historyFen = '';
    moveHistory = [];
    recapKey = '';
    cachedRecap = null;
    constructor(side = 'w', level = 'standard', fen = DEFAULT_POSITION) {
        this.chess = new Chess(fen);
        this.side = side;
        this.view = side;
        this.level = level;
        this.initialFen = fen;
    }
    get over() { return !!this.result(); }
    get yourTurn() { return !this.over && this.chess.turn() === this.side; }
    legal(from) {
        const fen = this.chess.fen();
        if (this.legalFen !== fen) {
            this.legalMoves = this.chess.moves({ verbose: true });
            this.legalFen = fen;
        }
        return from ? this.legalMoves.filter(m => m.from === from) : this.legalMoves.slice();
    }
    invalidate() { this.legalFen = this.resultKey = this.recapKey = ''; }
    history() {
        const fen = this.chess.fen();
        if (this.historyFen !== fen) {
            this.moveHistory = this.chess.history({ verbose: true });
            this.historyFen = fen;
            this.recapKey = '';
        }
        return this.moveHistory.slice();
    }
    recap() {
        const fen = this.chess.fen();
        if (this.historyFen !== fen)
            this.history();
        const key = `${fen}|${this.side}`;
        if (this.recapKey !== key || !this.cachedRecap) {
            const you = { q: 0, r: 0, b: 0, n: 0, p: 0 }, ai = { ...you };
            let previousAi = null;
            // History records actual captures, including en passant and promoted pieces.
            // Missing pieces in a custom starting FEN are not invented as captures.
            for (const move of this.moveHistory) {
                if (move.captured && move.captured !== 'k')
                    (move.color === this.side ? you : ai)[move.captured]++;
                if (move.color !== this.side)
                    previousAi = move;
            }
            const lastAiMove = previousAi ? Object.freeze({ san: previousAi.san, piece: previousAi.piece,
                from: previousAi.from, to: previousAi.to, promotion: previousAi.promotion, enPassant: previousAi.isEnPassant() }) : null;
            const material = { you: 0, ai: 0, balance: 0 };
            // Score the current board so promotion adds its true material value.
            for (const row of this.chess.board())
                for (const piece of row)
                    if (piece)
                        material[piece.color === this.side ? 'you' : 'ai'] += VALUES[piece.type];
            material.balance = material.you - material.ai;
            this.cachedRecap = Object.freeze({ lastAiMove, capturedByYou: Object.freeze(you),
                capturedByAi: Object.freeze(ai), material: Object.freeze(material) });
            this.recapKey = key;
        }
        return this.cachedRecap;
    }
    sources() {
        if (!this.yourTurn)
            return [];
        return [...new Set(this.legal().map(m => m.from))].sort((a, b) => this.order(a) - this.order(b));
    }
    order(square) {
        const file = square.charCodeAt(0) - 97, rank = Number(square[1]) - 1;
        return this.view === 'w' ? file * 8 + rank : (7 - file) * 8 + (7 - rank);
    }
    destinations(from) {
        // Nearer squares first makes pawn steps and short piece moves predictable.
        const distance = (s) => Math.max(Math.abs(s.charCodeAt(0) - from.charCodeAt(0)), Math.abs(Number(s[1]) - Number(from[1])));
        return [...new Set(this.legal(from).map(m => m.to))].sort((a, b) => distance(a) - distance(b) || this.order(a) - this.order(b));
    }
    move(value) {
        if (this.over)
            throw new Error('Game has ended');
        const history = this.history(), move = this.chess.move(asMove(value));
        this.moveHistory = [...history, move];
        this.historyFen = this.chess.fen();
        this.invalidate();
        return move;
    }
    takeback() {
        // Undo the user's last decision and the computer reply, including a pending reply.
        const history = this.history();
        const index = history.findLastIndex(m => m.color === this.side);
        if (index < 0)
            return false;
        for (let remaining = history.length; remaining > index; remaining--)
            this.chess.undo();
        this.moveHistory = history.slice(0, index);
        this.historyFen = this.chess.fen();
        this.resigned = false;
        this.flagged = null;
        this.invalidate();
        return true;
    }
    result() {
        const key = `${this.chess.fen()}|${this.side}|${this.resigned}|${this.flagged}`;
        if (this.resultKey !== key) {
            this.resultText = this.calculateResult();
            this.resultKey = key;
        }
        return this.resultText;
    }
    calculateResult() {
        if (this.resigned)
            return 'You resigned';
        if (this.flagged)
            return this.flagged === this.side ? 'You lost on time' : 'You win on time';
        if (this.chess.isCheckmate())
            return this.chess.turn() === this.side ? `${opponentName(this.level)} wins` : 'You win';
        if (this.chess.isStalemate())
            return 'Draw by stalemate';
        if (this.chess.isThreefoldRepetition())
            return 'Draw by repetition';
        if (this.chess.isInsufficientMaterial())
            return 'Draw: insufficient material';
        if (this.chess.isDrawByFiftyMoves())
            return 'Draw: fifty-move rule';
        return this.chess.isDraw() ? 'Draw' : '';
    }
    save(active = false, from = null, focus = null) {
        return { schema: 1, savedAt: Date.now(), initialFen: this.initialFen,
            moves: this.history().map(uci), side: this.side,
            level: this.level, resigned: this.resigned, active, from, focus,
            ...(this.clock ? { clock: { ...this.clock }, flagged: this.flagged } : {}) };
    }
}
export function decode(raw) {
    try {
        if (!raw || raw.length > 100_000)
            return null;
        const s = JSON.parse(raw);
        if (s.schema !== 1 || !Number.isFinite(s.savedAt) || !['w', 'b'].includes(s.side) || !LEVELS.includes(s.level)
            || typeof s.initialFen !== 'string' || !Array.isArray(s.moves) || s.moves.length > 4000 || typeof s.resigned !== 'boolean')
            return null;
        const game = new Game(s.side, s.level, s.initialFen);
        for (const move of s.moves)
            game.chess.move(asMove(move));
        game.resigned = s.resigned;
        const c = s.clock;
        if (c && Number.isInteger(c.control) && TIME_CONTROLS[c.control] && [c.w, c.b, c.increment, c.control].every(n => Number.isFinite(n) && n >= 0) && typeof c.started === 'boolean') {
            game.clock = { w: c.w, b: c.b, increment: c.increment, control: c.control, started: c.started };
            if (s.flagged === 'w' || s.flagged === 'b')
                game.flagged = s.flagged;
        }
        return { game, saved: s };
    }
    catch {
        return null;
    }
}
