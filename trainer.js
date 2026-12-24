// Training positions never share a Chess instance, clock or move stack with a match.
import { Chess } from './chess-rules.js';
import { asMove } from './compass/game.js';
import {
  LICHESS,
  TACTICS,
  MATES,
  judgeMove,
  knightPuzzle,
  knightMoves,
  knightDistance,
  randomSquare,
  DRILL_LABELS,
} from './compass/academy.js';
import { pickPuzzle, setLabel, survivalTarget, puzzleTarget, isPuzzleSet } from './compass/puzzles.js';
import { dailyPuzzle, dateKey, decodeProgress, nextPuzzle, recordResult } from './compass/progress.js';

const pool = new Map([...LICHESS, ...TACTICS, ...MATES].map((p) => [p.id, p]));
const academy = (k) => k === 'tactics' || k === 'mate';
const simple = (k) => k === 'coordinates' || k === 'knight';
const empty = () => {
  const c = new Chess();
  c.clear();
  return c;
};
const validSquare = (x) => /^[a-h][1-8]$/.test(x);
const count = (n) => (Number.isInteger(n) && n > 0 ? Math.min(100000, n) : 0);

export class Trainer {
  constructor(raw, write) {
    this.write = write;
    this.progress = decodeProgress(JSON.stringify(raw?.progress || {}));
    this.saved = raw?.saved && typeof raw.saved === 'object' ? raw.saved : {};
    this.current = null;
    this.previous = pool.get(raw?.last);
  }
  get slot() {
    return this.current?.academy ? 'academy' : 'puzzles';
  }
  save() {
    const d = this.current;
    if (d)
      this.saved[this.slot] = {
        kind: d.kind,
        id: d.puzzle?.id,
        step: d.step,
        day: d.day,
        won: d.won,
        attempts: d.attempts,
        status: d.status,
        actual: d.actual,
        start: d.start,
        goal: d.goal,
        path: d.path,
      };
    this.write({ progress: this.progress, saved: this.saved, last: this.previous?.id });
  }
  canResume(slot) {
    const s = this.saved[slot];
    return (
      !!s &&
      (s.kind !== 'daily' || s.day === dateKey()) &&
      (isPuzzleSet(s.kind) || s.kind === 'daily' || academy(s.kind) || simple(s.kind)) &&
      (simple(s.kind) || pool.has(s.id))
    );
  }
  resume(slot) {
    if (!this.canResume(slot)) return null;
    const s = this.saved[slot];
    try {
      const d = this.build(s.kind, pool.get(s.id), s);
      if (d.puzzle) {
        for (let i = 0; i < Math.min(count(s.step), d.puzzle.solution.length); i++)
          d.last = d.game.move(asMove(d.puzzle.solution[i]));
        d.step = count(s.step);
        if (d.step % 2 || d.step >= d.puzzle.solution.length) throw Error('Invalid step');
      }
      if (['solved', 'miss', 'answer'].includes(s.status)) {
        d.status = s.status;
        if (
          s.actual &&
          d.puzzle &&
          d.status === 'solved' &&
          judgeMove(d.puzzle, d.game.fen(), d.step, s.actual) === 'solved'
        )
          d.actual = s.actual;
        this.solution(d);
      }
      this.current = d;
      return d;
    } catch {
      delete this.saved[slot];
      return null;
    }
  }
  build(kind, puzzle, s = {}) {
    const d = {
      kind,
      puzzle,
      academy: academy(kind) || simple(kind),
      title: DRILL_LABELS[kind] || setLabel(kind),
      attempts: count(s.attempts),
      won: count(s.won),
      day: dateKey(),
      status: '',
      last: null,
      step: 0,
      side: 'w',
      game: empty(),
    };
    if (kind === 'coordinates') {
      d.goal = validSquare(s.goal) ? s.goal : randomSquare();
      while (!s.goal && d.goal === this.current?.goal) d.goal = randomSquare();
    } else if (kind === 'knight') {
      const { start, target } =
        validSquare(s.start) && validSquare(s.goal) ? { start: s.start, target: s.goal } : knightPuzzle();
      d.start = start;
      d.goal = target;
      d.optimal = knightDistance(start, target);
      d.path = [start];
      for (const to of (s.path || []).slice(1, 9)) {
        if (!knightMoves(d.path.at(-1)).includes(to)) throw Error('Bad knight path');
        d.path.push(to);
      }
      d.game.put({ color: 'w', type: 'n' }, d.path.at(-1));
    } else {
      d.game = new Chess(puzzle.fen);
      if (puzzle.setup) d.last = d.game.move(asMove(puzzle.setup));
      d.side = d.game.turn();
    }
    return d;
  }
  start(kind, prefs, keepRun = false) {
    const last = keepRun ? this.current : null,
      p = this.progress;
    const target =
      kind === 'survival' ? survivalTarget(last?.won || 0) : puzzleTarget(p, prefs.puzzleDifficulty);
    const puzzle = simple(kind)
      ? null
      : academy(kind)
        ? nextPuzzle(kind, p, this.previous)
        : kind === 'daily'
          ? dailyPuzzle()
          : pickPuzzle(kind, target, p, this.previous);
    this.current = this.build(kind, puzzle, last ? { won: last.won, attempts: last.attempts } : {});
    if (puzzle) this.previous = puzzle;
    this.save();
    return this.current;
  }
  next(prefs) {
    const d = this.current;
    const reset = d.kind === 'daily' || this.runOver;
    return this.start(d.kind === 'daily' ? 'mix' : d.kind, prefs, !reset);
  }
  get runOver() {
    const d = this.current;
    return d?.kind === 'survival' && d.attempts - d.won >= 3;
  }
  move(value) {
    const d = this.current;
    if (d.status) return;
    if (d.kind === 'coordinates') return this.finish(value === d.goal ? 'solved' : 'miss');
    if (d.kind === 'knight') {
      const from = d.path.at(-1);
      if (!knightMoves(from).includes(value)) return;
      d.game.remove(from);
      d.game.put({ type: 'n', color: 'w' }, value);
      d.path.push(value);
      if (value === d.goal) return this.finish('solved');
      if (knightDistance(value, d.goal) + d.path.length - 1 > d.optimal) return this.finish('miss');
    } else {
      const outcome = judgeMove(d.puzzle, d.game.fen(), d.step, value);
      if (outcome === 'wrong') return this.finish('miss');
      if (outcome === 'solved') {
        d.actual = value;
        return this.finish('solved');
      }
      d.game.move(asMove(value));
      d.last = d.game.move(asMove(d.puzzle.solution[d.step + 1]));
      d.step += 2;
    }
    this.save();
  }
  finish(status) {
    const d = this.current;
    if (d.status) return;
    d.status = status;
    const won = status === 'solved',
      p = this.progress;
    d.attempts++;
    if (won) d.won++;
    if (d.puzzle) {
      this.progress = recordResult(
        p,
        d.puzzle,
        won,
        d.kind === 'daily',
        d.day,
        d.kind === 'survival' ? 'none' : d.academy ? 'kind' : 'puzzles',
      );
      if (d.kind === 'survival') this.progress.survival = Math.max(p.survival, d.won);
    } else {
      p.streak = won ? p.streak + 1 : 0;
      p.best = Math.max(p.best, p.streak);
    }
    this.solution(d);
    this.save();
  }
  solution(d) {
    if (d.kind === 'coordinates') {
      d.answer = d.goal.toUpperCase();
      return;
    }
    if (d.kind === 'knight') {
      const line = [d.start];
      while (line.at(-1) !== d.goal) {
        line.push(
          knightMoves(line.at(-1)).find((s) => knightDistance(s, d.goal) === d.optimal - line.length),
        );
      }
      d.answer = line.join(' → ');
      return;
    }
    const game = new Chess(d.puzzle.fen);
    if (d.puzzle.setup) game.move(asMove(d.puzzle.setup));
    d.line = (d.actual ? [...d.puzzle.solution.slice(0, d.step), d.actual] : d.puzzle.solution).map((v) =>
      game.move(asMove(v)),
    );
    d.answer = d.line.map((m) => m.san).join(' ');
    d.last = d.line.at(-1);
    d.game = game;
  }
}
