import { pieceSvg as silhouette } from './pieces.js';
import { extraSets, collectionSvg } from './collection.js';
import { finishes, surface } from './finishes.js';
// Original sculpted Staunton artwork. Twelve small sprites are decoded once;
// the board is painted only when the position/orientation changes, never per frame.
const forms = {
  p: '<path d="M35 76Q43 67 43 49H57Q57 67 65 76Z"/><ellipse cx="50" cy="49" rx="14" ry="4"/><circle cx="50" cy="32" r="13"/><path class="shine" d="M43 25Q48 19 55 23"/>',
  r: '<path d="M32 76L36 39H64L68 76Z"/><path d="M28 22H38V31H45V21H55V31H62V22H72V41H28Z"/><path class="shade" d="M58 45L62 73H67L64 45Z"/><path class="line" d="M29 36H71M35 47H65M38 55H46M55 63H65"/>',
  n: '<path d="M28 76Q25 55 33 39Q38 30 47 25L48 12L57 23L64 15L66 30L80 42Q83 45 79 51L69 53L59 48Q51 52 54 61L69 76Z"/><path class="shade" d="M47 27Q27 46 31 74H38Q36 48 52 35Z"/><path class="line" d="M48 34Q36 46 37 67M60 39L70 43M60 49L69 51"/><circle cx="59" cy="34" r="2.7" fill="#101d26"/><circle cx="58" cy="33" r=".8" fill="#fff3d4"/>',
  b: '<path d="M32 76Q41 65 42 54H58Q59 65 68 76Z"/><ellipse cx="50" cy="55" rx="18" ry="4"/><path d="M50 18Q78 42 62 51Q50 57 38 51Q22 42 50 18Z"/><path d="M54 27L45 42" fill="none" stroke="#203844" stroke-width="5"/><circle cx="50" cy="15" r="4"/><path class="shine" d="M39 35Q34 42 39 46"/>',
  q: '<path d="M29 76Q40 66 40 46H60Q60 66 71 76Z"/><ellipse cx="50" cy="46" rx="19" ry="4"/><path d="M33 41L26 20L40 31L43 15L51 31L59 15L63 31L76 20L68 41Z"/><ellipse cx="50" cy="40" rx="19" ry="4"/><circle cx="26" cy="18" r="3.5"/><circle cx="43" cy="13" r="3.5"/><circle cx="59" cy="13" r="3.5"/><circle cx="76" cy="18" r="3.5"/><path class="line" d="M39 58H61M36 68H64"/>',
  k: '<path d="M30 76Q42 65 41 48H59Q58 65 70 76Z"/><ellipse cx="50" cy="48" rx="19" ry="4"/><path d="M34 42L30 30Q40 25 50 31Q60 25 70 30L66 42Z"/><ellipse cx="50" cy="42" rx="17" ry="4"/><path d="M46 8H54V15H61V22H54V31H46V22H39V15H46Z"/><path class="line" d="M40 58H60M36 68H64"/>',
};
const urls = new Map(),
  sprites = new Map();
