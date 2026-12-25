import { displayHost } from './display.js';
import { Chess } from './chess-rules.js';
import { pieceSvg, paintBoard, previewStrip, prepare, repaintArt, boards, sets } from './art.js';
import { sfx } from './sounds.js';
import {
  Game,
  asMove,
  uci,
  decode,
  LEVELS,
  SETTINGS,
  STOCKFISH_LEVELS,
  MAIA_LEVELS,
  isMaia,
  newClock,
  formatClock,
  TIME_CONTROLS,
} from './compass/game.js';
import { Engine } from './compass/stockfish.js';
import { Maia } from './compass/maia.js';
import { gamePgn } from './compass/pgn.js';
import { openingName, shortOpening } from './compass/openings.js';
import { scoreLabel, centipawns, severity } from './compass/review.js';
import { decodeSettings } from './compass/settings.js';
import { PUZZLE_THEMES, DIFFICULTIES, DIFFICULTY_LABELS, puzzlePool, setLabel } from './compass/puzzles.js';
import { dailyStreak, dateKey } from './compass/progress.js';
import { FAMOUS_GAMES, knightMoves, puzzleMoves } from './compass/academy.js';
import { Trainer } from './trainer.js';
import { reviewGame } from './review-game.js';

const $ = (id) => document.getElementById(id);
const boardEl = $('board'),
  statusEl = $('status-text');
const state = {
  game: null,
  human: 'w',
  selected: null,
  cursor: { f: 4, r: 6 },
  lastMove: null,
  thinking: false,
};
function isFlipped() {
  return (state.human === 'b') !== (prefs.position === 'top');
}
function squareName(f, r) {
  // r=0 → '8', r=7 → '1'
  return String.fromCharCode(97 + f) + (8 - r);
}
function parseSquare(sq) {
  const f = sq.charCodeAt(0) - 97;
  const r = 8 - parseInt(sq[1], 10);
  return { f, r };
}

function renderBoard() {
  if (!state.game) return;

  // Compute legal targets for the selected piece
  const targets = new Set();
  const captureTargets = new Set();
  if (mode === 'training' && drill.kind === 'knight' && !drill.status) {
    for (const to of knightMoves(drill.path.at(-1))) targets.add(to);
  }
  if (state.selected) {
    state.selected.moves.forEach((m) => {
      targets.add(m.to);
      if (m.captured || m.flags.includes('e')) captureTargets.add(m.to);
    });
  }

  // Find king-in-check square (if any)
  let checkSq = null;
  if (state.game.inCheck()) {
    const turn = state.game.turn();
    const board = state.game.board();
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const c = board[r][f];
        if (c && c.type === 'k' && c.color === turn) {
          checkSq = squareName(f, r);
          break;
        }
      }
    }
  }

  const board = state.game.board();
  const html = [];
  for (let dispR = 0; dispR < 8; dispR++) {
    for (let dispF = 0; dispF < 8; dispF++) {
      const r = isFlipped() ? 7 - dispR : dispR;
      const f = isFlipped() ? 7 - dispF : dispF;
      const sq = squareName(f, r);
      const cell = board[r][f];
      const light = (r + f) % 2 === 0;
      const classes = ['sq', light ? 'light' : 'dark'];
      if (state.lastMove && (state.lastMove.from === sq || state.lastMove.to === sq)) classes.push('last');
      if (state.selected && state.selected.square === sq) classes.push('selected');
      if (sq === target) classes.push('target');
      if (showCursor && state.cursor.f === f && state.cursor.r === r) classes.push('cursor');
      if (checkSq === sq) classes.push('check');

      let inner = '';
      if (targets.has(sq)) {
        inner += captureTargets.has(sq) ? '<span class="dot capture"></span>' : '<span class="dot"></span>';
      }
      const label = cell
        ? `${cell.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[cell.type]}, ${sq}`
        : `${sq}, empty`;
      html.push(
        `<div id="square-${sq}" role="gridcell" aria-label="${label}${targets.has(sq) ? ', legal move' : ''}${checkSq === sq ? ', in check' : ''}" aria-selected="${state.selected?.square === sq}" class="${classes.join(' ')}" data-sq="${sq}" data-f="${f}" data-r="${r}">${inner}</div>`,
      );
    }
  }
  document.getElementById('board-squares').innerHTML = html.join('');
  boardEl.setAttribute('aria-activedescendant', 'square-' + squareName(state.cursor.f, state.cursor.r));
  paintBoard(document.getElementById('board-art'), state.game, isFlipped(), {
    ...prefs,
    markers: prefs.markers && drill?.kind !== 'coordinates',
  });

  if (mode === 'play') renderCaptured();
  else $('captured-white').textContent = $('captured-black').textContent = '';
}

// ==================== CAPTURED PIECES ====================
// Reconstructs from the move history each render so undo / load / new-game
// all stay in sync without separate bookkeeping. Cheap: history is short.
const PIECE_VALUE = { q: 5, r: 4, b: 3, n: 2, p: 1 };
const PIECE_NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };

function renderCaptured() {
  if (!state.game) return;
  const lostByWhite = []; // white pieces that have been captured
  const lostByBlack = []; // black pieces that have been captured
  const hist = match.history();
  for (const m of hist) {
    if (!m.captured) continue;
    // The captured piece is the color OPPOSITE the moving side.
    (m.color === 'w' ? lostByBlack : lostByWhite).push(m.captured);
  }
  // Show most-valuable losses at the top of each column.
  const byValueDesc = (a, b) => PIECE_VALUE[b] - PIECE_VALUE[a];
  lostByWhite.sort(byValueDesc);
  lostByBlack.sort(byValueDesc);

  const whiteEl = document.getElementById('captured-white');
  const blackEl = document.getElementById('captured-black');
  // Tile color is the OPPOSITE of the piece color, mirroring how pieces sit
  // on contrasting squares on the board. White on dark tile, black on light.
  if (whiteEl)
    whiteEl.innerHTML = lostByWhite
      .map((t) => `<span class="captured-piece tile-dark">${pieceSvg(t, 'w', prefs.set)}</span>`)
      .join('');
  if (blackEl)
    blackEl.innerHTML = lostByBlack
      .map((t) => `<span class="captured-piece tile-light">${pieceSvg(t, 'b', prefs.set)}</span>`)
      .join('');
}

function playMoveSound(move) {
  if (state.game.isCheckmate()) return; // win/lose sound covers it
  if (state.game.inCheck()) {
    sfx.play('check');
    return;
  }
  if (move.flags.includes('p')) {
    sfx.play('promotion');
    return;
  } // promotion flag
  if (move.flags.includes('k') || move.flags.includes('q')) {
    sfx.play('castle');
    return;
  } // king/queen-side castle
  if (move.captured || move.flags.includes('e')) {
    sfx.play('capture');
    return;
  } // capture or e.p.
  sfx.play('move');
}

// The active match and last completed match are independent of all practice boards.
const SAVE = 'mrbd_chess_v1',
  PREF = 'mrbd_chess_settings',
  TRAIN = 'mrbd_chess_training',
  LAST = 'mrbd_chess_result';
const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const parse = (key) => {
  try {
    return JSON.parse(read(key));
  } catch {
    return null;
  }
};
function store(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    message('Storage full · this change may not be saved');
  }
}
const rawPrefs = parse(PREF);
const prefs = decodeSettings(read(PREF));
prefs.board = Object.hasOwn(boards, rawPrefs?.board) ? rawPrefs.board : 'club';
prefs.set = Object.hasOwn(sets, rawPrefs?.set) ? rawPrefs.set : 'carved';
if (!rawPrefs) prefs.markers = true;
const savePrefs = () => store(PREF, prefs);
const trainer = new Trainer(parse(TRAIN), (value) => store(TRAIN, value));
let match = restore(),
  finished = decode(read(LAST))?.game;
