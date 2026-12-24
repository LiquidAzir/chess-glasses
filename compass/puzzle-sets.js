// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// The puzzle themes offered in Puzzles mode, and the Lichess theme tags each one draws from.
// scripts/make-puzzles.ts uses the same list to choose which puzzles to bundle, so every
// theme has puzzles across the whole difficulty range.
export const PUZZLE_THEMES = [
    { id: 'mateIn1', label: 'Mate in 1', about: 'Checkmate in one move', tags: ['mateIn1'] },
    { id: 'mateIn2', label: 'Mate in 2', about: 'Checkmate in two moves', tags: ['mateIn2'] },
    { id: 'mateIn3', label: 'Mate in 3+', about: 'Longer mating attacks', tags: ['mateIn3', 'mateIn4'] },
    { id: 'matePatterns', label: 'Mating Patterns', about: 'Smothered, Arabian, Boden…', tags: ['smotheredMate', 'arabianMate', 'anastasiaMate', 'hookMate', 'bodenMate', 'doubleBishopMate', 'dovetailMate', 'killBoxMate', 'vukovicMate', 'cornerMate', 'triangleMate', 'balestraMate', 'blindSwineMate', 'operaMate', 'pillsburysMate', 'morphysMate', 'swallowstailMate'] },
    { id: 'backRank', label: 'Back Rank Mates', about: 'The king is stuck on its row', tags: ['backRankMate'] },
    { id: 'fork', label: 'Forks', about: 'One piece attacks two', tags: ['fork'] },
    { id: 'pin', label: 'Pins', about: 'A piece cannot move away', tags: ['pin'] },
    { id: 'skewer', label: 'Skewers', about: 'Hit through to what is behind', tags: ['skewer'] },
    { id: 'discovered', label: 'Discovered Attacks', about: 'Move one, unmask another', tags: ['discoveredAttack', 'doubleCheck'] },
    { id: 'sacrifice', label: 'Sacrifices', about: 'Give material to win more', tags: ['sacrifice'] },
    { id: 'deflection', label: 'Deflection & Decoy', about: 'Lure a piece away or in', tags: ['deflection', 'attraction'] },
    { id: 'defender', label: 'Remove the Defender', about: 'Take the piece that guards', tags: ['capturingDefender'] },
    { id: 'hanging', label: 'Hanging Pieces', about: 'Spot the free piece', tags: ['hangingPiece'] },
    { id: 'trapped', label: 'Trapped Pieces', about: 'Win a piece with no escape', tags: ['trappedPiece'] },
    { id: 'intermezzo', label: 'In-Between Moves', about: 'A stronger move first', tags: ['intermezzo'] },
    { id: 'lines', label: 'X-Ray & Clearance', about: 'Open and use the lines', tags: ['xRayAttack', 'clearance', 'interference'] },
    { id: 'kingAttack', label: 'King Attacks', about: 'Go after an exposed king', tags: ['kingsideAttack', 'queensideAttack', 'attackingF2F7', 'exposedKing'] },
    { id: 'promotion', label: 'Pawn Promotion', about: 'Push a pawn through', tags: ['promotion', 'advancedPawn', 'underPromotion'] },
    { id: 'quiet', label: 'Quiet Moves', about: 'No check, no capture', tags: ['quietMove'] },
    { id: 'defense', label: 'Defensive Moves', about: 'Find the only save', tags: ['defensiveMove'] },
    { id: 'zugzwang', label: 'Zugzwang', about: 'Any move makes it worse', tags: ['zugzwang'] },
    { id: 'opening', label: 'Opening Traps', about: 'Tricks in the first moves', tags: ['opening'] },
    { id: 'endgame', label: 'Endgames', about: 'Few pieces left', tags: ['endgame'] },
    { id: 'pawnEndgame', label: 'Pawn Endgames', about: 'Kings and pawns only', tags: ['pawnEndgame'] },
    { id: 'rookEndgame', label: 'Rook Endgames', about: 'Rooks and pawns', tags: ['rookEndgame'] },
    { id: 'oneMove', label: 'One-Move Tactics', about: 'Quick wins of material', tags: ['oneMove'], without: ['mate'] },
    { id: 'long', label: 'Long Puzzles', about: 'Three or four moves deep', tags: ['long', 'veryLong'] },
];
/** The first of these found on a puzzle is the theme shown as its hint. */
export const THEME_ORDER = ['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'deflection', 'attraction', 'trappedPiece', 'hangingPiece',
    'capturingDefender', 'intermezzo', 'clearance', 'interference', 'xRayAttack', 'zugzwang', 'promotion', 'sacrifice', 'quietMove', 'defensiveMove',
    'advancedPawn', 'kingsideAttack', 'queensideAttack', 'exposedKing', 'attackingF2F7', 'endgame', 'middlegame', 'opening'];
const MATE_TAGS = ['mate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'mateIn5'];
/** Every Lichess tag the app reads; the generator drops the rest. */
export const KEPT_TAGS = new Set([...PUZZLE_THEMES.flatMap(t => t.tags), ...THEME_ORDER, ...MATE_TAGS, 'pawnEndgame', 'rookEndgame']);
export const themeById = (id) => PUZZLE_THEMES.find(t => t.id === id);
export const inTheme = (tags, theme) => tags.some(t => theme.tags.includes(t)) && !tags.some(t => theme.without?.includes(t));
