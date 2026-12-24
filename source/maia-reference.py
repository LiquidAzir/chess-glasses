"""Reference move scores from CSSLab's own PyTorch Maia-3, for scripts/maia-test.ts.

    python scripts/maia-reference.py <maia3 source folder> <maia3-5m.pt> <weights.bin> <out.json>

Runs the model exactly as maia3/uci.py does by default (the current position fills every
history slot), once with the original float weights and once with the 8-bit weights the
app ships, on a fixed set of positions and ratings.
"""
import json, random, struct, sys
from argparse import Namespace
from collections import deque
from pathlib import Path
import numpy as np
import torch
import chess

source, checkpoint, weights, out = sys.argv[1:5]
sys.path.insert(0, str(Path(source).resolve()))
from maia3.models import MAIA3Model
from maia3.dataset import tokenize_board, get_historical_tokens, get_legal_moves_mask
from maia3.utils import get_all_possible_moves, mirror_move
from maia3.model_registry import MODEL_SPECS

spec = next(s for s in MODEL_SPECS if s.name == 'maia3-5m')
cfg = Namespace(**spec.config)
torch.manual_seed(0)

def load(state):
    model = MAIA3Model(cfg)
    missing, unexpected = model.load_state_dict({k.replace('smolgen', 'gab'): v for k, v in state.items()}, strict=False)
    assert not missing, missing
    return model.eval()

state = torch.load(checkpoint, map_location='cpu', weights_only=True)
if 'model_state_dict' in state: state = state['model_state_dict']
float_model = load(state)

# The same model with the app's 8-bit weights, read back from the shipped file.
raw = Path(weights).read_bytes()
assert raw[:8] == b'MAIA3Q1\0'
length = struct.unpack('<I', raw[8:12])[0]
header = json.loads(raw[12:12 + length]); base = 12 + length
quant_state = {k: v.clone() for k, v in state.items()}
for name, entry in header['tensors'].items():
    count = int(np.prod(entry['shape']))
    if entry['type'] == 'f32':
        w = np.frombuffer(raw, '<f4', count, base + entry['offset']).reshape(entry['shape'])
    else:
        rows = entry['shape'][0]
        q = np.frombuffer(raw, np.int8, count, base + entry['offset']).reshape(entry['shape']).astype(np.float32)
        w = q * np.frombuffer(raw, '<f4', rows, base + entry['scales'])[:, None]
    key = name if name in quant_state else name.replace('gab', 'smolgen')
    quant_state[key] = torch.tensor(np.array(w))
    if key == 'smolgen_shared_weight':
        for k in quant_state:
            if k.endswith('self_attn.smolgen_weight'): quant_state[k] = quant_state[key]
quant_model = load(quant_state)

all_moves = get_all_possible_moves(); index = {m: i for i, m in enumerate(all_moves)}

def scores(model, board, elo):
    tokens = get_historical_tokens(deque([tokenize_board(board)], maxlen=8), cfg, 0.0, 0.0, 0.0, 0.0).unsqueeze(0)
    with torch.no_grad():
        logits = model(tokens, torch.tensor([elo]), torch.tensor([elo]))[0][0]
    result = {}
    for move in board.legal_moves:
        u = move.uci(); key = u if board.turn == chess.WHITE else mirror_move(u)
        result[u] = float(logits[index[key]])
    return result

# Positions: games played by sampling the float model at mixed ratings, so they look like
# real games, plus positions chosen for promotions, castling, en passant and Black to move.
rng = random.Random(20261215)
positions = []
for game in range(24):
    board = chess.Board(); elo = rng.choice([800, 1200, 1600, 2000])
    for ply in range(rng.randint(10, 70)):
        if board.is_game_over(): break
        if ply % 7 == 3: positions.append(board.fen())
        s = scores(float_model, board, elo); moves = list(s); w = np.exp(np.array(list(s.values())) - max(s.values()))
        board.push_uci(rng.choices(moves, weights=w)[0])
positions += [
    '8/P6k/8/8/8/8/7p/K7 w - - 0 1', '8/P6k/8/8/8/8/7p/K7 b - - 0 1', 'r3k2r/pppq1ppp/2npbn2/4p3/4P3/2NPBN2/PPPQ1PPP/R3K2R w KQkq - 4 8',
    'r3k2r/pppq1ppp/2npbn2/4p3/4P3/2NPBN2/PPPQ1PPP/R3K2R b KQkq - 4 8', 'rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3',
    '1r4k1/2P2ppp/8/8/8/8/5PPP/6K1 w - - 0 1', '6k1/5ppp/8/8/8/8/2p2PPP/1R4K1 b - - 0 1',
]
cases = []
for i, fen in enumerate(positions):
    board = chess.Board(fen)
    if board.is_game_over(): continue
    for elo in ([600, 1500, 2400] if i % 2 else [1100, 1900]):
        f, q = scores(float_model, board, elo), scores(quant_model, board, elo)
        cases.append({'fen': fen, 'elo': elo, 'float': f, 'quant': q})
top = lambda d: max(d, key=d.get)
agree = sum(top(c['float']) == top(c['quant']) for c in cases)
def probs(d):
    v = np.array(list(d.values())); e = np.exp(v - v.max()); return e / e.sum()
tv = np.mean([0.5 * np.abs(probs(c['float']) - probs(c['quant'])).sum() for c in cases])
Path(out).write_text(json.dumps({'checkpoint_sha256': header['source_sha256'], 'cases': cases}))
print(f'{len(cases)} cases from {len(positions)} positions; 8-bit top move matches float {agree}/{len(cases)}; mean probability difference (total variation) {tv:.4f}')