function restore() {
  const decoded = decode(read(SAVE));
  if (decoded) return decoded.game;
  const old = parse(SAVE);
  if (!old || old.schema || !(old.fen || old.pgn)) return null;
  try {
    const chess = new Chess();
    if (old.pgn) chess.loadPgn(old.pgn);
    else chess.load(old.fen);
    const alias =
      { easy: 'beginner', medium: 'intermediate', hard: 'advanced' }[old.difficulty] || old.difficulty;
    const history = chess.history({ verbose: true });
    const game = new Game(
      old.human === 'b' ? 'b' : 'w',
      LEVELS.includes(alias) ? alias : 'intermediate',
      history[0]?.before || chess.fen(),
    );
    game.chess = chess;
    return game;
  } catch {
    return null;
  }
}
let mode = 'play',
  drill = null,
  study = null,
  review = null,
  target = null,
  showCursor = true,
  autoTimer = 0,
  lastTick = null,
  clockTimer = 0,
  epoch = 0,
  hint = null,
  evaluation = '',
  promotion = null,
  noticeTimer = 0;
const RESUME = 'mrbd_chess_resume';
let route = 'menu',
  stack = [],
  pending = {},
  backArmed = false,
  guardUntil = 0,
  engineProblem = '';
const engine = new Engine(),
  maia = new Maia();
