// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Opening names for the first moves of a game, from the Lichess opening list (CC0).
import { OPENING_LINES } from './openings-data.js';
import { fit, width, PANEL_WIDTH } from './text.js';
export const MAX_OPENING_PLIES = 12;
let book = null;
function load() {
    const map = new Map();
    let previous = [];
    for (const line of OPENING_LINES.trim().split('\n')) {
        const bar = line.indexOf('|'), shared = parseInt(line[0], 36);
        const moves = [...previous.slice(0, shared), ...line.slice(1, bar).split(' ')];
        map.set(moves.join(' '), line.slice(bar + 1));
        previous = moves;
    }
    return map;
}
/** The name of the longest known line the game has followed, or null before any named move. */
export function openingName(sans) {
    book ??= load();
    for (let plies = Math.min(sans.length, MAX_OPENING_PLIES); plies > 0; plies--) {
        const name = book.get(sans.slice(0, plies).join(' '));
        if (name)
            return name;
    }
    return null;
}
export const openingCount = () => (book ??= load()).size;
/** Fit a name on one panel line: drop filler words before cutting anything off. */
export function shortOpening(name, max = PANEL_WIDTH) {
    const [family, ...rest] = name.split(': '), detail = rest.join(': ');
    const plainFamily = family.replace(/ (Defense|Opening|Game|Attack|System)$/, '');
    const plainDetail = detail.split(', ')[0].replace(/ (Variation|Line|System)$/, '');
    const forms = [name, detail && `${family}: ${plainDetail}`, detail && `${plainFamily}: ${plainDetail}`, family, plainFamily].filter(Boolean);
    return forms.find(text => width(text) <= max) ?? fit(plainFamily, max);
}
