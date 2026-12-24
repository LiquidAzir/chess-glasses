"""Convert the Maia-3 5M checkpoint to the app's 8-bit weight file.

    python source/make-maia.py <maia3-5m.pt> [engine/maia3-5m-int8.bin]

Source: https://huggingface.co/UofTCSSLab/Maia3-5M (maia3-5m.pt, AGPL-3.0, see
https://github.com/CSSLab/maia3). Needs PyTorch only to read the checkpoint.

Large matrices are stored as signed 8-bit integers with one float32 scale per row
(symmetric, round to nearest). Embeddings, biases and norm weights stay float32.
The value and ponder heads are not used for choosing moves and are left out.
"""
import hashlib, json, struct, sys
from pathlib import Path
import numpy as np
import torch

src = Path(sys.argv[1])
dest = Path(sys.argv[2] if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / 'engine/maia3-5m-int8.bin')
state = torch.load(src, map_location='cpu', weights_only=True)
if 'model_state_dict' in state: state = state['model_state_dict']
state = {k.replace('smolgen', 'gab'): v for k, v in state.items()}

CONFIG = dict(dim=256, heads=8, blocks=8, mlp=512, emb=128, history=8, gabGen=64, gabMid=64, headDim=256)
SKIP = ('last_ln.', 'fc_value', 'fc_ponder')
shared = state['gab_shared_weight']
for name, value in state.items():
    if name.endswith('self_attn.gab_weight'):
        assert torch.equal(value, shared), f'{name} is not the shared attention-bias weight'

def keep(name):
    return not name.startswith(SKIP) and not name.endswith('self_attn.gab_weight')

def quantize(w):
    w = w.astype(np.float32)
    scale = np.abs(w).max(axis=1) / 127.0
    scale[scale == 0] = 1.0
    q = np.clip(np.rint(w / scale[:, None]), -127, 127).astype(np.int8)
    return q, scale.astype(np.float32)

tensors, blobs, offset = {}, [], 0
def add(data):
    global offset
    pad = (-offset) % 4
    if pad: blobs.append(b'\0' * pad); offset += pad
    at = offset; blobs.append(data); offset += len(data)
    return at

for name, value in state.items():
    if not keep(name): continue
    w = value.detach().float().numpy()
    if w.ndim == 2 and w.shape[0] >= 8 and w.shape[1] >= 64:
        q, scale = quantize(w)
        tensors[name] = {'shape': list(w.shape), 'type': 'i8', 'offset': add(q.tobytes()), 'scales': add(scale.tobytes())}
    else:
        tensors[name] = {'shape': list(w.shape), 'type': 'f32', 'offset': add(w.astype('<f4').tobytes())}

header = json.dumps({
    'format': 'maia3-int8-v1', 'config': CONFIG, 'tensors': tensors,
    'source': 'UofTCSSLab/Maia3-5M maia3-5m.pt (AGPL-3.0)', 'source_sha256': hashlib.sha256(src.read_bytes()).hexdigest(),
}, separators=(',', ':')).encode()
header += b' ' * ((-(12 + len(header))) % 4)
dest.parent.mkdir(parents=True, exist_ok=True)
with open(dest, 'wb') as f:
    f.write(b'MAIA3Q1\0'); f.write(struct.pack('<I', len(header))); f.write(header)
    for blob in blobs: f.write(blob)
print(f'Wrote {dest} ({dest.stat().st_size:,} bytes, {len(tensors)} tensors) from {src.name} sha256 {hashlib.sha256(src.read_bytes()).hexdigest()}')
