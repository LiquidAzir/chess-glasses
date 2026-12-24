// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Background worker for Maia-3: loads the 8-bit weights once and answers move requests,
// so the page (and the glasses' display updates) never wait on the network's arithmetic.
import { MaiaNet, readWeights, chooseMove } from './maia-net.js';
const scope = self;
let net = null;
/** fetch where it works; packaged WebViews that refuse fetch on local files still allow XHR. */
async function download(url) {
    try {
        const response = await fetch(url);
        if (response.ok)
            return await response.arrayBuffer();
    }
    catch { /* fall through to XHR */ }
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url);
        xhr.responseType = 'arraybuffer';
        xhr.onload = () => xhr.response && (xhr.status === 0 || xhr.status < 400) ? resolve(xhr.response) : reject(new Error('Maia weights could not be read'));
        xhr.onerror = () => reject(new Error('Maia weights could not be read'));
        xhr.send();
    });
}
function load(url) {
    net ??= download(url).then(buffer => new MaiaNet(readWeights(buffer)));
    // A failed load is tried again on the next request instead of failing for good.
    net.catch(() => { net = null; });
    return net;
}
scope.onmessage = async (event) => {
    const msg = event.data;
    try {
        const model = await load(msg.url);
        if (msg.type === 'load') {
            scope.postMessage({ type: 'ready', id: msg.id });
            return;
        }
        const started = performance.now(), scored = model.score(msg.fen, msg.elo, msg.oppo);
        const move = chooseMove(scored, msg.temperature, msg.topP);
        scope.postMessage({ type: 'move', id: msg.id, move, ms: Math.round(performance.now() - started), candidates: scored.length });
    }
    catch (error) {
        scope.postMessage({ type: 'error', id: msg.id, message: error instanceof Error ? error.message : String(error) });
    }
};
