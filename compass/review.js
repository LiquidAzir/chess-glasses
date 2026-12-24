// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Post-game review: turn engine scores into the player's two or three costliest moves.
// Pure logic; the searches themselves are run by main.ts on a separate engine.
/** One comparable number, in centipawns: mates sit beyond any material score, nearer mates further out. */
export function centipawns(e) {
    if (e.mate !== null)
        return e.mate > 0 ? 10_000 - Math.min(99, e.mate) : -10_000 + Math.min(99, -e.mate);
    return Math.max(-9_000, Math.min(9_000, e.cp));
}
/** Chance of winning from a score, 0 to 1 (the curve Lichess uses for its move classification). */
export const winChance = (cp) => 1 / (1 + Math.exp(-0.00368208 * cp));
export const MISTAKE_THRESHOLD = 0.1, MAX_MISTAKES = 3;
export function mistake(ply, played, best, before, after) {
    return { ply, played, best, before, after, loss: winChance(before) - winChance(after) };
}
/** The costliest moves, in the order they were played. Small differences are search noise, not mistakes. */
export function pickMistakes(all, max = MAX_MISTAKES, threshold = MISTAKE_THRESHOLD) {
    return all.filter(m => m.loss >= threshold && m.played !== m.best).sort((a, b) => b.loss - a.loss || a.ply - b.ply).slice(0, max).sort((a, b) => a.ply - b.ply);
}
export const severity = (loss) => loss >= 0.3 ? 'BLUNDER' : loss >= 0.2 ? 'MISTAKE' : 'SLIP';
/** "You +1.2", "AI +0.8", "Even", "You mate 3": a score from the player's side in pawns. */
export function scoreLabel(cp) {
    if (Math.abs(cp) >= 9_900)
        return `${cp > 0 ? 'You' : 'AI'} mate ${10_000 - Math.abs(cp)}`;
    if (Math.abs(cp) < 15)
        return 'Even';
    return `${cp > 0 ? 'You' : 'AI'} +${(Math.abs(cp) / 100).toFixed(1)}`;
}
/** Search time per position so a whole game is reviewed in about a quarter of a minute. */
export function reviewBudget(playerMoves) {
    return Math.round(Math.max(90, Math.min(280, 16_000 / Math.max(1, playerMoves * 1.7))));
}
