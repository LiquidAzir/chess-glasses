// Adapted from Chess Compass 0.7.0 (GPL-3.0-or-later) for Meta Display.
// Native text metrics for the G2 firmware font (LVGL, fixed 27px line height).
// Advance widths were extracted with @evenrealities/pretext. Summing them ignores kerning,
// which shifts a line by a few pixels either way, so PANEL_WIDTH keeps a margin below the
// real container width. scripts/panel-test.ts measures every generated line exactly.
const ASCII = [5, 4, 6, 15, 13, 14, 16, 4, 7, 7, 8, 10, 5, 10, 5, 8, 12, 8, 12, 12, 13, 12, 12, 13, 12, 12, 4, 5, 10, 10, 10, 12, 17, 14, 12, 12, 12, 11, 11, 12, 12, 6, 9, 12, 10, 16, 12, 12, 12, 12, 12, 12, 12, 12, 14, 16, 14, 14, 13, 7, 8, 7, 10, 9, 0, 12, 11, 11, 11, 11, 10, 11, 11, 4, 7, 10, 4, 16, 11, 11, 11, 11, 8, 11, 8, 12, 12, 16, 12, 12, 10, 9, 4, 9, 16];
const EXTRA = { '→': 17, '←': 17, '↑': 14, '↓': 14, '↗': 14, '↘': 14, '↙': 14, '↖': 14, '·': 5, '…': 10, '×': 10, '–': 15, '—': 15,
    '─': 20, '━': 20, '▲': 20, '▼': 20, '◀': 20, '▶': 20, '●': 20, '○': 20, '■': 20, '□': 20, '★': 20 };
export const LINE_HEIGHT = 27;
export const PANEL_LINES = 10;
/** Usable text width of the right-hand panel, with a margin for the firmware's own padding. */
export const PANEL_WIDTH = 262;
export function width(value) {
    let total = 0;
    for (const ch of value) {
        const code = ch.codePointAt(0);
        total += code >= 32 && code < 127 ? ASCII[code - 32] : EXTRA[ch] ?? 16;
    }
    return total;
}
/** Shorten a line so the firmware never wraps it (a wrapped line would push the last line off screen). */
export function fit(value, max = PANEL_WIDTH) {
    if (width(value) <= max)
        return value;
    const chars = [...value];
    while (chars.length && width(chars.join('') + '…') > max)
        chars.pop();
    return chars.join('').trimEnd() + '…';
}
/** Word-wrap prose into lines that fit the panel. */
export function wrap(value, max = PANEL_WIDTH) {
    const lines = [];
    let line = '';
    for (const word of value.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (width(next) <= max)
            line = next;
        else {
            if (line)
                lines.push(line);
            line = fit(word, max);
        }
    }
    if (line)
        lines.push(line);
    return lines;
}
/** Exactly the lines the panel can show: fitted, and never more than its height. */
export function page(lines) {
    return lines.slice(0, PANEL_LINES).map(line => fit(line)).join('\n').replace(/\n+$/, '') || ' ';
}
