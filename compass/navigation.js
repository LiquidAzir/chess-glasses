// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Directions are named as they appear on the display, whichever colour is at the bottom.
export const DIRECTIONS = ['↑ Up', '↗ Up right', '→ Right', '↘ Down right', '↓ Down', '↙ Down left', '← Left', '↖ Up left'];
export const VECTORS = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
export function files(game) { return [...new Set(game.sources().map(s => s[0]))]; }
export function piecesInFile(game, file) { return game.sources().filter(s => s[0] === file); }
export function distance(from, to) {
    return Math.max(Math.abs(to.charCodeAt(0) - from.charCodeAt(0)), Math.abs(Number(to[1]) - Number(from[1])));
}
// Angles start at the top of the displayed board and turn clockwise, for either side.
function angle(from, to, side) {
    const flip = side === 'w' ? 1 : -1;
    return (Math.atan2((to.charCodeAt(0) - from.charCodeAt(0)) * flip, (Number(to[1]) - Number(from[1])) * flip) + Math.PI * 2) % (Math.PI * 2);
}
export function destinations(game, from) {
    return game.destinations(from).sort((a, b) => angle(from, a, game.view) - angle(from, b, game.view) || distance(from, a) - distance(from, b));
}
export function rays(game, from) {
    const groups = new Map();
    for (const to of destinations(game, from)) {
        const direction = Math.round(angle(from, to, game.view) / (Math.PI / 4)) % 8;
        if (!groups.has(direction))
            groups.set(direction, []);
        groups.get(direction).push(to);
    }
    return [...groups].sort(([a], [b]) => a - b).map(([direction, squares]) => ({ direction, squares }));
}
export function usesDirections(game, from) {
    return ['r', 'b', 'q'].includes(game.chess.get(from).type) && game.destinations(from).length > 4 && rays(game, from).length > 1;
}
export function closestFile(game, preferred) {
    return files(game).reduce((best, file) => Math.abs(file.charCodeAt(0) - preferred.charCodeAt(0)) < Math.abs(best.charCodeAt(0) - preferred.charCodeAt(0)) ? file : best, files(game)[0] ?? 'e');
}
