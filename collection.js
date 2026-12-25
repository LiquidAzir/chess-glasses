// Original outlines in a 100-unit square. Each entry contains a silhouette and
// interior detail. Rims keep opposing sides distinct on light and dark squares.
const tournament = {
  p: ['M24 88V79Q35 71 39 52A18 18 0 1 1 61 52Q65 71 76 79V88Z', 'M26 78H74M39 55H61'],
  n: [
    'M18 88V78Q23 64 47 51L37 48L23 59L13 50L32 26L40 12L49 21L64 13L63 25Q83 33 80 78L84 88Z',
    'M22 77H79M49 51Q58 43 57 35M36 36L41 34M20 50L24 48M62 26Q73 40 71 62',
  ],
  b: [
    'M14 88Q17 79 36 72L39 61Q10 45 44 21A7 7 0 1 1 56 21Q90 45 61 61L64 72Q83 79 86 88Z',
    'M39 61H61M36 72H64M62 28L47 44M46 53H54',
  ],
  r: [
    'M18 88V77L25 70L30 39L21 32V14H33V24H44V14H56V24H67V14H79V32L70 39L75 70L82 77V88Z',
    'M30 40H70M25 70H75M21 78H79M22 32H78',
  ],
  q: [
    'M19 88L23 78L29 71L13 28L34 45L32 17L45 39L50 10L55 39L68 17L66 45L87 28L71 71L77 78L81 88Z',
    'M29 70Q50 65 71 70M25 78H75M24 57Q50 46 76 57M29 64Q50 56 71 64',
  ],
  k: [
    'M21 88V78L28 71L15 46Q9 28 28 27L44 33V23H34V14H44V6H56V14H66V23H56V33L72 27Q91 28 85 46L72 71L79 78V88Z',
    'M50 32V55M22 58Q50 48 78 58M28 70Q50 63 72 70M21 78H79',
  ],
};
const regency = {
  p: [
    'M21 88Q16 78 34 75Q45 69 41 53Q26 49 39 43A16 16 0 1 1 61 43Q74 49 59 53Q55 69 66 75Q84 78 79 88Z',
    'M35 46H65M40 54H60M31 76H69M24 82H76',
  ],
  n: [
    'M19 89Q17 78 27 74Q19 46 38 29L42 10L53 22L64 13L65 30L84 50L73 60L54 50Q47 60 65 70L73 75Q82 78 81 89Z',
    'M26 75H74M23 82H77M37 67Q30 45 47 31M57 36L62 38M67 49L76 56M54 51L60 46',
  ],
  b: [
    'M17 89Q15 79 27 76Q43 72 42 56Q24 52 34 46Q23 32 46 19A6 6 0 1 1 54 19Q77 32 66 46Q76 52 58 56Q57 72 73 76Q85 79 83 89Z',
    'M33 46H67M42 56H58M42 62H58M28 76H72M23 82H77M61 25L48 39',
  ],
  r: [
    'M16 88Q14 78 24 75L33 48L30 42L22 38L18 14H31L34 25H43V13H57V25H66L69 14H82L78 38L70 42L67 48L76 75Q86 78 84 88Z',
    'M23 34H77M31 43H69M34 50H66M42 74V63A8 8 0 0 1 58 63V74M24 75H76M20 82H80',
  ],
  q: [
    'M14 89Q10 80 27 74Q44 67 37 48Q20 45 28 39L15 17Q12 10 21 13L38 31L49 10Q53 7 56 13L62 31L79 13Q88 10 85 17L72 39Q80 45 63 48Q56 67 73 74Q90 80 86 89Z',
    'M27 39H73M34 47H66M39 55H61M27 74H73M18 82H82M50 24V31',
  ],
  k: [
    'M14 89Q10 79 27 74Q44 64 36 48Q19 46 25 39Q13 19 44 26V20H36V12H44V5H56V12H64V20H56V26Q87 19 75 39Q81 46 64 48Q56 64 73 74Q90 79 86 89Z',
    'M24 39H76M34 48H66M38 55H62M27 74H73M18 82H82M50 26V38',
  ],
};
const citadel = {
  p: [
    'M24 87V76L31 71V51L26 44V30L50 18L74 30V44L69 51V71L76 76V87Z',
    'M26 42H74M32 53H68M50 32V42M27 76H73',
  ],
  n: [
    'M15 88L24 74L43 55V49L27 58L12 47L34 22L38 9L55 20L64 13L81 31L74 46L84 55L74 63L82 76L86 88Z',
    'M23 76H81M34 36L47 32M58 36L60 58L44 74M20 46L26 49M66 22L74 33',
  ],
  b: [
    'M19 88L25 75L35 68L32 52L22 41L50 8L78 41L68 52L65 68L75 75L81 88Z',
    'M23 41L50 50L77 41M64 25L47 42M35 65H65M25 76H75',
  ],
  r: [
    'M14 88V74L20 68L25 42L16 35V12H31V24H42V12H58V24H69V12H84V35L75 42L80 68L86 74V88Z',
    'M17 34H83M25 43H75M22 69H78M39 68V56L50 49L61 56V68M16 78H84',
  ],
  q: [
    'M14 88L20 74L29 67L12 21L34 34L50 7L66 34L88 21L71 67L80 74L86 88Z',
    'M22 49L50 55L78 49M29 65H71M20 76H80M50 28L58 38L50 46L42 38Z',
  ],
  k: [
    'M13 88L18 76L29 69L22 47L14 43V27H35L43 32V22H33V13H43V5H57V13H67V22H57V32L65 27H86V43L78 47L71 69L82 76L87 88Z',
    'M18 42L50 54L82 42M50 36V66M29 69H71M20 77H80',
  ],
};
const folded = {
  p: ['M22 85L42 56L31 44L36 29L50 23L64 29L69 44L58 56L78 85Z', 'M42 56H58M50 24L42 56L55 85'],
  n: [
    'M14 85L29 66L50 43L34 49L16 46L9 36L35 24L46 9L53 20L70 14L82 47L74 63L90 85Z',
    'M33 31L42 31M53 20L50 43L74 63L29 66M50 43L70 15M29 66L53 85',
  ],
  b: [
    'M15 85L36 63L33 53L23 40L50 7L61 20L44 42L66 26L77 40L67 53L64 63L85 85Z',
    'M23 40L36 63H64L77 40M36 63L57 85M33 53H67',
  ],
  r: [
    'M14 85L29 67L29 45L16 30V13H31V25H43V13H57V25H69V13H84V30L71 45V67L86 85Z',
    'M17 30L71 45H29L71 67H29L58 85',
  ],
  q: [
    'M13 85L27 65L10 21L38 38L50 8L62 38L90 21L73 65L87 85Z',
    'M10 21L50 63L90 21M38 38L50 63L62 38M27 65H73L44 85',
  ],
  k: [
    'M12 85L30 65L10 41L27 25L44 33V22H32V13H44V5H56V13H68V22H56V33L73 25L90 41L70 65L88 85Z',
    'M27 25L50 64L73 25M10 41H90M30 65H70L45 85',
  ],
};
const deco = {
  p: [
    'M22 86V76H32V68H40V52L32 44V28L42 18H58L68 28V44L60 52V68H68V76H78V86Z',
    'M27 76H73M40 53H60M41 35H59',
  ],
  n: [
    'M17 87V76H27V67L47 47L32 51L17 45V35L39 22V10L58 18H67L79 30V75H85V87Z',
    'M25 76H80M56 25L68 35V65M56 48V65M34 35L40 32',
  ],
  b: [
    'M17 87V76H27V68H38V53L24 38L50 8L76 38L62 53V68H73V76H83V87Z',
    'M38 53H62M63 24L45 43M50 54V67M26 76H74',
  ],
  r: [
    'M15 87V75H21V66H28V41H20V14H32V26H43V14H57V26H68V14H80V41H72V66H79V75H85V87Z',
    'M26 40H74M39 47V66M50 47V66M61 47V66M20 76H80',
  ],
  q: [
    'M13 87V76H24V68H32L12 25L28 33L27 15L41 30L50 6L59 30L73 15L72 33L88 25L68 68H76V76H87V87Z',
    'M29 34L43 64M71 34L57 64M50 28V61M24 68H76M20 77H80',
  ],
  k: [
    'M14 87V76H22V68H31V53H21V43H15V29H41V22H31V12H43V5H57V12H69V22H59V29H85V43H79V53H69V68H78V76H86V87Z',
    'M24 42H76M31 53H69M50 30V67M22 68H78M20 77H80',
  ],
};
const rounded = {
  p: ['M25 86Q13 83 26 69L35 59A22 22 0 1 1 65 59L74 69Q87 83 75 86Z', 'M36 60Q50 65 64 60'],
  n: [
    'M25 87Q12 81 27 67L45 52Q14 69 12 44Q11 33 30 24Q31 2 49 19Q72 13 81 46L87 75Q88 87 77 87Z',
    'M38 34L42 34M55 43Q56 50 43 54M23 45L24 46M59 25Q70 32 71 51',
  ],
  b: ['M24 86Q9 79 30 66L37 61Q5 40 50 10Q95 40 63 61L70 66Q91 79 76 86Z', 'M64 24L45 45M36 60Q50 69 64 60'],
  r: [
    'M19 86Q9 78 24 68V50Q7 47 13 24Q19 9 32 22V29H40V21Q50 5 60 21V29H68V22Q81 9 87 24Q93 47 76 50V68Q91 78 81 86Z',
    'M24 49Q50 52 76 49M41 84V70A9 9 0 1 1 59 70V84',
  ],
  q: [
    'M20 85Q14 81 23 68L9 34A10 10 0 1 1 23 29L35 41L44 25A10 10 0 1 1 56 25L65 41L77 29A10 10 0 1 1 91 34L77 68Q86 81 80 85Z',
    'M23 67Q50 60 77 67M50 43V52',
  ],
  k: [
    'M21 85Q12 79 25 68L13 50Q1 19 43 34V26H36Q26 20 36 14H43V11Q50 0 57 11V14H64Q74 20 64 26H57V34Q99 19 87 50L75 68Q88 79 79 85Z',
    'M25 67Q50 60 75 67M50 34V52',
  ],
};

