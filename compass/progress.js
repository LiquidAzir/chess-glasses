// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Puzzle progress that outlives a session: a rating per puzzle type, the solving streak,
// which puzzles are done, and the daily puzzle record.
import { LICHESS, PUZZLES } from './academy.js';
export const START_RATING = 600, MIN_RATING = 400, MAX_RATING = 2400;
export const defaultProgress = () => ({ rating: { tactics: START_RATING, mate: START_RATING }, streak: 0, best: 0, solved: [], daily: { attempted: '', solved: '', streak: 0, best: 0 }, puzzles: START_RATING, survival: 0 });
/** How many solved ids are remembered, newest kept. */
export const SOLVED_LIMIT = 1500;
const count = (value, max = 100_000) => Number.isInteger(value) && value >= 0 && value <= max ? value : 0;
const level = (value, fallback = START_RATING) => Number.isFinite(value) ? Math.max(MIN_RATING, Math.min(MAX_RATING, Math.round(value))) : fallback;
const date = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
/** Unknown or damaged values fall back to a fresh record instead of breaking startup. */
export function decodeProgress(raw) {
    const out = defaultProgress();
    try {
        const p = JSON.parse(raw || '{}');
        out.rating = { tactics: level(p.rating?.tactics), mate: level(p.rating?.mate) };
        out.streak = count(p.streak);
        out.best = Math.max(out.streak, count(p.best));
        if (Array.isArray(p.solved))
            out.solved = [...new Set(p.solved.filter((id) => typeof id === 'string' && /^[0-9A-Za-z]{1,8}$/.test(id)))].slice(-SOLVED_LIMIT);
        const streak = count(p.daily?.streak);
        out.daily = { attempted: date(p.daily?.attempted), solved: date(p.daily?.solved), streak, best: Math.max(streak, count(p.daily?.best)) };
        // A record from before Puzzles mode starts it at the player's tactics level.
        out.puzzles = level(p.puzzles, out.rating.tactics);
        out.survival = count(p.survival);
    }
    catch { /* fresh record */ }
    return out;
}
/** The local calendar day, which is what "daily" means to the player. */
export function dateKey(now = new Date()) {
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
export function dayNumber(key) {
    const [y, m, d] = key.split('-').map(Number);
    return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}
/** Mid-strength puzzles of both kinds, in a fixed order, one per calendar day. */
export const DAILY_POOL = LICHESS.filter(p => p.rating >= 900 && p.rating < 1700).sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export function dailyPuzzle(key = dateKey()) {
    const n = DAILY_POOL.length;
    return DAILY_POOL[((dayNumber(key) % n) + n) % n];
}
/** The daily run only counts while yesterday or today was solved. */
export function dailyStreak(progress, today = dateKey()) {
    const gap = progress.daily.solved ? dayNumber(today) - dayNumber(progress.daily.solved) : Infinity;
    return gap <= 1 ? progress.daily.streak : 0;
}
/** An unsolved puzzle close to the player's level, never the one just shown. */
export function nextPuzzle(kind, progress, previous, random = Math.random) {
    const all = PUZZLES[kind], solved = new Set(progress.solved);
    let pool = all.filter(p => p !== previous && !solved.has(p.id));
    if (!pool.length)
        pool = all.filter(p => p !== previous);
    const target = progress.rating[kind];
    const nearest = pool.slice().sort((a, b) => Math.abs(a.rating - target) - Math.abs(b.rating - target) || (a.id < b.id ? -1 : 1)).slice(0, 10);
    return nearest[Math.floor(random() * nearest.length)] ?? all[0];
}
/**
 * Record a finished puzzle. `daily` marks the puzzle of the day, where only the first attempt counts.
 * `rating` says which level moves: the Academy level of the puzzle's kind, the Puzzles mode
 * level, or none (Survival keeps its own score).
 */
export function recordResult(progress, puzzle, correct, daily = false, today = dateKey(), rating = 'kind') {
    const next = { ...progress, rating: { ...progress.rating }, solved: progress.solved.slice(), daily: { ...progress.daily } };
    if (daily) {
        if (next.daily.attempted === today)
            return next; // A replay of today's puzzle changes nothing.
        next.daily.attempted = today;
        if (correct) {
            next.daily.streak = dailyStreak(progress, today) + 1;
            next.daily.solved = today;
            next.daily.best = Math.max(next.daily.best, next.daily.streak);
        }
        else
            next.daily.streak = 0;
    }
    else if (rating === 'kind')
        next.rating[puzzle.kind] = step(next.rating[puzzle.kind], puzzle, correct);
    else if (rating === 'puzzles')
        next.puzzles = step(next.puzzles, puzzle, correct);
    next.streak = correct ? next.streak + 1 : 0;
    next.best = Math.max(next.best, next.streak);
    if (correct && !next.solved.includes(puzzle.id)) {
        next.solved.push(puzzle.id);
        if (next.solved.length > SOLVED_LIMIT)
            next.solved.shift();
    }
    // Once every puzzle of a kind is solved, the set starts over.
    const all = PUZZLES[puzzle.kind];
    if (all.every(p => next.solved.includes(p.id)))
        next.solved = next.solved.filter(id => !all.some(p => p.id === id));
    return next;
}
/** Elo-style step: beating a harder puzzle earns more, missing an easier one costs more. */
function step(rating, puzzle, correct) {
    const expected = 1 / (1 + 10 ** ((puzzle.rating - rating) / 400));
    return level(rating + 40 * (Number(correct) - expected));
}
