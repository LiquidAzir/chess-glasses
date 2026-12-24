// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
export const BOARD = { x: 0, y: 0, cell: 36, size: 288 };
// The board is four 144 x 144 image quadrants, so a highlight that stays inside one
// quadrant costs one small transfer instead of repainting half the display.
// Everything to the right of the board is native text: no image data at all.
export const TILES = [
    { x: 0, y: 0, width: 144, height: 144 },
    { x: 144, y: 0, width: 144, height: 144 },
    { x: 0, y: 144, width: 144, height: 144 },
    { x: 144, y: 144, width: 144, height: 144 },
];
export const PANEL = { x: 300, y: 8, width: 276, height: 280 };
export const SCREEN = { width: 576, height: 288 };
/** Quadrant containing a board pixel. */
export function tileAt(x, y) { return (y >= 144 ? 2 : 0) + (x >= 144 ? 1 : 0); }
