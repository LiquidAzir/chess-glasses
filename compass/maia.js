// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Maia-3 opponent: plays the move a person of the chosen rating would most likely play.
// It runs in its own worker (maia-worker.ts) beside Stockfish's, with the same shape as
// Engine.best(), and is only started once a Maia level is chosen.
/** Sampling: mostly the likeliest human moves, with a person's variety, never the long tail. */
export const MAIA_TEMPERATURE = 1, MAIA_TOP_P = 0.9;
const aborted = () => new DOMException('Maia cancelled', 'AbortError');
export class Maia {
    name = 'Maia-3 5M';
    ready = false;
    searching = false;
    lastMove = null;
    worker = null;
    next = 0;
    pending = new Map();
    generation = 0;
    url() { return new URL('engine/maia3-5m-int8.bin', document.baseURI).href; }
    start() {
        if (this.worker)
            return this.worker;
        const worker = new Worker(new URL('./maia-worker.js', import.meta.url), { type: 'module' });
        worker.onmessage = (event) => {
            const data = event.data;
            const job = this.pending.get(data.id);
            if (!job)
                return;
            this.pending.delete(data.id);
            clearTimeout(job.timer);
            if (data.type === 'error')
                job.reject(new Error(data.message ?? 'Maia failed'));
            else
                job.resolve(data);
        };
        worker.onerror = event => { event.preventDefault?.(); this.fail(new Error('Maia could not start.')); };
        this.worker = worker;
        return worker;
    }
    async request(message, timeout) {
        const worker = this.start(), id = ++this.next;
        return new Promise((resolve, reject) => {
            const timer = window.setTimeout(() => { this.pending.delete(id); reject(new Error('Maia timed out.')); }, timeout);
            this.pending.set(id, { resolve, reject, timer });
            worker.postMessage({ ...message, id, url: this.url() });
        });
    }
    /** Load the weights ahead of the first move. */
    warm() {
        if (this.ready)
            return;
        void this.request({ type: 'load' }, 30_000).then(() => { this.ready = true; }, () => { });
    }
    /** The move for the side to move in `fen`, played as a person rated `elo` against one rated `oppo`. */
    async best(fen, elo, oppo = elo) {
        if (this.searching)
            throw new Error('Maia is already thinking');
        const token = ++this.generation, started = performance.now();
        this.searching = true;
        try {
            const result = await this.request({ type: 'move', fen, elo, oppo, temperature: MAIA_TEMPERATURE, topP: MAIA_TOP_P }, 30_000);
            if (token !== this.generation)
                throw aborted();
            this.ready = true;
            const move = String(result.move ?? '');
            if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move))
                throw new Error('Maia returned no playable move');
            this.lastMove = { elo, move, ms: Number(result.ms), candidates: Number(result.candidates), elapsedMs: Math.round(performance.now() - started) };
            return move;
        }
        finally {
            if (token === this.generation)
                this.searching = false;
        }
    }
    /** Drop the move being worked out. The worker keeps its weights; its answer is simply ignored. */
    cancel() { this.generation++; this.searching = false; }
    fail(error) {
        for (const job of this.pending.values()) {
            clearTimeout(job.timer);
            job.reject(error);
        }
        this.pending.clear();
        this.worker?.terminate();
        this.worker = null;
        this.ready = false;
        this.searching = false;
    }
    /** Stop the worker; the next request starts a fresh one. */
    reset() { this.generation++; this.fail(aborted()); }
}
