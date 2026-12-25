# Chess for Meta Ray-Ban Display

[Open Chess](https://chess-glasses.onrender.com/) on a 600 × 600 Meta Display, a phone or a desktop. Select a piece, then a marked destination. Swipe or press arrows to move, pinch or press Enter to choose. Tap squares on a touchscreen. Back cancels a selection before opening the menu. Moving above the board reaches Menu. F toggles desktop fullscreen.

## Play

- New game opens Stockfish 18 Lite or Maia-3. Move right on a Stockfish level to switch to Maia, left to switch back. Stockfish offers eleven strengths from Beginner to Expert. Maia offers twenty human-style ratings from 600 to 2500. Choose White, Black or Random. Menu → Difficulty changes the opponent during play.
- Bullet Blitz offers 1+0, 1+5, 3+0, 3+5, 5+0 and 5+5. The first human move starts the clock. Menus and hiding the app pause it. Hints and takebacks are disabled in timed games.
- Hint marks a move for you to confirm. Take back undoes your last turn and the reply. View log shows move pairs. Copy game writes PGN to the clipboard or opens a paged text view.
- Review game evaluates your decisions using a separate Stockfish worker and compares up to three costly moves with suggested alternatives. Pinch to advance. Left and right step through the positions. Back cancels a running review. Last game reopens your most recent result.
- Display options saves your board, pieces, coordinates, orientation, evaluation and sound. Untimed games show opening names from a book of 2,853 lines.

## Boards and pieces

Open **Display options** on the home screen or in a paused game. Combine any of the 24 boards with any of the 16 piece sets for 384 looks. **Matched styles** offers one preset for each board. **Shuffle** proposes a different board and set together. Choose **Use this combination** to keep it or **Shuffle again** for another suggestion.

Move up or down to preview both sides. Left and right jump five entries. Select to save, or go back to keep the current look. The same pieces appear in the captured piece trays. Browsing preserves the current position, selection and training progress. The artwork is bundled for offline play.

## Practice

Puzzles offers 2,817 Lichess positions in Puzzle Mix, Survival, Daily Puzzle and 27 themes. The difficulty offset applies to Mix and themes. Any checkmate wins. A miss or Show answer ends a streak. A solved board normally advances after 1.4 seconds. Move the cursor to stop it. Replay line steps through the answer. Three misses end Survival. Only the first daily attempt counts.

Academy offers Coordinates, 1,050 tactics, 547 checkmates, Knight Path and four historic games. Menu → Back to your game returns to the match. Training progress, the active puzzle and the active match are stored separately on the device. The previous mrbd_chess_v1 FEN and PGN saves import automatically. New saves replay the full move list to preserve repetition and castling.

## Local play and verification

Run `node scripts/serve.cjs` and visit http://127.0.0.1:5201/. No build, server-side engine or account is required. Visit once online and let Controls & help show offline readiness. Offline reload needs a browser that supports service workers and keeps site storage. Both engine files are cached for offline use. Only a Maia game instantiates its inference worker. The static deployment uses the repository root on main. Change the cache name in sw.js with each runtime release.

With Playwright and Chromium available, `npm test` runs the feature, academy, reference-model and original browser regressions. For the extended browser suites, run the preview with PORT set to 5273 and execute `node tests/display.cjs`, `node tests/styles.cjs` and `node tests/matches.cjs`. The first two disconnect their browsers after caching the app and check game flows and all 384 combinations. The last drives six matches to completion. All use disposable browser profiles. CHESS_URL overrides the preview address.

See [licenses and engine sources](THIRD_PARTY_LICENSES.md). The engine and data are included locally. No remote chess API is used.