function svg(type, color) {
  const white = color === 'w',
    edge = white ? '#59452e' : '#b0cee0',
    dark = white ? '#a08453' : '#263e56',
    light = white ? '#fff8db' : '#7195b4',
    mid = white ? '#e7d2a6' : '#3b617f';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="body"><stop stop-color="${dark}"/><stop offset=".26" stop-color="${light}"/><stop offset=".47" stop-color="${mid}"/><stop offset=".8" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient><linearGradient id="rim" x2="0" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs><style>.line{fill:none;stroke:${edge};stroke-width:1.5;opacity:.65}.shine{fill:none;stroke:${light};stroke-width:2.8;stroke-linecap:round}.shade{fill:${dark};stroke:none}</style><ellipse cx="53" cy="90" rx="35" ry="6" fill="#080d12" opacity=".55"/><g fill="url(#body)" stroke="${edge}" stroke-width="1.4" stroke-linejoin="round">${forms[type] || forms.p}<path d="M28 74H72L78 84Q79 90 50 91Q21 90 22 84Z"/><ellipse cx="50" cy="75" rx="23" ry="4" fill="url(#rim)"/><path d="M24 82Q49 89 76 82" fill="none" stroke="${light}" stroke-width="2"/><path d="M23 87Q49 93 77 87" fill="none" stroke="${edge}" stroke-width="1.4"/></g></svg>`;
}
export const boards = {
  club: ['Club', '#d7c69f', '#b9a47d', '#466d6c', '#304e50', '#967347'],
  walnut: ['Walnut', '#f8d79e', '#d4b384', '#a8643e', '#693c2a', '#b06b39'],
  glacier: ['Glacier', '#e3f7fb', '#a9c6d6', '#5a89a6', '#305076', '#97dcee'],
  moss: ['Moss', '#f2efc6', '#c5cc97', '#719269', '#3f654c', '#93ba86'],
  plum: ['Plum', '#ffe1cf', '#d5b6c3', '#855675', '#563955', '#d69ea0'],
  graphite: ['Graphite', '#eee', '#bcbcbc', '#686868', '#363636', '#b3b3b3'],
  ...finishes,
};
export const sets = {
  carved: 'Carved',
  classic: 'Classic',
  copper: 'Copper',
  arcade: 'Arcade',
  ...extraSets,
};
const pixels = {
  p: '00000000 00011000 00111100 00111100 00011000 00111100 00111100 01111110',
  n: '00100100 00111100 01111110 11011110 11101110 00011110 00111110 01111111',
  r: '11011011 11011011 11111111 01111110 00111100 00111100 01111110 11111111',
  b: '00011000 00110000 01100110 01111110 00111100 00011000 00111100 01111110',
  q: '10011001 11011011 11111111 01111110 00111100 00111100 01111110 11111111',
  k: '00011000 00111100 00011000 01111110 11111111 01111110 00111100 01111110',
};
function artwork(type, color, set) {
  if (Object.hasOwn(extraSets, set)) return collectionSvg(type, color, set);
  const w = color === 'w';
  if (set === 'carved') return svg(type, color);
  if (set === 'copper')
    return svg(type, color)
      .replaceAll('#7195b4', '#de8963')
      .replaceAll('#3b617f', '#88381f')
      .replaceAll('#263e56', '#361617')
      .replaceAll('#b0cee0', '#ffc484')
      .replaceAll('#a08453', '#a9a4a3')
      .replaceAll('#e7d2a6', '#f3f6ff');
  const fill = w ? '#fff8df' : '#14202d',
    edge = w ? '#202a34' : '#fff6e2';
  if (set === 'classic')
    return silhouette(type, color).replace(
      '<svg ',
      '<svg fill="' + fill + '" stroke="' + edge + '" stroke-width="2.5" stroke-linejoin="round" ',
    );
  const cells = pixels[type]
    .replaceAll(' ', '')
    .split('')
    .map((bit, i) =>
      bit === '1' ? 'M' + (10 + (i % 8) * 10) + ' ' + (10 + Math.floor(i / 8) * 10) + 'h10v10h-10z' : '',
    )
    .join('');
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="' +
    cells +
    '" fill="' +
    fill +
    '" stroke="' +
    edge +
    '" stroke-width="5"/><path d="' +
    cells +
    '" fill="' +
    fill +
    '" stroke="' +
    fill +
    '" stroke-width=".5"/></svg>'
  );
}
function url(type, color, set) {
  const key = set + type + color;
  if (!urls.has(key))
    urls.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(artwork(type, color, set)));
  return urls.get(key);
}
export function pieceSvg(type, color, set = 'carved') {
  return (
    '<img class="piece" src="' +
    url(type, color, set) +
    '" width="100" height="100" alt="" draggable="false">'
  );
}
const loads = new Map();
export function prepare(set) {
  if (!loads.has(set))
    loads.set(
      set,
      Promise.all(
        ['w', 'b'].flatMap((color) =>
          Object.keys(forms).map(
            (type) =>
              new Promise((resolve) => {
                const image = new Image();
                image.onload = () => {
                  sprites.set(set + type + color, image);
                  resolve();
                };
                image.onerror = resolve;
                image.src = url(type, color, set);
              }),
          ),
        ),
      ),
    );
  return loads.get(set);
}
const base = document.createElement('canvas');
base.width = 500;
base.height = 500;
const c = base.getContext('2d');
let material = '',
  painted = '';
function texture(name) {
  material = name;
  const [, a, b, d, e, rim, pattern] = boards[name];
  const wood = c.createLinearGradient(0, 0, 500, 500);
  wood.addColorStop(0, rim);
  wood.addColorStop(0.09, '#272326');
  wood.addColorStop(0.93, '#322929');
  wood.addColorStop(1, rim);
  c.fillStyle = wood;
  c.fillRect(0, 0, 500, 500);
  c.strokeStyle = rim;
  c.lineWidth = 1;
  c.strokeRect(2.5, 2.5, 495, 495);
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const x = 14 + f * 59,
        y = 14 + r * 59,
        light = (r + f) % 2 === 0,
        g = c.createLinearGradient(x, y, x + 59, y + 59);
      g.addColorStop(0, light ? a : d);
      g.addColorStop(1, light ? b : e);
      c.fillStyle = g;
      c.fillRect(x, y, 59, 59);
      c.fillStyle = light ? '#fff4d017' : '#b2ddd20d';
      if (name === 'walnut' || name === 'club')
        for (let k = 0; k < 8; k++) c.fillRect(x + ((k * 19 + r * 7 + f * 13) % 55), y, 1, 59);
      surface(c, pattern, x, y, r, f, light);
      c.strokeStyle = '#ffffff17';
      c.strokeRect(x + 0.5, y + 0.5, 58, 58);
    }
}
// A preview uses the very same board texture and sprites as the game. Keep
// it separate from the painted position and never touch the player's FEN.
const previews = new Map();
export function previewStrip(board, set) {
  if (!previews.has(board)) {
    if (material !== board) texture(board);
    const strip = document.createElement('canvas');
    strip.width = 472;
    strip.height = 118;
    strip.getContext('2d').drawImage(base, 14, 14, 472, 118, 0, 0, 472, 118);
    previews.set(board, strip.toDataURL());
  }
  const row = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'p'];
  const images = ['b', 'w'].map((side) => row.map((t) => pieceSvg(t, side, set)).join('')).join('');
  return (
    '<div class="sample" style="background-image:url(' +
    previews.get(board) +
    ');border-color:' +
    boards[board][5] +
    '" aria-hidden="true">' +
    images +
    '</div>'
  );
}
export function paintBoard(canvas, game, flipped, { board, set, markers }) {
  const key = [game.fen(), flipped, board, set, markers].join('/');
  if (key === painted && canvas.dataset.painted) return;
  if (material !== board) texture(board);
  painted = key;
  canvas.dataset.painted = 'yes';
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = 500 * scale;
  canvas.height = 500 * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.drawImage(base, 0, 0);
  ctx.font = 'bold 11px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff3cf';
  if (markers)
    for (let i = 0; i < 8; i++) {
      ctx.fillText(String.fromCharCode(65 + (flipped ? 7 - i : i)), 43.5 + i * 59, 493);
      ctx.fillText(String(flipped ? i + 1 : 8 - i), 7, 43.5 + i * 59);
    }
  const cells = game.board();
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const p = cells[r][f];
      if (!p) continue;
      const image = sprites.get(set + p.type + p.color);
      if (image)
        ctx.drawImage(image, 14 + (flipped ? 7 - f : f) * 59, 12 + (flipped ? 7 - r : r) * 59, 59, 59);
    }
}
export function repaintArt() {
  painted = '';
}