let analyst;
function save() {
  if (!match) return;
  const data = match.save(route === 'game' && mode === 'play', null, mode === 'play' ? cursor() : null);
  data.human = match.side;
  data.difficulty = match.level;
  data.fen = match.chess.fen();
  store(SAVE, data);
}
const cursor = () => squareName(state.cursor.f, state.cursor.r);
const safe = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
const label = (level) => SETTINGS[level].label;
const check = (b) => (b ? 'On' : 'Off');
const isPlay = () => route === 'game' && mode === 'play' && !document.hidden && !!match;
function message(text) {
  clearTimeout(noticeTimer);
  $('notice').textContent = text;
  $('notice').hidden = false;
  noticeTimer = setTimeout(() => ($('notice').hidden = true), 2400);
}
function stopAuto() {
  clearTimeout(autoTimer);
  autoTimer = 0;
}
function halt() {
  stopAuto();
  epoch++;
  if (engine.searching) engine.cancel();
  if (maia.searching) maia.cancel();
  if (analyst?.searching) analyst.cancel();
  if (hint === 'Thinking…') hint = null;
  clearInterval(clockTimer);
  lastTick = null;
  state.thinking = false;
}
function readyArt() {
  prepare(prefs.set).then(() => {
    repaintArt();
    if (state.game) renderBoard();
  });
}
function armBack() {
  if (route === 'menu' || backArmed) return;
  try {
    history.pushState({ chess: true }, '', location.href);
    backArmed = true;
  } catch {}
}
function focus(el) {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function choice(id, title, sub = '', end = '', extra = '') {
  return `<button class="choice focusable" data-action="${id}" ${extra}><span><strong>${safe(title)}</strong>${sub ? `<small>${safe(sub)}</small>` : ''}</span>${end ? `<span class="detail">${end}</span>` : ''}</button>`;
}
const arrow = '<i aria-hidden="true">›</i>';
const piece = (type, side) => pieceSvg(type, side, prefs.set);
function panel(title, content, note = '', kind = '') {
  const container =
    route === 'menu' ? $('menu') : route === 'over' ? $('over') : modal() ? $('pause') : $('options');
  container.classList.remove('hidden');
  container.dataset.page = route;
  container.innerHTML = `<section class="panel ${kind}">${
    route === 'menu'
      ? ''
      : `<header>
    <button class="return focusable" data-action="back" aria-label="Back">←</button>
    <div><h2>${safe(title)}</h2>${note ? `<p>${safe(note)}</p>` : ''}</div></header>`
  }
    <div class="choices">${content}</div></section>`;
  return container;
}
function homeView() {
  const hero = `<div class="crest"><div class="crest-art">${piece('n', 'b')}${piece('k', 'w')}${piece('p', 'w')}</div>
    <div class="topline">TABLETOP &nbsp; / &nbsp; 01</div><h1>Chess<span>.</span></h1><p>${match ? `Playing ${match.side === 'w' ? 'White' : 'Black'} · ${label(match.level)}` : 'Stockfish 18 &nbsp; / &nbsp; Maia-3'}</p></div>`;
  return panel(
    '',
    hero +
      `<div class="home-buttons">` +
      (match
        ? choice(
            'continue',
            'Continue game',
            match.clock
              ? `Blitz · ${formatClock(match.clock[match.side])} left`
              : `${Math.ceil(match.history().length / 2)} moves`,
            arrow,
            'id="continue-btn"',
          )
        : '') +
      choice('play', 'New game', 'Play the computer', arrow) +
      choice(
        'puzzles',
        'Puzzles',
        `${trainer.progress.puzzles} rating · ${trainer.progress.streak} streak`,
        arrow,
      ) +
      choice('blitz', 'Bullet Blitz', '1, 3 or 5 minutes', arrow) +
      choice('academy', 'Academy', 'Drills & PGN study', arrow) +
      choice('display', 'Display options', 'Boards & pieces', arrow) +
      (finished ? choice('results', 'Last game', 'Review & export', arrow) : '') +
      (!match && !finished
        ? choice(
            'set-daily',
            'Daily puzzle',
            trainer.progress.daily.attempted === dateKey()
              ? 'Replay today’s challenge'
              : 'One new position every day',
            arrow,
          )
        : '') +
      choice('how', 'Controls & help', 'Pinch, swipe or tap', arrow) +
      `</div>`,
    '',
    'home',
  );
}
function difficultyView() {
  const maiaMode = pending.family === 'maia';
  const levels = maiaMode ? MAIA_LEVELS : STOCKFISH_LEVELS;
  const row = (family, title) =>
    choice('family-' + family, title, '', '', `aria-pressed="${family === pending.family}"`);
  return panel(
    'Choose your challenge',
    `<div class="tabs">${row('stockfish', 'Stockfish 18')}${row('maia', 'Maia-3')}</div>` +
      `<div class="level-list">${levels
        .map((key, i) =>
          choice(
            'diff-' + key,
            label(key),
            maiaMode ? '' : SETTINGS[key].detail,
            key === prefs.level ? '✓' : maiaMode ? '' : String(i + 1).padStart(2, '0'),
          ),
        )
        .join('')}</div>`,
    maiaMode ? 'Human-like play · choose a rating' : 'Choose an engine and a level',
    'levels',
  );
}
function puzzleMenu() {
  const p = trainer.progress;
  const saved = trainer.saved.puzzles;
  const resume = trainer.canResume('puzzles')
    ? choice(
        'resume-puzzle',
        'Resume ' + (saved.kind === 'daily' ? 'daily puzzle' : setLabel(saved.kind)),
        `#${saved.id}`,
        arrow,
      )
    : '';
  return panel(
    'Puzzles',
    resume +
      choice('set-mix', 'Puzzle Mix', 'All 2,817 positions', arrow) +
      choice('set-survival', 'Survival', 'Three lives · best run ' + p.survival, arrow) +
      choice(
        'set-daily',
        'Daily Puzzle',
        `${p.daily.attempted === dateKey() ? 'Replay · ' : ''}${dailyStreak(p)} day streak`,
        arrow,
      ) +
      choice('themes', 'Puzzle themes', '27 ways to practise', arrow) +
      choice('offset', 'Difficulty', '', DIFFICULTY_LABELS[prefs.puzzleDifficulty]) +
      choice('toggle-auto', 'Auto Next', 'After a solve', check(prefs.autoNext)) +
      (match ? choice('continue', 'Back to your game', '', arrow) : '') +
      choice('to-menu', 'Main menu'),
    `Rating ${p.puzzles}  ·  Streak ${p.streak}  ·  Best ${p.best}`,
  );
}
function academyView() {
  const p = trainer.progress;
  return panel(
    'Academy',
    (trainer.canResume('academy') ? choice('resume-drill', 'Resume drill', '', arrow) : '') +
      choice('set-coordinates', 'Coordinates', 'Find the named square', arrow) +
      choice('set-tactics', 'Tactics', 'One or two moves', `Level ${p.rating.tactics}`) +
      choice('set-mate', 'Checkmate', 'Find a forced mate', `Level ${p.rating.mate}`) +
      choice('set-knight', 'Knight Path', 'Reach the target in the fewest jumps', arrow) +
      choice('studies', 'PGN Study', 'Replay four classic games', arrow) +
      (match ? choice('continue', 'Back to your game', '', arrow) : '') +
      choice('to-menu', 'Main menu'),
    `Streak ${p.streak}  ·  Best ${p.best}`,
  );
}

// One suggested pairing for each board. The board and set remain independent.
const pairings = {
  club: 'carved',
  walnut: 'regency',
  glacier: 'citadel',
  moss: 'tournament',
  plum: 'woodcut',
  graphite: 'classic',
  rosewood: 'deco',
  bamboo: 'shogi',
  espresso: 'medal',
  birch: 'copper',
  carrara: 'tournament',
  jade: 'copper',
  onyx: 'origami',
  delft: 'letters',
  terracotta: 'classic',
  bazaar: 'glass',
  midnight: 'arcade',
  aurora: 'deco',
  circuit: 'neon',
  blueprint: 'citadel',
  sunset: 'origami',
  reef: 'carved',
  sakura: 'pebble',
  honey: 'woodcut',
};
const boardIds = Object.keys(boards),
  setIds = Object.keys(sets);
const combinations = boardIds.length * setIds.length;
const galleries = ['boards', 'sets', 'pairings'];
let sample = null,
  shuffled;
function shuffle() {
  const pick = (ids, avoid) => {
    const options = ids.filter((id) => !avoid.includes(id));
    return options[Math.floor(Math.random() * options.length)];
  };
  shuffled = {
    board: pick(boardIds, [prefs.board, shuffled?.board]),
    set: pick(setIds, [prefs.set, shuffled?.set]),
  };
}
function styleFor(action) {
  if (action === 'use-shuffle') return shuffled;
  if (action.startsWith('board-')) return { board: action.slice(6), set: prefs.set };
  if (action.startsWith('pieces-')) return { board: prefs.board, set: action.slice(7) };
  if (action.startsWith('pair-')) {
    const board = action.slice(5);
    return { board, set: pairings[board] };
  }
  return null;
}
function preview({ board, set }, position) {
  const strip = $('style-sample');
  if (!strip || !boards[board] || !sets[set]) return;
  sample = { board, set };
  strip.innerHTML =
    previewStrip(board, set) +
    `<div class="sample-label"><strong>${boards[board][0]} · ${sets[set]}</strong><span>${position}</span></div>`;
}
function galleryView() {
  const styles = route === 'pairings',
    pieces = route === 'sets',
    random = route === 'shuffle';
  const heading = styles
    ? 'Matched styles'
    : pieces
      ? 'Choose pieces'
      : random
        ? 'Shuffle'
        : 'Choose a board';
  const ids = pieces ? setIds : boardIds;
  const prefix = styles ? 'pair-' : pieces ? 'pieces-' : 'board-';
  const body = random
    ? choice('use-shuffle', 'Use this combination', '', arrow) +
      choice('again', 'Shuffle again', '', '↻') +
      choice('back', 'Keep current style')
    : ids
        .map((id, i) => {
          const action = prefix + id;
          const { board, set } = styleFor(action);
          const active = board === prefs.board && set === prefs.set;
          const icon = pieces
            ? ['n', 'b', 'q', 'k'].map((t, i) => pieceSvg(t, i % 2 ? 'b' : 'w', set)).join('')
            : swatch(board);
          return choice(
            action,
            pieces ? sets[id] : boards[id][0],
            styles ? sets[set] : '',
            (active ? '<span class="chosen">✓</span>' : '') + icon,
            `data-count="${i + 1} / ${ids.length}" aria-pressed="${active}"`,
          );
        })
        .join('');
  const root = panel(
    heading,
    body,
    random ? 'Preview before saving' : '↑↓ Preview · ↔ Skip 5 · Select to save',
    'gallery',
  );
  const choices = root.querySelector('.choices');
  choices.insertAdjacentHTML('beforebegin', '<div id="style-sample" aria-live="polite"></div>');
  if (random) preview(shuffled, '');
  else {
    const previewButton = (b) => {
      const action = b.dataset.action;
      if (!action?.startsWith(prefix)) return;
      preview(styleFor(action), b.dataset.count);
    };
    choices.addEventListener('focusin', (e) => previewButton(e.target));
    choices.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const b = e.target.closest('button');
      if (b && b !== document.activeElement) b.focus({ preventScroll: true });
    });
  }
  return root;
}
function swatch(b) {
  const [, a, , d] = boards[b];
  return `<span class="swatch" style="--a:${a};--d:${d}"></span>`;
}
function displayView() {
  return panel(
    'Display options',
    choice('boards', 'Board', boards[prefs.board][0], swatch(prefs.board)) +
      choice('sets', 'Pieces', sets[prefs.set], piece('n', 'w') + piece('q', 'b')) +
      `<div class="tabs style-tools">${choice('pairings', 'Matched styles', '', '')}${choice('shuffle', 'Shuffle', '', '↻')}</div>` +
      choice('markers', 'Coordinates', '', check(prefs.markers)) +
      choice('position', 'Your pieces', '', prefs.position === 'bottom' ? 'Bottom' : 'Top') +
      choice('evaluation', 'Evaluation', 'Full-strength Stockfish', check(prefs.evaluation)) +
      choice('toggle-sound', 'Sound', '', check(!sfx.isMuted())) +
      choice('back', 'Done'),
    `${boardIds.length} boards · ${setIds.length} piece sets · ${combinations} combinations`,
    'appearance',
  );
}
function pauseView() {
  const resume = choice('resume', 'Resume', '', arrow);
  const play = mode === 'play';
  return panel(
    play ? 'Game paused' : 'Practice paused',
    resume +
      (play
        ? choice(
            'hint',
            'Hint',
            '',
            match.clock ? 'Timed' : 'Stockfish',
            match.clock || !match.yourTurn ? 'disabled' : '',
          ) +
          choice(
            'undo',
            'Take back',
            '',
            match.clock ? 'Timed' : 'Undo turn',
            match.clock || !match.history().some((m) => m.color === match.side) ? 'disabled' : '',
          ) +
          choice('switch-side', 'Play as', '', match.side === 'w' ? 'White' : 'Black') +
          choice('mode', 'Mode', '', match.clock ? 'Bullet Blitz' : 'Play vs AI')
        : '') +
      (!play && drill && !drill.status ? choice('answer', 'Show answer', 'Counts as a miss') : '') +
      choice('puzzles', 'Puzzles', '', arrow) +
      choice('academy', 'Academy', '', arrow) +
      (play
        ? choice('log', 'View log', '', arrow) +
          choice('difficulty', 'Difficulty', '', label(match.level)) +
          choice('copy', 'Copy game (PGN)')
        : '') +
      choice('display', 'Display options', '', arrow) +
      (play
        ? choice('reset', 'Reset game') + choice('new-game', 'New game') + choice('resign', 'Resign')
        : match
          ? choice('continue', 'Back to your game')
          : '') +
      choice('to-menu', 'Exit to main menu'),
    play ? 'Your position is saved' : 'Your game is saved',
    'paused',
  );
}

function modal() {
  return ['pause', 'resign', 'promotion', 'replace', 'failure'].includes(route);
}
let logPage = 0,
  exported = '',
  confirmNext;
