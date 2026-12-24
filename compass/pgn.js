// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// The match as PGN text, for pasting into Lichess, Chess.com or any other analysis board.
import { Chess, DEFAULT_POSITION } from '../chess-rules.js';
import { SETTINGS, TIME_CONTROLS, asMove, uci, isMaia } from './game.js';
export function pgnResult(game) {
    if (!game.over)
        return '*';
    const youWin = game.side === 'w' ? '1-0' : '0-1', aiWins = game.side === 'w' ? '0-1' : '1-0';
    if (game.resigned)
        return aiWins;
    if (game.flagged)
        return game.flagged === game.side ? aiWins : youWin;
    if (game.chess.isCheckmate())
        return game.chess.turn() === game.side ? aiWins : youWin;
    return '1/2-1/2';
}
export function gamePgn(game, now = new Date()) {
    const chess = new Chess(game.initialFen);
    for (const move of game.history())
        chess.move(asMove(uci(move)));
    const engine = isMaia(game.level) ? `Maia-3 5M (${SETTINGS[game.level].elo})` : `Stockfish 18 Lite (${SETTINGS[game.level].label})`, result = pgnResult(game);
    const headers = [['Event', 'Chess Compass'], ['Site', 'Meta Ray-Ban Display'],
        ['Date', `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`], ['Round', '-'],
        ['White', game.side === 'w' ? 'Player' : engine], ['Black', game.side === 'b' ? 'Player' : engine], ['Result', result]];
    if (game.clock) {
        const tc = TIME_CONTROLS[game.clock.control];
        if (tc)
            headers.push(['TimeControl', `${tc.initial / 1000}+${tc.increment / 1000}`]);
    }
    if (game.flagged)
        headers.push(['Termination', 'Time forfeit']);
    if (game.initialFen !== DEFAULT_POSITION)
        headers.push(['SetUp', '1'], ['FEN', game.initialFen]);
    for (const [key, value] of headers)
        chess.setHeader(key, value);
    return chess.pgn({ maxWidth: 80, newline: '\n' }).trim() + '\n';
}
