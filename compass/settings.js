// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
import { LEVELS, TIME_CONTROLS } from './game.js';
import { DIFFICULTIES, isPuzzleSet } from './puzzles.js';
export const PLAY_AS = ['white', 'black', 'random'];
export const PLAY_AS_LABELS = { white: 'White', black: 'Black', random: 'Random' };
export const DEFAULT_SETTINGS = { playAs: 'white', level: 'standard', markers: false, position: 'bottom', timeControl: 2, evaluation: false,
    puzzleSet: 'mix', puzzleDifficulty: 'normal', autoNext: true };
/** Unknown or damaged values fall back to defaults instead of breaking startup. */
export function decodeSettings(raw) {
    const out = { ...DEFAULT_SETTINGS };
    try {
        const s = JSON.parse(raw || '{}');
        if (PLAY_AS.includes(s.playAs))
            out.playAs = s.playAs;
        if (LEVELS.includes(s.level))
            out.level = s.level;
        if (typeof s.markers === 'boolean')
            out.markers = s.markers;
        if (s.position === 'bottom' || s.position === 'top')
            out.position = s.position;
        if (Number.isInteger(s.timeControl) && s.timeControl >= 0 && s.timeControl < TIME_CONTROLS.length)
            out.timeControl = s.timeControl;
        if (typeof s.evaluation === 'boolean')
            out.evaluation = s.evaluation;
        if (typeof s.puzzleSet === 'string' && isPuzzleSet(s.puzzleSet))
            out.puzzleSet = s.puzzleSet;
        if (DIFFICULTIES.includes(s.puzzleDifficulty))
            out.puzzleDifficulty = s.puzzleDifficulty;
        if (typeof s.autoNext === 'boolean')
            out.autoNext = s.autoNext;
    }
    catch { /* defaults */ }
    return out;
}
