// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
import { SETTINGS } from './game.js';
const aborted = () => new DOMException('Search cancelled', 'AbortError');
/** Real, local Stockfish with explicit, checked UCI configuration and bounded searches. */
export class Engine {
    worker = null;
    boot = null;
    listeners = new Set();
    rejectors = new Set();
    options = new Map();
    position = null;
    generation = 0;
    ready = false;
    name = 'Stockfish 18 Lite';
    searching = false;
    lastSearch = null;
    send(command) { if (!this.worker)
        throw aborted(); this.worker.postMessage(command); }
    set(name, value) {
        const option = this.options.get(name);
        if (!option)
            throw new Error(`Stockfish does not support ${name}`);
        if (option.type === 'spin' && (typeof value !== 'number' || !Number.isInteger(value) || value < option.min || value > option.max))
            throw new Error(`Unsupported Stockfish ${name} value`);
        if (option.type === 'check' && typeof value !== 'boolean')
            throw new Error(`Invalid Stockfish ${name} toggle`);
        this.send(`setoption name ${name} value ${value}`);
    }
    receive(test, timeout) {
        return new Promise((resolve, reject) => {
            const clean = () => { clearTimeout(timer); this.listeners.delete(listener); this.rejectors.delete(fail); };
            const fail = (error) => { clean(); reject(error); };
            const listener = (line) => { if (test(line)) {
                clean();
                resolve(line);
            } };
            const timer = setTimeout(() => fail(new Error('Stockfish timed out. Use Retry engine.')), timeout);
            this.listeners.add(listener);
            this.rejectors.add(fail);
        });
    }
    start() {
        if (this.boot)
            return this.boot;
        const url = new URL('engine/worker.js', document.baseURI);
        // Match worker.js to worker.wasm even when an offline response strips the fragment.
        const worker = new Worker(url);
        this.worker = worker;
        this.options.clear();
        worker.onmessage = e => {
            if (this.worker !== worker || typeof e.data !== 'string')
                return;
            for (const raw of e.data.split('\n')) {
                const line = raw.trim();
                if (line.startsWith('id name '))
                    this.name = line.slice(8);
                const option = /^option name (.+) type (\w+)(.*)$/.exec(line);
                if (option)
                    this.options.set(option[1], { type: option[2], min: Number(/\bmin (\d+)/.exec(option[3])?.[1]), max: Number(/\bmax (\d+)/.exec(option[3])?.[1]) });
                if (/^(?:Unknown command|No such option|ERROR)|^info string ERROR/i.test(line)) {
                    this.cancel(new Error('Stockfish configuration failed: ' + line));
                    return;
                }
                for (const listen of [...this.listeners])
                    listen(line);
            }
        };
        worker.onerror = () => { if (this.worker === worker)
            this.cancel(new Error('Stockfish could not start. Use Retry engine.')); };
        this.boot = (async () => {
            const uci = this.receive(line => line === 'uciok', 20000);
            this.send('uci');
            await uci;
            if (this.worker !== worker)
                throw aborted();
            if (!this.name.startsWith('Stockfish'))
                throw new Error('Unexpected chess engine');
            this.set('Threads', 1);
            this.set('Hash', 16);
            this.set('Ponder', false);
            this.set('MultiPV', 1);
            this.set('UCI_Chess960', false);
            this.set('UCI_LimitStrength', false);
            const ready = this.receive(line => line === 'readyok', 10000);
            this.send('isready');
            await ready;
            if (this.worker !== worker)
                throw aborted();
            this.ready = true;
        })().catch(error => { if (this.worker === worker)
            this.cancel(error); throw error; });
        return this.boot;
    }
    /** `maxTime` caps the search, so a bullet game never thinks longer than its clock allows. */
    async best(initialFen, moves, level, hint = false, maxTime = Infinity) {
        if (this.searching)
            throw new Error('Stockfish is already thinking');
        if (!SETTINGS[level] || (!hint && SETTINGS[level].engine !== 'stockfish') || /[\r\n]/.test(initialFen) || initialFen.split(' ').length !== 6 || moves.some(m => !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))
            throw new Error('Invalid chess search request');
        const token = ++this.generation, base = hint ? SETTINGS.expert : SETTINGS[level];
        const cfg = { ...base, time: Math.max(50, Math.min(base.time, Math.floor(maxTime))) };
        this.searching = true;
        this.lastSearch = null;
        let observe = null;
        try {
            await this.start();
            if (token !== this.generation)
                throw aborted();
            const old = this.position;
            const resetHash = !old || old.fen !== initialFen || old.skill !== cfg.skill || old.moves.length > moves.length || !old.moves.every((m, i) => m === moves[i]);
            // Retain search information between turns; reset for another game, takeback,
            // a different variation, or a change of playing strength.
            if (resetHash)
                this.send('ucinewgame');
            this.set('UCI_LimitStrength', false);
            this.set('Skill Level', cfg.skill);
            this.set('MultiPV', 1);
            this.set('Ponder', false);
            const ready = this.receive(line => line === 'readyok', 10000);
            this.send('isready');
            await ready;
            if (token !== this.generation)
                throw aborted();
            this.send('position fen ' + initialFen + (moves.length ? ' moves ' + moves.join(' ') : ''));
            this.position = { fen: initialFen, moves: [...moves], skill: cfg.skill };
            const started = performance.now();
            const report = { level, hint, skill: cfg.skill, timeLimitMs: cfg.time, depthLimit: cfg.depth, depth: 0, nodes: 0, engineMs: 0, elapsedMs: 0, bestMove: '', historyLength: moves.length, resetHash };
            observe = line => {
                if (!line.startsWith('info depth ') || /\bmultipv (?!1\b)\d+/.test(line))
                    return;
                for (const [field, key] of [['depth', 'depth'], ['nodes', 'nodes'], ['time', 'engineMs']]) {
                    const value = new RegExp(`\\b${field} (\\d+)`).exec(line)?.[1];
                    if (value)
                        report[key] = Number(value);
                }
            };
            this.listeners.add(observe);
            const best = this.receive(line => line.startsWith('bestmove '), cfg.time + 12000);
            this.send(`go${cfg.depth ? ' depth ' + cfg.depth : ''} movetime ${cfg.time}`);
            const move = (await best).split(/\s+/)[1];
            if (token !== this.generation)
                throw aborted();
            if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))
                throw new Error('Stockfish returned no playable move');
            report.bestMove = move;
            report.elapsedMs = Math.round(performance.now() - started);
            this.lastSearch = report;
            return move;
        }
        catch (error) {
            if (token === this.generation)
                this.cancel(error instanceof Error ? error : new Error(String(error)));
            throw error;
        }
        finally {
            if (observe)
                this.listeners.delete(observe);
            if (token === this.generation)
                this.searching = false;
        }
    }
    /**
     * Full-strength score of a position, from the side to move's point of view. Used by the game
     * review and the optional evaluation line, on an engine of their own, never the one that plays.
     */
    async evaluate(initialFen, moves, time) {
        if (this.searching)
            throw new Error('Stockfish is already thinking');
        if (/[\r\n]/.test(initialFen) || initialFen.split(' ').length !== 6 || moves.some(m => !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(m)))
            throw new Error('Invalid chess search request');
        const token = ++this.generation, limit = Math.max(50, Math.min(5000, Math.floor(time)));
        this.searching = true;
        let observe = null;
        try {
            await this.start();
            if (token !== this.generation)
                throw aborted();
            this.set('UCI_LimitStrength', false);
            this.set('Skill Level', 20);
            this.set('MultiPV', 1);
            this.set('Ponder', false);
            const ready = this.receive(line => line === 'readyok', 10000);
            this.send('isready');
            await ready;
            if (token !== this.generation)
                throw aborted();
            this.send('position fen ' + initialFen + (moves.length ? ' moves ' + moves.join(' ') : ''));
            this.position = null; // A later game search on this engine must not trust this hash state.
            const result = { best: '', cp: 0, mate: null };
            observe = line => {
                // Bound-only lines are provisional; the exact score of the same depth follows.
                if (!line.startsWith('info depth ') || /\b(?:lowerbound|upperbound)\b/.test(line))
                    return;
                const score = /\bscore (cp|mate) (-?\d+)/.exec(line);
                if (!score)
                    return;
                if (score[1] === 'cp') {
                    result.cp = Number(score[2]);
                    result.mate = null;
                }
                else
                    result.mate = Number(score[2]);
            };
            this.listeners.add(observe);
            const best = this.receive(line => line.startsWith('bestmove '), limit + 12000);
            this.send(`go movetime ${limit}`);
            const move = (await best).split(/\s+/)[1];
            if (token !== this.generation)
                throw aborted();
            result.best = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move) ? move : '';
            return result;
        }
        catch (error) {
            if (token === this.generation)
                this.cancel(error instanceof Error ? error : new Error(String(error)));
            throw error;
        }
        finally {
            if (observe)
                this.listeners.delete(observe);
            if (token === this.generation)
                this.searching = false;
        }
    }
    /** Load the engine ahead of the first search so the opening reply is not delayed by startup. */
    warm() { void this.start().catch(() => { }); }
    cancel(error = aborted()) {
        this.generation++;
        this.worker?.terminate();
        this.worker = null;
        this.boot = null;
        this.ready = false;
        this.position = null;
        for (const reject of [...this.rejectors])
            reject(error);
        this.searching = false;
    }
}
