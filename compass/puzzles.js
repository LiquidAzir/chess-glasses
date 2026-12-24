// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Puzzles mode: an endless run of Lichess puzzles, mixed or by theme, near the player's level,
// plus Survival, where the puzzles get harder until three are missed.
import { LICHESS } from './academy.js';
import { PUZZLE_THEMES, themeById, inTheme } from './puzzle-sets.js';
export const SURVIVAL_LIVES = 3;
export const DIFFICULTIES = ['easiest', 'easier', 'normal', 'harder', 'hardest'];
export const DIFFICULTY_LABELS = { easiest: 'Easiest', easier: 'Easier', normal: 'Normal', harder: 'Harder', hardest: 'Hardest' };
/** As on Lichess: the puzzles are chosen this far from the player's rating. */
export const DIFFICULTY_OFFSET = { easiest: -600, easier: -300, normal: 0, harder: 300, hardest: 600 };
export const isPuzzleSet = (set) => set === 'mix' || set === 'survival' || !!themeById(set);
export function setLabel(set) {
    return set === 'mix' ? 'Puzzle Mix' : set === 'survival' ? 'Survival' : themeById(set)?.label ?? 'Puzzles';
}
const pools = new Map();
/** Every puzzle a set can offer. */
export function puzzlePool(set) {
    let pool = pools.get(set);
    if (!pool) {
        const theme = themeById(set);
        pool = theme ? LICHESS.filter(p => inTheme(p.tags, theme)) : LICHESS;
        pools.set(set, pool);
    }
    return pool;
}
/** Survival starts easy and climbs with every puzzle solved. */
export const survivalTarget = (solved) => Math.min(2700, 600 + solved * 70);
export const puzzleTarget = (progress, difficulty) => progress.puzzles + DIFFICULTY_OFFSET[difficulty];
/** An unsolved puzzle from the set close to `target`, never the one just shown. */
export function pickPuzzle(set, target, progress, previous, random = Math.random) {
    const all = puzzlePool(set), solved = new Set(progress.solved);
    let pool = all.filter(p => p !== previous && !solved.has(p.id));
    if (!pool.length)
        pool = all.filter(p => p !== previous);
    if (!pool.length)
        pool = all;
    const nearest = pool.slice().sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target) || (a.id < b.id ? -1 : 1)).slice(0, 12);
    return nearest[Math.floor(random() * nearest.length)] ?? all[0];
}
export { PUZZLE_THEMES };