function drawPage() {
  switch (route) {
    case 'menu':
      return homeView();
    case 'pause':
      return pauseView();
    case 'puzzles':
      return puzzleMenu();
    case 'academy':
      return academyView();
    case 'themes':
      return panel(
        'Puzzle themes',
        PUZZLE_THEMES.map((t) => choice('set-' + t.id, t.label, t.about, puzzlePool(t.id).length)).join(''),
        'Choose a tactical idea',
      );
    case 'offset':
      return panel(
        'Puzzle difficulty',
        DIFFICULTIES.map((d, i) =>
          choice(
            'offset-' + d,
            DIFFICULTY_LABELS[d],
            ['600 below', '300 below', 'At your rating', '300 above', '600 above'][i],
            d === prefs.puzzleDifficulty ? '✓' : '',
          ),
        ).join(''),
        'Applies to Puzzle Mix and themes',
      );
    case 'studies':
      return panel(
        'PGN Study',
        FAMOUS_GAMES.map((s, i) => choice('study-' + i, s.name, s.white + ' vs ' + s.black, s.year)).join(''),
        'Step through each move',
      );
    case 'display':
      return displayView();
    case 'boards':
    case 'sets':
    case 'pairings':
    case 'shuffle':
      return galleryView();
    case 'mode':
      return panel(
        'Mode',
        choice('play', 'Play vs AI') +
          choice('blitz', 'Bullet Blitz') +
          choice('academy', 'Academy') +
          choice('puzzles', 'Puzzles'),
      );
    case 'blitz':
      return panel(
        'Bullet Blitz',
        TIME_CONTROLS.map((t, i) =>
          choice(
            'time-' + i,
            t.label,
            `${t.initial / 60000} min · ${t.increment ? '5 sec added per move' : 'no increment'}`,
            arrow,
          ),
        ).join(''),
        'No hints or takebacks · menus pause the clock',
      );
    case 'difficulty':
      return difficultyView();
    case 'side':
      return panel(
        'Take your side',
        choice('side-w', 'White', 'You move first', piece('k', 'w')) +
          choice('side-b', 'Black', 'Computer moves first', piece('k', 'b')) +
          choice('side-r', 'Random', 'Leave it to chance', piece('n', 'w')),
        `${label(pending.level)}  ·  ${TIME_CONTROLS[pending.time]?.label || 'Untimed'}`,
        'sides',
      );
    case 'resign':
      return panel(
        'Resign this game?',
        choice('cancel-resign', 'Keep playing') + choice('confirm-resign', 'Yes, resign'),
        'The game will end.',
        'confirm',
      );
    case 'replace':
      return panel(
        'Start over?',
        choice('back', 'Keep playing') + choice('confirm-new', 'Start a new game'),
        'This will replace your current game.',
        'confirm',
      );
    case 'failure':
      return panel(
        'Engine paused',
        choice('retry', 'Retry engine') +
          choice('difficulty', 'Change opponent') +
          choice('to-menu', 'Main menu'),
        engineProblem,
        'confirm',
      );
    case 'promotion':
      return panel(
        'Promote pawn',
        ['q', 'r', 'b', 'n']
          .map((t) =>
            choice(
              'promote-' + t,
              { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' }[t],
              '',
              piece(t, state.human),
              `data-promote="${t}"`,
            ),
          )
          .join(''),
        'Choose your piece',
        'promotion',
      );
    case 'over': {
      const g = finished,
        mate = g.chess.isCheckmate();
      const title = g.resigned
        ? 'Resigned'
        : g.flagged
          ? 'Time out'
          : mate
            ? 'Checkmate'
            : g.chess.isStalemate()
              ? 'Stalemate'
              : 'Draw';
      const info = mate ? (g.chess.turn() === g.side ? 'You lose' : 'You win!') : g.result();
      return panel(
        'Game complete',
        `<div class="result">${piece('k', g.side)}<div><h1 id="over-result">${title}</h1><p id="over-detail">${safe(info)}</p></div></div>` +
          choice('rematch', 'New game', `Same side · ${label(g.level)}`, arrow) +
          choice(
            'review',
            'Review game',
            'Find turning points',
            arrow,
            g.history().some((m) => m.color === g.side) ? '' : 'disabled',
          ) +
          choice('log', 'View log') +
          choice('copy', 'Copy game (PGN)') +
          choice('to-menu', 'Main menu'),
      );
    }
    case 'reviewing':
      return panel(
        'Game review',
        '<div class="readout"><p id="review-step">Starting Stockfish…</p><progress id="review-meter"></progress></div>' +
          choice('back', 'Cancel review'),
        'Stockfish 18 · Full strength',
      );
    case 'report':
      return panel(
        'Game review',
        `<p class="readout">${safe(review.report)}</p>` +
          choice('back', 'Back to results') +
          choice('review', 'Run again'),
      );
    case 'log':
    case 'pgn': {
      const game = recordGame(),
        h = game.history();
      const lines = [];
      if (route === 'log') {
        for (const m of h) {
          if (m.color === 'w' || !lines.length) lines.push([m.before.split(' ')[5] + '.', '…', '']);
          lines.at(-1)[m.color === 'w' ? 1 : 2] = m.san;
        }
      } else {
        for (const row of exported.split('\n'))
          lines.push(...(row.match(/.{1,35}(?:\s|$)|.{1,35}/g) || [' ']));
      }
      const limit = route === 'log' ? 8 : 9,
        total = Math.max(1, Math.ceil(lines.length / limit));
      logPage = Math.min(logPage, total - 1);
      const text = lines
        .slice(logPage * limit, logPage * limit + limit)
        .map((r) =>
          Array.isArray(r)
            ? `<div class="pair">${r.map((t) => `<span>${safe(t)}</span>`).join('')}</div>`
            : safe(r),
        )
        .join(route === 'log' ? '' : '\n');
      return panel(
        route === 'log' ? 'Move log' : 'Game PGN',
        `<div class="readout ${route}">${text || 'No moves yet'}</div><div class="tabs">` +
          choice('prev', 'Previous', '', '', !logPage ? 'disabled' : '') +
          choice('next', 'Next', '', '', logPage >= total - 1 ? 'disabled' : '') +
          '</div>' +
          choice('copy', 'Copy game (PGN)'),
        `Page ${logPage + 1} of ${total}`,
      );
    }
    case 'how':
      return panel(
        'Controls & help',
        `<div class="readout guide"><p><b>Move</b> Swipe or use arrows. Pinch once on your piece, then on a dot or capture ring. Touch works too.</p><p><b>Back</b> Cancel a selection, then open the menu. You can also move above the top row.</p><p><b>Training</b> Choose Puzzles or Academy. Use Menu for the answer. A miss breaks your streak.</p><p><b>Study & review</b> Pinch to advance. Use left and right to step through moves.</p><p><b>Desktop</b> Enter selects. Esc goes back. F toggles fullscreen.</p></div>` +
          choice('back', 'Got it'),
        offlineStatus,
      );
  }
}

function show(name, focusOn = '') {
  if (route === 'game' && mode === 'play' && match) {
    if (tick()) return;
    save();
  }
  halt();
  $('notice').hidden = true;
  route = name;
  sample = null;
  for (const id of ['menu', 'options', 'over', 'pause', 'game']) {
    $(id).classList.add('hidden');
    if (id !== 'game') $(id).replaceChildren();
  }
  $('game').inert = modal();
  if (route === 'game' || modal()) $('game').classList.remove('hidden');
  if (route === 'game') {
    refresh();
    boardEl.focus({ preventScroll: true });
    if (mode === 'play') startPlay();
  } else {
    const root = drawPage();
    const buttons = [...root.querySelectorAll('button:enabled')];
    focus(
      buttons.find((b) => b.dataset.action === focusOn) ||
        (route === 'difficulty' ? root.querySelector('.level-list button') : null) ||
        buttons.find((b) => !b.classList.contains('return')) ||
        buttons[0],
    );
  }
  store(
    RESUME,
    route === 'game' ? (mode === 'training' ? trainer.slot : mode === 'play' ? 'play' : null) : null,
  );
  guardUntil =
    displayHost && ['difficulty', 'side', 'replace', 'resign', 'promotion'].includes(route)
      ? performance.now() + 650
      : 0;
  armBack();
}
function push(name, focusOn = '') {
  stack.push({ name: route, focus: document.activeElement?.dataset.action });
  show(name, focusOn);
}
function root(name) {
  stack = [];
  show(name);
}
function back() {
  if (route === 'game') {
    if (state.selected) {
      clearSelection();
      refresh();
      boardEl.focus();
      return;
    }
    if (mode === 'review') {
      root('over');
      return;
    }
    if (mode === 'study') {
      root('academy');
      push('studies');
      return;
    }
    if (mode === 'line') {
      restoreDrill();
      return;
    }
    openMenu();
    return;
  }
  if (route === 'promotion') promotion = null;
  if (route === 'menu') {
    backArmed = false;
    history.back();
    return;
  }
  const dest = stack.pop();
  if (!dest) {
    root('menu');
    return;
  }
  show(dest.name, dest.focus);
}
function dropTo(name) {
  const i = stack.findLastIndex((s) => s.name === name);
  stack = i < 0 ? [] : stack.slice(0, i);
  show(name);
}
function openMenu() {
  push('pause');
}
function recordGame() {
  return route === 'over' || stack.some((s) => s.name === 'over') ? finished : match;
}
async function copyGame() {
  exported = gamePgn(recordGame());
  const generation = epoch;
  try {
    await navigator.clipboard.writeText(exported);
    if (epoch === generation) message('PGN copied');
  } catch {
    if (epoch === generation) {
      logPage = 0;
      if (route !== 'pgn') push('pgn');
      else message('Select the text to copy it');
    }
  }
}

function beginOptions(time = -1, change = false) {
  const level = change ? match.level : prefs.level;
  pending = { time, level, change, family: isMaia(level) ? 'maia' : 'stockfish' };
  push('difficulty', change || rawPrefs ? 'diff-' + level : '');
}
function propose(side, level, time) {
  confirmNext = () => {
    prefs.playAs = side === 'w' ? 'white' : side === 'b' ? 'black' : 'random';
    prefs.level = level;
    if (time >= 0) prefs.timeControl = time;
    savePrefs();
    match = new Game(side === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : side, level);
    if (time >= 0) match.clock = newClock(time);
    resumeMatch();
  };
  if (match && !match.over && match.history().length) push('replace');
  else confirmNext();
}
function clearSelection() {
  state.selected = null;
  target = null;
  hint = null;
}
function resumeMatch() {
  halt();
  mode = 'play';
  drill = null;
  showCursor = true;
  clearSelection();
  evaluation = '';
  state.game = match.chess;
  state.human = match.side;
  state.lastMove = match.history().at(-1);
  state.cursor = parseSquare(match.side === 'w' ? 'e2' : 'e7');
  save();
  root('game');
}
function endGame() {
  halt();
  finished = match;
  store(LAST, match.save());
  const draw = match.result().startsWith('Draw');
  sfx.play(draw ? 'draw' : match.result().startsWith('You win') ? 'win' : 'lose');
  match = null;
  store(SAVE, null);
  state.game = null;
  state.lastMove = null;
  clearSelection();
  root('over');
}
function tick() {
  if (lastTick === null || !match?.clock?.started) return false;
  const now = performance.now(),
    c = match.clock,
    k = match.chess.turn();
  const old = formatClock(c[k]);
  c[k] = Math.max(0, c[k] - (now - lastTick));
  lastTick = now;
  if (!c[k]) {
    match.flagged = k;
    endGame();
    return true;
  }
  if (old !== formatClock(c[k])) {
    updateStatus();
    if (Math.ceil(c[k] / 1000) % 5 === 0) save();
  }
  return false;
}
function startPlay() {
  if (!isPlay()) return;
  if (match.over) {
    endGame();
    return;
  }
  if (match.clock?.started) {
    lastTick = performance.now();
    if (!clockTimer) clockTimer = setInterval(tick, 100);
  }
  if (isMaia(match.level) && match.yourTurn) maia.warm();
  if (!match.yourTurn) reply();
  else if (prefs.evaluation) analyse(false);
}
function commitMove(value) {
  if (!isPlay() || tick()) return;
  const g = match,
    side = g.chess.turn();
  const m = g.move(value); // chess.js verifies all engine and player moves.
  if (analyst?.searching) analyst.cancel();
  epoch++;
  state.thinking = false;
  clearSelection();
  evaluation = '';
  if (side === g.side) state.cursor = parseSquare(m.to);
  if (g.clock) {
    if (side === g.side) g.clock.started = true;
    if (g.clock.started) g.clock[side] += g.clock.increment;
  }
  state.lastMove = m;
  save();
  playMoveSound(m);
  if (g.over) {
    endGame();
    return;
  }
  refresh();
  startPlay();
}
async function reply() {
  const id = epoch,
    g = match,
    level = g.level;
  state.thinking = true;
  updateStatus();
  const budget = g.clock ? Math.max(80, g.clock[g.chess.turn()] / 30 + g.clock.increment * 0.6) : Infinity;
  try {
    const value = isMaia(level)
      ? await maia.best(g.chess.fen(), SETTINGS[level].elo)
      : await engine.best(g.initialFen, g.history().map(uci), level, false, budget);
    if (id !== epoch || g !== match || !isPlay()) return;
    if (!g.legal().some((m) => uci(m) === value)) throw Error('Invalid engine reply');
    commitMove(value);
  } catch {
    if (id !== epoch || g !== match) return;
    engine.cancel();
    maia.reset();
    engineProblem = (isMaia(level) ? 'Maia-3' : 'Stockfish') + ' could not play. Your move is saved.';
    push('failure');
  }
}
async function analyse(forHint) {
  const id = epoch,
    g = match;
  if (!isPlay() || !g.yourTurn) return;
  analyst ??= new Engine();
  if (analyst.searching) analyst.cancel();
  if (forHint) {
    clearSelection();
    hint = 'Thinking…';
    refresh();
  }
  try {
    const line = g.history().map(uci);
    if (forHint) {
      const value = await analyst.best(g.initialFen, line, 'expert', true, 2000);
      if (id !== epoch || !isPlay()) return;
      const m = g.legal().find((m) => uci(m) === value);
      if (!m) throw Error('No suggestion');
      hint = `Hint · ${m.from} → ${m.to}${m.promotion ? ' = ' + m.promotion.toUpperCase() : ''}`;
      select(m.from);
      target = m.to;
      state.cursor = parseSquare(m.to);
      refresh();
    } else {
      const result = await analyst.evaluate(g.initialFen, line, 300);
      if (id !== epoch || !isPlay()) return;
      evaluation = 'Eval ' + scoreLabel(centipawns(result) * (g.chess.turn() === g.side ? 1 : -1));
      updateStatus();
    }
  } catch (e) {
    if (id !== epoch || e.name === 'AbortError') return;
    hint = null;
    message('Analysis unavailable · try again');
    updateStatus();
  }
}
async function startReview() {
  if (route === 'report') back();
  push('reviewing');
  const id = epoch;
  analyst ??= new Engine();
  review = { index: 0, items: [], better: false };
  try {
    const items = await reviewGame(finished, analyst, (i, total) => {
      if (epoch !== id) throw Error('Cancelled');
      $('review-step').textContent = `Checking your move ${i} of ${total}`;
      $('review-meter').max = total;
      $('review-meter').value = i;
    });
    if (id !== epoch) return;
    if (!items.length) {
      review.report = 'No move lost ten percentage points of winning chances.';
      show('report');
      return;
    }
    review.items = items;
    mode = 'review';
    drill = null;
    setReview();
    show('game');
  } catch {
    if (id === epoch) {
      review.report = 'Analysis interrupted. Your game is saved.';
      show('report');
    }
  }
}
function setReview() {
  const r = review.items[review.index];
  clearSelection();
  showCursor = false;
  state.human = finished.side;
  state.game = new Chess(review.better ? r.played.before : r.played.after);
  state.lastMove = review.better ? r.best : r.played;
  if (review.better) target = r.best.to;
}
function setStudy(i) {
  study = { title: FAMOUS_GAMES[i].name, index: 0, moves: FAMOUS_GAMES[i].moves };
  mode = 'study';
  drill = null;
  clearSelection();
  showCursor = false;
  state.game = new Chess();
  state.human = 'w';
  state.lastMove = null;
  root('game');
}
function stepBoard(dir) {
  if (mode === 'review') {
    const n = review.index * 2 + Number(review.better) + dir;
    if (n >= review.items.length * 2) {
      root('over');
      return;
    }
    review.index = Math.max(0, Math.floor(n / 2));
    review.better = n > 0 && n % 2 === 1;
    setReview();
  } else if (mode === 'study' || mode === 'line') {
    if (study.index === study.moves.length && dir > 0) {
      back();
      return;
    }
    if (dir > 0) state.lastMove = state.game.move(study.moves[study.index++]);
    else if (study.index) {
      study.index--;
      state.game.undo();
      state.lastMove = state.game.history({ verbose: true }).at(-1);
    }
  }
  refresh();
}
function restoreDrill() {
  drill = trainer.current;
  if (!drill) return root('puzzles');
  halt();
  mode = 'training';
  clearSelection();
  syncDrill();
  state.cursor = parseSquare(drill.kind === 'knight' ? drill.path.at(-1) : drill.side === 'w' ? 'e2' : 'e7');
  root('game');
}
function syncDrill() {
  const d = drill;
  state.game = d.game;
  state.human = d.side;
  state.lastMove = d.last;
  showCursor = !d.status;
  target = d.kind === 'knight' || (d.status && d.kind === 'coordinates') ? d.goal : null;
}
function train(value) {
  if (drill.status) return;
  if (value === 'answer') trainer.finish('answer');
  else trainer.move(value);
  clearSelection();
  syncDrill();
  refresh();
  if (drill.status === 'solved' && prefs.autoNext && !drill.academy) {
    autoTimer = setTimeout(() => {
      if (route === 'game' && mode === 'training') {
        trainer.next(prefs);
        restoreDrill();
      }
    }, 1400);
  }
}
function solutionLine() {
  const p = drill.puzzle;
  const board = new Chess(p.fen);
  state.lastMove = p.setup ? board.move(asMove(p.setup)) : null;
  study = { title: 'Solution', index: 0, moves: drill.line.map((m) => asMove(uci(m))) };
  state.game = board;
  mode = 'line';
  clearSelection();
  showCursor = false;
  show('game');
}
function select(square) {
  const moves = state.game.moves({ square, verbose: true });
  if (moves.length) state.selected = { square, moves };
}
function play(value) {
  if (mode === 'training') train(value);
  else commitMove(value);
}
function activate() {
  if (route !== 'game') return;
  if (mode === 'study' || mode === 'line' || mode === 'review') {
    stepBoard(1);
    return;
  }
  if (drill?.status) {
    trainer.next(prefs);
    restoreDrill();
    return;
  }
  const sq = cursor();
  if (drill?.kind === 'knight' && !knightMoves(drill.path.at(-1)).includes(sq)) {
    refresh();
    statusEl.textContent = 'Choose a marked knight jump';
    return;
  }
  if (drill?.kind === 'coordinates' || drill?.kind === 'knight') {
    train(sq);
    return;
  }
  if (state.thinking || state.game.turn() !== state.human) return;
  if (hint === 'Thinking…') {
    analyst.cancel();
    hint = null;
  }
  if (state.selected?.square === sq) {
    clearSelection();
    refresh();
    return;
  }
  const candidates = state.selected?.moves.filter((m) => m.to === sq) || [];
  if (candidates.length > 1) {
    promotion = candidates;
    push('promotion');
    return;
  }
  if (candidates.length) {
    play(uci(candidates[0]));
    return;
  }
  const p = state.game.get(sq);
  if (p?.color === state.human) {
    clearSelection();
    select(sq);
  }
  refresh();
}
function moveCursor(df, dr) {
  if ((mode === 'study' || mode === 'line' || mode === 'review') && df) {
    stepBoard(df);
    return;
  }
  const menu = document.querySelector('[data-action=open-pause]');
  if (document.activeElement === menu) {
    boardEl.focus();
    return;
  }
  if (!showCursor) {
    if (dr < 0) menu.focus();
    else if (!$('actions').hidden) focus($('actions').querySelector('button:enabled'));
    return;
  }
  const mult = isFlipped() ? -1 : 1;
  const { f, r } = state.cursor;
  if (dr < 0 && (isFlipped() ? 7 - r : r) === 0) {
    menu.focus();
    return;
  }
  const clamp = (n) => Math.max(0, Math.min(7, n));
  $('square-' + cursor())?.classList.remove('cursor');
  state.cursor = { f: clamp(f + mult * df), r: clamp(r + mult * dr) };
  $('square-' + cursor())?.classList.add('cursor');
  boardEl.setAttribute('aria-activedescendant', 'square-' + cursor());
  updateStatus();
}

function actionRow(rows) {
  const el = $('actions');
  el.hidden = !rows.length;
  el.innerHTML = rows
    .map(([id, label]) => `<button class="focusable" data-action="${id}">${label}</button>`)
    .join('');
  $('game').classList.toggle('with-actions', !!rows.length);
}
function refresh() {
  if (!state.game) return;
  const replay = mode === 'review' || mode === 'study' || mode === 'line';
  const done = mode === 'training' && drill.status;
  const menu = document.querySelector('[data-action=open-pause]');
  menu.textContent = replay ? '← Back' : '☰ Menu';
  if (replay)
    actionRow([
      ['step-back', '← Previous'],
      [
        'step-next',
        mode === 'review'
          ? review.better
            ? 'Next →'
            : 'Better move →'
          : study.index === study.moves.length
            ? 'Done'
            : 'Next →',
      ],
    ]);
  else if (done)
    actionRow([
      ...(drill.line ? [['line', 'Replay line']] : []),
      ['next-puzzle', trainer.runOver ? 'New run' : drill.kind === 'daily' ? 'Puzzle Mix →' : 'Next →'],
    ]);
  else actionRow([]);
  renderBoard();
  updateStatus();
}
function updateStatus() {
  const game = state.game;
  if (!game) return;
  const white = game.turn() === 'w';
  let title,
    meta,
    pill,
    left,
    right,
    alert = false;
  if (mode === 'play') {
    const g = match,
      c = g.clock;
    const side = g.side === 'w' ? 'White' : 'Black';
    title = c ? `You ${formatClock(c[g.side])}` : isMaia(g.level) ? 'Maia-3' : 'Stockfish 18';
    meta = c ? `${label(g.level)} · ${TIME_CONTROLS[c.control].label}` : label(g.level);
    pill = c
      ? `AI ${formatClock(c[g.side === 'w' ? 'b' : 'w'])} · ${state.thinking ? 'thinking' : 'your turn'}`
      : state.thinking
        ? 'Thinking…'
        : `Your move · ${side}`;
    left = state.lastMove ? `Last · ${state.lastMove.san}` : `You play ${side}`;
    const moves = g.history();
    const opening = !c && moves.length && moves.length <= 12 ? openingName(moves.map((m) => m.san)) : null;
    if (game.inCheck()) {
      alert = true;
      right = g.yourTurn ? 'Check · protect your king' : 'Computer in check';
    } else
      right =
        hint ||
        (state.selected
          ? `${state.selected.square} selected · choose a marker`
          : [opening ? shortOpening(opening) : '', prefs.evaluation ? evaluation : '']
              .filter(Boolean)
              .join(' · ') || `${cursor()} · ${PIECE_NAMES[game.get(cursor())?.type] || 'empty'}`);
    if (c && !c.started && !state.thinking && !state.selected) right = 'Your first move starts the clock';
  } else if (mode === 'training') {
    const d = drill,
      p = trainer.progress;
    const count =
      d.kind === 'survival'
        ? `Solved ${d.won} · Lives ${3 - d.attempts + d.won}`
        : `Solved ${d.won}/${d.attempts} · Streak ${p.streak}`;
    title = d.title;
    meta = d.puzzle ? `#${d.puzzle.id}  ·  ${d.puzzle.rating}` : count;
    if (d.status) {
      pill = trainer.runOver
        ? 'RUN OVER'
        : d.status === 'solved'
          ? 'SOLVED!'
          : d.status === 'answer'
            ? 'SOLUTION'
            : 'NOT THE BEST MOVE';
      left = d.answer;
      right =
        d.kind === 'survival'
          ? `${count} · Best ${p.survival}`
          : d.kind === 'daily'
            ? `Daily streak ${dailyStreak(p)}`
            : (d.puzzle ? `Rating ${d.academy ? p.rating[d.kind] : p.puzzles} · ` : '') +
              `Streak ${p.streak}`;
      alert = d.status !== 'solved';
    } else {
      pill =
        d.kind === 'coordinates'
          ? `Find ${d.goal.toUpperCase()}`
          : d.kind === 'knight'
            ? `Reach ${d.goal.toUpperCase()}`
            : `${d.side === 'w' ? 'White' : 'Black'} to move`;
      left = d.puzzle
        ? count
        : `${cursor()} · ${d.kind === 'knight' ? d.path.length - 1 + ' jumps' : 'Choose square'}`;
      right = d.puzzle
        ? `Find the best move · ${d.step / 2 + 1} of ${puzzleMoves(d.puzzle)}`
        : d.kind === 'knight'
          ? `Shortest path · ${d.optimal} jumps`
          : 'Pinch to confirm';
    }
  } else if (mode === 'review') {
    const r = review.items[review.index];
    title = 'Review';
    meta = `${review.index + 1} of ${review.items.length}`;
    pill = review.better ? 'Better move' : severity(r.loss);
    left =
      (review.better ? 'Try ' : 'Played ') +
      state.lastMove.san +
      ' · ' +
      state.lastMove.from +
      ' → ' +
      state.lastMove.to;
    right = review.better ? scoreLabel(r.before) : `Winning chance −${Math.round(r.loss * 100)}%`;
  } else {
    title = study.title;
    meta = `Move ${study.index} of ${study.moves.length}`;
    pill = `${white ? 'White' : 'Black'} to move`;
    left = state.lastMove ? `Last · ${state.lastMove.san}` : 'Start';
    right = game.isCheckmate() ? 'Checkmate' : 'Pinch to advance';
  }
  $('mode-title').textContent = title;
  $('game-level').textContent = meta;
  $('turn-text').textContent = pill;
  $('turn-pill').classList.toggle('black', !white);
  $('turn-pill').classList.toggle('thinking', state.thinking);
  $('last-move').textContent = left;
  statusEl.textContent = right;
  statusEl.classList.toggle('alert', alert);
}
function handle(action) {
  if (!action || (performance.now() < guardUntil && action !== 'back')) return;
  stopAuto();
  if (action.startsWith('family-')) {
    pending.family = action.slice(7);
    show('difficulty', 'diff-' + (pending.family === 'maia' ? 'maia600' : 'beginner'));
    return;
  }
  if (action.startsWith('diff-')) {
    pending.level = action.slice(5);
    if (pending.change) {
      match.level = prefs.level = pending.level;
      savePrefs();
      save();
      dropTo('game');
    } else push('side', 'side-' + { white: 'w', black: 'b', random: 'r' }[prefs.playAs]);
    return;
  }
  if (action.startsWith('side-')) return propose(action.at(-1), pending.level, pending.time);
  if (action.startsWith('time-')) return beginOptions(+action.slice(5));
  if (action.startsWith('offset-')) {
    prefs.puzzleDifficulty = action.slice(7);
    savePrefs();
    back();
    return;
  }
  if (galleries.includes(action)) {
    const chosen =
      action === 'sets'
        ? 'pieces-' + prefs.set
        : action === 'boards'
          ? 'board-' + prefs.board
          : 'pair-' + prefs.board;
    push(action, chosen);
    return;
  }
  if (action === 'shuffle' || action === 'again') {
    shuffle();
    if (action === 'shuffle') push('shuffle');
    else show('shuffle', 'again');
    return;
  }
  const style = styleFor(action);
  if (style) {
    Object.assign(prefs, style);
    savePrefs();
    readyArt();
    back();
    return;
  }
  if (action.startsWith('promote-')) {
    const value = uci(promotion.find((m) => m.promotion === action.at(-1)));
    back();
    play(value);
    return;
  }
  if (action.startsWith('set-')) {
    const kind = action.slice(4);
    if (kind === 'mix' || kind === 'survival' || PUZZLE_THEMES.some((t) => t.id === kind)) {
      prefs.puzzleSet = kind;
      savePrefs();
    }
    trainer.start(kind, prefs);
    restoreDrill();
    return;
  }
  if (action.startsWith('study-')) return setStudy(+action.slice(6));
  switch (action) {
    case 'back':
    case 'cancel-resign':
      back();
      break;
    case 'to-menu':
      root('menu');
      break;
    case 'results':
      root('over');
      break;
    case 'play':
    case 'new-game':
      beginOptions();
      break;
    case 'continue':
      if (match) resumeMatch();
      break;
    case 'retry':
    case 'resume':
      dropTo('game');
      break;
    case 'open-pause':
      if (['line', 'study', 'review'].includes(mode)) back();
      else openMenu();
      break;
    case 'resign':
    case 'how':
    case 'mode':
    case 'themes':
    case 'puzzles':
    case 'display':
    case 'academy':
    case 'studies':
    case 'offset':
    case 'blitz':
      push(action);
      break;
    case 'confirm-resign':
      match.resigned = true;
      endGame();
      break;
    case 'difficulty':
      beginOptions(match.clock?.control ?? -1, true);
      break;
    case 'switch-side':
      pending = { time: match.clock?.control ?? -1, level: match.level };
      push('side');
      break;
    case 'confirm-new':
      confirmNext();
      break;
    case 'reset':
      propose(match.side, match.level, match.clock?.control ?? -1);
      break;
    case 'rematch':
      propose(finished.side, finished.level, finished.clock?.control ?? -1);
      break;
    case 'hint':
      if (match.yourTurn && !match.clock) {
        dropTo('game');
        analyse(true);
      }
      break;
    case 'undo':
      if (!match.clock && match.takeback()) {
        state.lastMove = match.history().at(-1);
        evaluation = '';
        clearSelection();
        save();
        dropTo('game');
      }
      break;
    case 'log':
      logPage = 0;
      push('log');
      break;
    case 'prev':
    case 'next':
      logPage += action === 'prev' ? -1 : 1;
      show(route, action);
      break;
    case 'copy':
      copyGame();
      break;
    case 'review':
      startReview();
      break;
    case 'step-back':
    case 'step-next':
      stepBoard(action === 'step-back' ? -1 : 1);
      boardEl.focus();
      break;
    case 'answer':
      dropTo('game');
      train('answer');
      break;
    case 'next-puzzle':
      trainer.next(prefs);
      restoreDrill();
      break;
    case 'line':
      solutionLine();
      break;
    case 'resume-puzzle':
    case 'resume-drill':
      if (trainer.resume(action === 'resume-puzzle' ? 'puzzles' : 'academy')) restoreDrill();
      else message('Start a new puzzle');
      break;
    case 'toggle-sound':
      sfx.setMuted(!sfx.isMuted());
      show(route, action);
      break;
    case 'evaluation':
    case 'position':
    case 'markers':
    case 'toggle-auto':
      if (action === 'position') prefs.position = prefs.position === 'top' ? 'bottom' : 'top';
      else {
        const key = action === 'toggle-auto' ? 'autoNext' : action;
        prefs[key] = !prefs[key];
      }
      savePrefs();
      show(route, action);
      break;
  }
}

// The display may deliver both an Enter event and a focused-element click.
function moveFocus(dir) {
  const container = modal()
    ? $('pause')
    : route === 'menu'
      ? $('menu')
      : route === 'over'
        ? $('over')
        : $('options');
  const list = [...container.querySelectorAll('button:enabled')];
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  // The two-column home and pause grids follow the on-screen direction.
  // Keep Tab in DOM order and skip disabled actions on timed boards.
  const current = list[i];
  if (current?.closest('.home-buttons,.paused .choices') && (dir === 'Down' || dir === 'Up')) {
    const rect = current.getBoundingClientRect(),
      direction = dir === 'Down' ? 1 : -1;
    const next = list
      .filter((el) => el.closest('.home-buttons,.paused .choices'))
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { el, y: direction * (r.y - rect.y), x: Math.abs(r.x - rect.x) };
      })
      .filter((item) => item.y > 1)
      .sort((a, b) => a.y - b.y || a.x - b.x)[0];
    if (next) {
      focus(next.el);
      return;
    }
  }
  const step = dir === 'Left' || dir === 'Up' || dir === 'ShiftTab' ? -1 : 1;
  let n = (i + step + list.length) % list.length;
  if (galleries.includes(route) && i > 0 && (dir === 'Left' || dir === 'Right')) {
    // Page through the longer collection without a swipe per entry.
    n = Math.min(list.length - 1, Math.max(1, i + step * 5));
  }
  if (['Left', 'Right'].includes(dir) && route === 'difficulty') {
    const family = dir === 'Left' ? 'stockfish' : 'maia';
    if (pending.family !== family) handle('family-' + family);
    return;
  }
  if (route === 'difficulty' && dir === 'Up' && i === 3) n = pending.family === 'stockfish' ? 1 : 2;
  if (route === 'difficulty' && dir === 'Down' && [1, 2].includes(i)) n = 3;
  focus(list[n]);
}
let cancelTap = false;
document.addEventListener('pointerdown', (e) => {
  cancelTap = !!autoTimer && boardEl.contains(e.target);
  stopAuto();
  if (e.pointerType && (e.clientX || e.clientY)) guardUntil = 0;
});
document.addEventListener('click', (e) => {
  const cancel = cancelTap || !!autoTimer;
  cancelTap = false;
  stopAuto();
  if (cancel && boardEl.contains(e.target)) return;
  const b = e.target.closest('button');
  if (b && !b.disabled && !b.closest('.hidden,[inert]')) {
    handle(b.dataset.action);
    return;
  }
  if (route !== 'game') return;
  const sq = e.target.closest('.sq');
  if (sq) state.cursor = parseSquare(sq.dataset.sq);
  if (sq || e.target === boardEl) {
    boardEl.focus();
    activate();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return;
  const holding = !!autoTimer;
  stopAuto();
  cancelTap = false;
  const k = e.key;
  if (holding && ['Enter', ' '].includes(k)) {
    e.preventDefault();
    return;
  }
  if (k === 'f' || k === 'F') {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else
      $('app')
        .requestFullscreen?.()
        .catch(() => {});
    return;
  }
  const onBoard = route === 'game';
  if (['Escape', 'Backspace', 'BrowserBack', 'GoBack'].includes(k)) {
    e.preventDefault();
    if (!e.repeat) back();
    return;
  }
  if (k.startsWith('Arrow') || k === 'Tab') {
    guardUntil = 0;
    if (k === 'Tab' && onBoard) return;
    e.preventDefault();
    const dir = k === 'Tab' ? (e.shiftKey ? 'ShiftTab' : 'Tab') : k.slice(5);
    if (!onBoard) moveFocus(dir);
    else if ($('actions').contains(document.activeElement)) {
      if (dir === 'Up') boardEl.focus();
      else
        focus(
          document.activeElement === $('actions').firstElementChild
            ? $('actions').lastElementChild
            : $('actions').firstElementChild,
        );
    } else
      moveCursor(
        Number(dir === 'Right') - Number(dir === 'Left'),
        Number(dir === 'Down') - Number(dir === 'Up'),
      );
  } else if (k === 'Enter' || k === ' ') {
    e.preventDefault();
    if (e.repeat) return;
    const b = document.activeElement;
    if (b.matches('button:enabled')) handle(b.dataset.action);
    else if (onBoard) activate();
  }
});
window.addEventListener('popstate', () => {
  if (!backArmed) return;
  backArmed = false;
  if (route !== 'menu') {
    back();
    armBack();
  }
});
function suspend() {
  tick();
  halt();
  if (match?.clock && mode === 'play' && route === 'game') save();
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend();
  else if (route === 'game' && mode === 'play') {
    refresh();
    startPlay();
  } else if (route === 'reviewing') back();
});
window.addEventListener('pagehide', suspend);
window.addEventListener('pageshow', (e) => {
  if (e.persisted && isPlay()) startPlay();
});
function fit() {
  document.documentElement.style.setProperty('--scale', Math.min(1, innerWidth / 600, innerHeight / 600));
}
window.addEventListener('resize', fit);
fit();
window.render_game_to_text = () =>
  JSON.stringify({
    screen: modal() ? 'game' : route,
    modal: modal() ? route : null,
    mode,
    focus: document.activeElement?.dataset.action || document.activeElement?.id,
    human: state.human,
    difficulty: ['difficulty', 'side'].includes(route) ? pending.level : match?.level || prefs.level,
    fen: state.game?.fen() || null,
    turn: state.game?.turn(),
    thinking: state.thinking,
    cursor: cursor(),
    selected: state.selected?.square || null,
    legalTargets: state.selected?.moves.map((m) => m.to) || [],
    lastMove: state.lastMove
      ? { from: state.lastMove.from, to: state.lastMove.to, san: state.lastMove.san }
      : null,
    status: statusEl.textContent,
    clock: match?.clock,
    display: prefs,
    preview: sample,
    flipped: isFlipped(),
    training: drill && {
      id: drill.puzzle?.id,
      kind: drill.kind,
      status: drill.status,
      step: drill.step,
      goal: drill.goal,
      path: drill.path,
      won: drill.won,
      attempts: drill.attempts,
      auto: !!autoTimer,
      rating: trainer.progress.puzzles,
      streak: trainer.progress.streak,
    },
    study: study?.index,
    review: review && { index: review.index, better: review.better, count: review.items.length },
    coordinates:
      'a1 at bottom left before rotation. Screen right and down increase displayed column and row.',
  });
window.advanceTime = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
let offlineStatus = 'Offline files need service worker support';
if ('serviceWorker' in navigator) {
  offlineStatus = 'Preparing offline play…';
  navigator.serviceWorker
    .register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      offlineStatus = 'Ready for offline play';
    })
    .catch(() => {
      offlineStatus = 'Offline storage unavailable on this browser';
    });
}
sfx.armOnFirstGesture();
readyArt();
const resume = parse(RESUME);
if (resume === 'play' && match) resumeMatch();
else if (['puzzles', 'academy'].includes(resume) && trainer.resume(resume)) restoreDrill();
else root('menu');
