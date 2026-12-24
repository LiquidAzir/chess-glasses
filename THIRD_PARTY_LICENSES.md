# Sources and licenses

The Meta client is distributed under [GPL version 3](LICENSE). The Chess Compass 0.7.0 modules are adapted under GPL-3.0-or-later. They were converted from TypeScript to JavaScript with local module paths, a native module worker for Maia, a stable Stockfish WASM filename and a Meta PGN site header. Meta-specific rendering, controls, offline caching and training persistence are in the unminified client files. The source for the deployed app is served directly at the same origin.

## Engine source and model

- [Stockfish.js 18.0.8](https://github.com/nmrugg/stockfish.js/tree/93c994592dcf3b4b21052ab925e9b534df9c0918) is [GPL-3.0](licenses/Stockfish-GPL-3.0.txt). The active runtime uses the unmodified single-threaded Lite JS and WASM in engine/. The WASM file is named worker.wasm for discovery by worker.js. Extract the [exact source](source/stockfish-18.0.8-source.tar.gz), put [nn-9067e33176e8.nnue](source/nn-9067e33176e8.nnue) under its src directory, and use upstream Emscripten 3.1.7 with `node build.js --lite --single-threaded --no-split`. Check [engine hashes](source/ENGINE-SHA256.txt). The legacy stockfish/ directory retains its original notices and is outside the runtime.
- [Maia-3](https://github.com/CSSLab/maia3/tree/1e13597c42d4858b7cfd7cfdae01e297263364b2) by CSSLab, University of Toronto, uses [AGPL-3.0](licenses/Maia3-AGPL-3.0.txt) for its code and weights. [Upstream source archive](source/maia3-1e13597-source.zip), [forward pass](compass/maia-net.js), [worker](compass/maia-worker.js), [conversion script](source/make-maia.py), [reference generator](source/maia-reference.py) and [reference test](tests/maia-test.js) are included.
- The 5M model uses [UofTCSSLab/Maia3-5M](https://huggingface.co/UofTCSSLab/Maia3-5M/tree/b6559de2398d7140b985f28fd2c19fb5e47ddabe). To reproduce the row-wise int8 weights use PyTorch and `python source/make-maia.py maia3-5m.pt` with that checkpoint.

## Rules, positions and studies

- [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0) by Jeff Hlywa and contributors is distributed under [BSD-2-Clause](licenses/chess.js-BSD-2-Clause.txt).
- [Lichess puzzles and opening names](licenses/Lichess-data-CC0.txt) are CC0. Lichess does not endorse this app.
- Starter puzzles, classic game scores and menu ideas adapted from EvenChess by Dustin Harmon retain its [MIT notice](licenses/EvenChess-MIT.txt).