// Single-stroke glyphs keep the letter tiles independent of installed fonts.
const letters = {
  p: 'M36 72V28H54A13 13 0 1 1 54 54H36',
  r: 'M35 72V28H54A12 12 0 1 1 54 52H35M50 52L66 72',
  n: 'M34 72V28L66 72V28',
  b: 'M35 28H54A11 11 0 1 1 54 50H35V28M35 50H55A11 11 0 1 1 55 72H35Z',
  q: 'M69 50A19 22 0 1 1 31 50A19 22 0 1 1 69 50M53 58L71 76',
  k: 'M36 28V72M66 28L36 57M50 44L68 72',
};
export const extraSets = {
  tournament: 'Tournament',
  regency: 'Regency',
  citadel: 'Citadel',
  origami: 'Origami',
  deco: 'Art Deco',
  pebble: 'Pebble',
  medal: 'Medallion',
  shogi: 'Shogi',
  letters: 'Letter tiles',
  neon: 'Neon',
  glass: 'Stained glass',
  woodcut: 'Woodcut',
};
// White and black materials, each defined as the edge, lit face and shadow.
const materials = {
  tournament: [tournament, ['#141d26', '#ffffff', '#fffdf1'], ['#fcfaff', '#25303f', '#070b14']],
  regency: [regency, ['#4d2416', '#fff8d4', '#d59034'], ['#ffdd8b', '#553468', '#1a1029']],
  citadel: [citadel, ['#172737', '#f4fafb', '#94b4c5'], ['#faf4cd', '#a03b39', '#4f0719']],
  origami: [folded, ['#332131', '#fff6cb', '#ffaf7f'], ['#fff5d9', '#296b89', '#142146']],
  deco: [deco, ['#302213', '#fffae3', '#e7b44a'], ['#fed575', '#1e4846', '#071615']],
  pebble: [rounded, ['#241534', '#fffdff', '#ffaabe'], ['#f6eeff', '#6657b9', '#200d56']],
  neon: [tournament, ['#0b2632', '#eeffff', '#4ef8fb'], ['#ffd5fc', '#471955', '#170e36']],
  glass: [folded, ['#312539', '#fffcc1', '#ffc234'], ['#e1fffe', '#127e8a', '#002952']],
  woodcut: [citadel, ['#402414', '#ffebc7', '#dea671'], ['#fff2bb', '#804224', '#361510']],
};
const wrap = (body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
function gradient(hi, lo, central = false) {
  const tag = central ? 'radialGradient' : 'linearGradient';
  const direction = central ? 'cx="33%" cy="22%" r="81%"' : 'x2="20%" y2="100%"';
  return `<defs><${tag} id="face" ${direction}><stop stop-color="${hi}"/><stop offset="1" stop-color="${lo}"/></${tag}></defs>`;
}
function counter(type, w, set) {
  const shogi = set === 'shogi',
    letter = set === 'letters';
  const [face, line, trim] = w ? ['#fffae3', '#251918', '#c48533'] : ['#121c33', '#fff5cf', '#76bfde'];
  const edge = w ? '#351e16' : '#fff5d7';
  const frame = shogi
    ? '<path d="M50 6L80 20L91 90H9L20 20Z"/>'
    : letter
      ? '<rect x="10" y="10" width="80" height="80" rx="17"/>'
      : '<circle cx="50" cy="50" r="43"/>';
  const [shape, detail] = tournament[type];
  const mark = letter
    ? `<path d="${letters[type]}" fill="none" stroke="${line}" stroke-width="9"/>`
    : `<g transform="translate(50 ${shogi ? 55 : 50}) scale(${shogi ? 0.72 : 0.68}) translate(-50 -50)">
     <path d="${shape}" fill="${line}"/><path d="${detail}" stroke="${face}" fill="none" stroke-width="4"/></g>`;
  return wrap(`${gradient(face, w ? '#efd7a6' : '#0f2430', true)}
    <g fill="#0d111a" opacity=".46" transform="translate(1 4)">${frame}</g>
    <g fill="url(#face)" stroke="${edge}" stroke-width="4">${frame}</g>
    <g fill="none" stroke="${trim}" stroke-width="3" transform="translate(5 5) scale(.9)">${frame}</g>
    ${shogi ? `<circle cx="50" cy="20" r="3" fill="${w ? '#b03523' : '#75e4ff'}"/>` : ''}${mark}`);
}
export function collectionSvg(type, color, set) {
  const w = color === 'w';
  if (!materials[set]) return counter(type, w, set);
  const [family, white, black] = materials[set],
    [edge, hi, lo] = w ? white : black;
  const [shape, detail] = family[type];
  const neon = set === 'neon',
    origami = set === 'origami',
    glass = set === 'glass';
  const main = neon && !w ? '#ff80ea' : edge;
  const trim = neon ? (w ? '#0c5b75' : '#ff87ef') : edge;
  let surface = '';
  if (origami || glass) {
    surface = `<path d="M0 0L50 55L0 100Z" fill="${glass ? (w ? '#ff9329' : '#44378b') : lo}"/>
    <path d="M100 0L50 55L100 100Z" fill="${glass ? (w ? '#fc7271' : '#007267') : hi}"/>
    <path d="M20 100L50 55L60 100Z" fill="${w ? '#fffbe1' : '#d7fbff'}" opacity=".4"/>`;
    if (glass)
      surface += `<path d="M0 0L100 100M100 0L0 100" stroke="${edge}" stroke-width="2.5" opacity=".8"/>`;
  } else if (set === 'woodcut') {
    surface = Array.from(
      { length: 13 },
      (_, i) =>
        `<path d="M0 ${i * 8}q25 -12 55 -4t50 -2" fill="none" stroke="${edge}" stroke-width="${i % 3 === 0 ? 2.5 : 1}" opacity=".35"/>`,
    ).join('');
  } else if (set === 'regency' || set === 'deco' || set === 'citadel') {
    surface = `<path d="M29 0H46L34 100H17Z" fill="white" opacity=".23"/><path d="M63 0H100V100H70Z" fill="#170f26" opacity=".18"/>`;
  } else if (set === 'pebble') {
    surface =
      '<ellipse cx="36" cy="36" rx="5" ry="9" transform="rotate(30 36 36)" fill="white" opacity=".65"/>';
  }
  return wrap(`${gradient(hi, lo, set === 'pebble')}
   <path d="${shape}" transform="translate(1 4)" fill="#090f1a" stroke="#090f1a" opacity=".42" stroke-width="4"/>
   <path d="${shape}" fill="url(#face)"/>
   ${surface ? `<defs><clipPath id="clip"><path d="${shape}"/></clipPath></defs><g clip-path="url(#clip)">${surface}</g>` : ''}
   ${neon ? `<path d="${shape}" fill="none" stroke="${w ? '#25ffff' : '#591e7f'}" stroke-width="10" opacity=".7"/>` : ''}
   <path d="${shape}" fill="none" stroke="${main}" stroke-width="${neon ? '5' : '4'}"/>
   <path d="${detail}" fill="none" stroke="${trim}" stroke-width="${origami ? 2.8 : 3.6}"/>`);
}
