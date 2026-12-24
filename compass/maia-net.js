// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Maia-3 (CSSLab, https://github.com/CSSLab/maia3, AGPL-3.0) forward pass in plain TypeScript,
// for the 5M checkpoint (UofTCSSLab/Maia3-5M). It follows maia3/models.py and the engine's
// default UCI behaviour: the current position fills all history slots, and the move comes from
// the policy head alone (no search), which is what makes Maia play like a person of the given
// rating. Weights are 8-bit per-row quantized by scripts/make-maia.py; scripts/maia-test.ts
// checks this code against the PyTorch model.
import { Chess } from '../chess-rules.js';
export const MAIA_FORMAT = 'maia3-int8-v1';
export const MOVE_LOGITS = 4096 + 256;
const PROMOTIONS = ['q', 'r', 'b', 'n'];
const PIECES = 'pnbrqk';
/** Read the weight file written by scripts/make-maia.py into float tensors. */
export function readWeights(buffer) {
    const bytes = new Uint8Array(buffer), view = new DataView(buffer);
    const magic = String.fromCharCode(...bytes.subarray(0, 8));
    if (magic !== 'MAIA3Q1\0')
        throw new Error('Not a Maia weight file');
    const headerLength = view.getUint32(8, true);
    const header = JSON.parse(new TextDecoder().decode(bytes.subarray(12, 12 + headerLength)));
    if (header.format !== MAIA_FORMAT)
        throw new Error('Unsupported Maia weight format');
    const base = 12 + headerLength, tensors = new Map();
    for (const [name, entry] of Object.entries(header.tensors)) {
        const count = entry.shape.reduce((a, b) => a * b, 1);
        if (entry.type === 'f32') {
            tensors.set(name, new Float32Array(buffer.slice(base + entry.offset, base + entry.offset + count * 4)));
            continue;
        }
        // 8-bit rows, each with its own scale.
        const rows = entry.shape[0], cols = count / rows, out = new Float32Array(count);
        const q = new Int8Array(buffer, base + entry.offset, count), scales = new Float32Array(buffer.slice(base + entry.scales, base + entry.scales + rows * 4));
        for (let r = 0; r < rows; r++) {
            const s = scales[r];
            for (let c = 0, i = r * cols; c < cols; c++, i++)
                out[i] = q[i] * s;
        }
        tensors.set(name, out);
    }
    return { config: header.config, tensors };
}
// erf to about 1e-7 (Numerical Recipes erfc), for the exact GELU the model was trained with.
function erf(x) {
    const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807
        + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? 1 - r : r - 1;
}
const gelu = (x) => 0.5 * x * (1 + erf(x * Math.SQRT1_2));
/** out[t][o] = in[t] · w[o] (+ b[o]) for `tokens` rows. Four rows share each weight load. */
function linear(out, input, w, b, tokens, inDim, outDim) {
    for (let t = 0; t < tokens; t += 4) {
        const x0 = t * inDim, x1 = x0 + inDim, x2 = x1 + inDim, x3 = x2 + inDim, rows = Math.min(4, tokens - t);
        for (let o = 0; o < outDim; o++) {
            const wo = o * inDim;
            let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
            if (rows === 4) {
                for (let i = 0; i < inDim; i++) {
                    const v = w[wo + i];
                    s0 += input[x0 + i] * v;
                    s1 += input[x1 + i] * v;
                    s2 += input[x2 + i] * v;
                    s3 += input[x3 + i] * v;
                }
            }
            else {
                for (let i = 0; i < inDim; i++) {
                    const v = w[wo + i];
                    s0 += input[x0 + i] * v;
                    if (rows > 1)
                        s1 += input[x1 + i] * v;
                    if (rows > 2)
                        s2 += input[x2 + i] * v;
                }
            }
            const bias = b ? b[o] : 0;
            out[t * outDim + o] = s0 + bias;
            if (rows > 1)
                out[(t + 1) * outDim + o] = s1 + bias;
            if (rows > 2)
                out[(t + 2) * outDim + o] = s2 + bias;
            if (rows > 3)
                out[(t + 3) * outDim + o] = s3 + bias;
        }
    }
}
function layerNorm(x, rows, dim, w, b, eps = 1e-5) {
    for (let r = 0; r < rows; r++) {
        const at = r * dim;
        let mean = 0, varSum = 0;
        for (let i = 0; i < dim; i++)
            mean += x[at + i];
        mean /= dim;
        for (let i = 0; i < dim; i++) {
            const d = x[at + i] - mean;
            varSum += d * d;
        }
        const inv = 1 / Math.sqrt(varSum / dim + eps);
        for (let i = 0; i < dim; i++)
            x[at + i] = (x[at + i] - mean) * inv * w[i] + b[i];
    }
}
// torch.nn.RMSNorm with eps=None uses the float32 machine epsilon.
function rmsNorm(x, rows, dim, w, eps = 1.1920928955078125e-7) {
    for (let r = 0; r < rows; r++) {
        const at = r * dim;
        let sum = 0;
        for (let i = 0; i < dim; i++)
            sum += x[at + i] * x[at + i];
        const inv = 1 / Math.sqrt(sum / dim + eps);
        for (let i = 0; i < dim; i++)
            x[at + i] = x[at + i] * inv * w[i];
    }
}
export class MaiaNet {
    config;
    t;
    x;
    y;
    qkv;
    att;
    hidden;
    bias;
    scores;
    constructor(weights) {
        this.config = weights.config;
        this.t = weights.tensors;
        const { dim, mlp, heads } = this.config;
        this.x = new Float32Array(64 * dim);
        this.y = new Float32Array(64 * dim);
        this.qkv = new Float32Array(64 * dim * 3);
        this.att = new Float32Array(64 * dim);
        this.hidden = new Float32Array(64 * Math.max(mlp, dim));
        this.bias = new Float32Array(heads * 4096);
        this.scores = new Float32Array(64);
        for (const name of ['token_projection.weight', 'proj_sq_from.weight', 'proj_sq_to.weight', 'promo_bias_proj.weight'])
            this.w(name);
    }
    w(name) { const v = this.t.get(name); if (!v)
        throw new Error(`Maia weight missing: ${name}`); return v; }
    /**
     * Raw move scores for every legal move of `fen`, from the point of view of the side to move,
     * conditioned on that player's rating and the opponent's.
     */
    score(fen, selfElo, oppoElo) {
        const chess = new Chess(fen), legal = chess.moves({ verbose: true });
        if (!legal.length)
            return [];
        const logits = this.forward(fen, selfElo, oppoElo), black = chess.turn() === 'b';
        return legal.map(m => ({ uci: m.from + m.to + (m.promotion ?? ''), logit: logits[moveIndex(m.from, m.to, m.promotion, black)] }));
    }
    /** The 4352 move logits for a position, in the mirrored frame when Black is to move. */
    forward(fen, selfElo, oppoElo) {
        const { dim, heads, blocks, mlp, emb, history, gabGen, gabMid, headDim } = this.config;
        const { x, y, qkv, att, hidden, bias } = this;
        const inDim = 12 * history + 2 * emb;
        // ---- tokens: each square holds one piece code, repeated in every history slot.
        const codes = boardCodes(fen);
        const wp = this.w('token_projection.weight'), bp = this.w('token_projection.bias');
        const lowW = this.w('elo_embedding_low.weight'), highW = this.w('elo_embedding_high.weight');
        const eloVector = (elo) => {
            const weightLow = Math.max(0, Math.min(5000, Math.round(elo))) / 5000, out = new Float32Array(emb);
            for (let i = 0; i < emb; i++)
                out[i] = weightLow * lowW[i] + (1 - weightLow) * highW[i];
            return out;
        };
        const self = eloVector(selfElo), oppo = eloVector(oppoElo), shared = new Float32Array(dim);
        for (let o = 0; o < dim; o++) {
            let s = bp[o];
            const row = o * inDim + 12 * history;
            for (let i = 0; i < emb; i++)
                s += wp[row + i] * self[i] + wp[row + emb + i] * oppo[i];
            shared[o] = s;
        }
        for (let sq = 0; sq < 64; sq++) {
            const code = codes[sq];
            for (let o = 0; o < dim; o++) {
                let s = shared[o];
                if (code >= 0)
                    for (let h = 0; h < history; h++)
                        s += wp[o * inDim + h * 12 + code];
                x[sq * dim + o] = s;
            }
        }
        // ---- encoder blocks (post-norm), each with its geometric attention bias.
        const gab = this.w('gab_shared_weight'), dh = dim / heads, scale = 1 / Math.sqrt(dh);
        const mean = new Float32Array(dim), mid = new Float32Array(gabMid), gen = new Float32Array(heads * gabGen);
        for (let layer = 0; layer < blocks; layer++) {
            const p = `transformer.layers.${layer}.`;
            // Geometric attention bias from the mean square token.
            mean.fill(0);
            for (let sq = 0; sq < 64; sq++)
                for (let i = 0; i < dim; i++)
                    mean[i] += x[sq * dim + i];
            for (let i = 0; i < dim; i++)
                mean[i] /= 64;
            linear(mid, mean, this.w(p + 'self_attn.sm2.weight'), this.w(p + 'self_attn.sm2.bias'), 1, dim, gabMid);
            for (let i = 0; i < gabMid; i++)
                mid[i] = gelu(mid[i]);
            layerNorm(mid, 1, gabMid, this.w(p + 'self_attn.ln1.weight'), this.w(p + 'self_attn.ln1.bias'));
            linear(gen, mid, this.w(p + 'self_attn.sm3.weight'), this.w(p + 'self_attn.sm3.bias'), 1, gabMid, heads * gabGen);
            for (let i = 0; i < gen.length; i++)
                gen[i] = gelu(gen[i]);
            layerNorm(gen, 1, heads * gabGen, this.w(p + 'self_attn.ln2.weight'), this.w(p + 'self_attn.ln2.bias'));
            linear(bias, gen, gab, null, heads, gabGen, 4096);
            // Multi-head attention without projection biases.
            linear(qkv, x, this.w(p + 'self_attn.mha.in_proj_weight'), null, 64, dim, 3 * dim);
            const scores = this.scores;
            for (let h = 0; h < heads; h++) {
                const hq = h * dh, hk = dim + h * dh, hv = 2 * dim + h * dh, hb = h * 4096;
                for (let i = 0; i < 64; i++) {
                    let max = -Infinity;
                    const qi = i * 3 * dim + hq;
                    for (let j = 0; j < 64; j++) {
                        const kj = j * 3 * dim + hk;
                        let s = 0;
                        for (let d = 0; d < dh; d++)
                            s += qkv[qi + d] * qkv[kj + d];
                        s = s * scale + bias[hb + i * 64 + j];
                        scores[j] = s;
                        if (s > max)
                            max = s;
                    }
                    let sum = 0;
                    for (let j = 0; j < 64; j++) {
                        const e = Math.exp(scores[j] - max);
                        scores[j] = e;
                        sum += e;
                    }
                    const out = i * dim + h * dh;
                    for (let d = 0; d < dh; d++)
                        att[out + d] = 0;
                    for (let j = 0; j < 64; j++) {
                        const pj = scores[j] / sum, vj = j * 3 * dim + hv;
                        for (let d = 0; d < dh; d++)
                            att[out + d] += pj * qkv[vj + d];
                    }
                }
            }
            linear(y, att, this.w(p + 'self_attn.mha.out_proj.weight'), null, 64, dim, dim);
            for (let i = 0; i < 64 * dim; i++)
                x[i] += y[i];
            rmsNorm(x, 64, dim, this.w(p + 'norm1.weight'));
            linear(hidden, x, this.w(p + 'linear1.weight'), this.w(p + 'linear1.bias'), 64, dim, mlp);
            for (let i = 0; i < 64 * mlp; i++)
                hidden[i] = gelu(hidden[i]);
            linear(y, hidden, this.w(p + 'linear2.weight'), this.w(p + 'linear2.bias'), 64, mlp, dim);
            for (let i = 0; i < 64 * dim; i++)
                x[i] += y[i];
            rmsNorm(x, 64, dim, this.w(p + 'norm2.weight'));
        }
        layerNorm(x, 64, dim, this.w('transformer.norm.weight'), this.w('transformer.norm.bias'));
        // ---- policy: source-destination attention plus promotion biases.
        const from = new Float32Array(64 * headDim), to = new Float32Array(64 * headDim);
        linear(from, x, this.w('proj_sq_from.weight'), null, 64, dim, headDim);
        linear(to, x, this.w('proj_sq_to.weight'), null, 64, dim, headDim);
        const logits = new Float32Array(MOVE_LOGITS), root = Math.sqrt(headDim);
        for (let i = 0; i < 64; i++)
            for (let j = 0; j < 64; j++) {
                let s = 0;
                for (let d = 0; d < headDim; d++)
                    s += from[i * headDim + d] * to[j * headDim + d];
                logits[i * 64 + j] = s / root;
            }
        const promo = new Float32Array(32);
        linear(promo, to.subarray(56 * headDim), this.w('promo_bias_proj.weight'), null, 8, headDim, 4);
        for (let f = 0; f < 8; f++)
            for (let t = 0; t < 8; t++)
                for (let k = 0; k < 4; k++)
                    logits[4096 + (f * 8 + t) * 4 + k] = logits[(48 + f) * 64 + 56 + t] + promo[t * 4 + k] * root;
        return logits;
    }
}
/** Piece code per square (0-5 own pieces, 6-11 the opponent's, -1 empty), Black-to-move boards mirrored. */
export function boardCodes(fen) {
    const [placement, turn] = fen.split(' '), codes = new Int8Array(64).fill(-1), black = turn === 'b';
    placement.split('/').forEach((row, i) => {
        let file = 0, rank = 7 - i;
        for (const ch of row) {
            if (ch >= '1' && ch <= '8') {
                file += Number(ch);
                continue;
            }
            const white = ch === ch.toUpperCase(), type = PIECES.indexOf(ch.toLowerCase());
            if (type < 0)
                throw new Error('Bad FEN');
            const own = white !== black, square = (black ? 7 - rank : rank) * 8 + file;
            codes[square] = type + (own ? 0 : 6);
            file++;
        }
    });
    return codes;
}
const squareIndex = (sq, mirror) => (sq.charCodeAt(0) - 97) + 8 * (mirror ? 8 - Number(sq[1]) : Number(sq[1]) - 1);
/** Index of a move in the model's move list, with Black's moves mirrored like the board. */
export function moveIndex(from, to, promotion, black) {
    if (promotion)
        return 4096 + ((from.charCodeAt(0) - 97) * 8 + (to.charCodeAt(0) - 97)) * 4 + PROMOTIONS.indexOf(promotion);
    return squareIndex(from, black) * 64 + squareIndex(to, black);
}
/** Choose a move: sample from the policy at `temperature`, keeping the most likely moves up to `topP`. */
export function chooseMove(scored, temperature, topP, random = Math.random) {
    if (!scored.length)
        return null;
    const sorted = scored.slice().sort((a, b) => b.logit - a.logit);
    if (temperature <= 0)
        return sorted[0].uci;
    const max = sorted[0].logit, weights = sorted.map(s => Math.exp((s.logit - max) / temperature));
    const total = weights.reduce((a, b) => a + b, 0);
    let kept = 0, cumulative = 0;
    for (const w of weights) {
        kept++;
        cumulative += w / total;
        if (cumulative >= topP)
            break;
    }
    const keptTotal = weights.slice(0, kept).reduce((a, b) => a + b, 0);
    let pick = random() * keptTotal;
    for (let i = 0; i < kept; i++) {
        pick -= weights[i];
        if (pick <= 0)
            return sorted[i].uci;
    }
    return sorted[kept - 1].uci;
}
