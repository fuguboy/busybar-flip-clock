/**
 * The flip clock's digit cards: a 3x5 pixel font scaled to the display and sent
 * to the device as XPM2 bitmaps. A card is drawn in halves — the top half of
 * one digit over the bottom half of another — because that is exactly what a
 * flip clock shows while a card falls: the new top is already up, the old
 * bottom is still standing.
 */

/**
 * Digits 0..9 as 3x5 grids, row-major, '#' lit and '.' off. The strokes are
 * solid so a scale-3 card stays readable on the 72x16 front; the hinge row
 * (see cardRows) cuts through the middle stroke, which is the split-flap look.
 */
export const GLYPHS: readonly string[] = [
  "###" + "#.#" + "#.#" + "#.#" + "###", // 0
  ".#." + ".#." + ".#." + ".#." + ".#.", // 1
  "###" + "..#" + "###" + "#.." + "###", // 2
  "###" + "..#" + ".##" + "..#" + "###", // 3
  "#.#" + "#.#" + "###" + "..#" + "..#", // 4
  "###" + "#.." + "###" + "..#" + "###", // 5
  "###" + "#.." + "###" + "#.#" + "###", // 6
  "###" + "..#" + "..#" + "..#" + "..#", // 7
  "###" + "#.#" + "###" + "#.#" + "###", // 8
  "###" + "#.#" + "###" + "..#" + "###", // 9
];

/** The dark row a card hinges around: the gap between the top and bottom card. */
export function hingeRow(cardHeight: number): number {
  return (cardHeight - 1) >> 1;
}

/**
 * One card's pixel rows: the top half of `top` over the bottom half of `bottom`
 * (-1 draws a blank half), at `scale` px per font cell. The hinge row itself is
 * always dark. A settled card is cardRows(d, d, s); a mid-flip card is
 * cardRows(new, old, s); the card fallen flat is cardRows(new, -1, s).
 */
export function cardRows(top: number, bottom: number, scale: number): string[] {
  const h = 5 * scale;
  const w = 3 * scale;
  const hinge = hingeRow(h);
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    const glyph = y === hinge ? -1 : y < hinge ? top : bottom;
    let row = "";
    for (let x = 0; x < w; x++) {
      const lit =
        glyph >= 0 &&
        GLYPHS[glyph][Math.floor(y / scale) * 3 + Math.floor(x / scale)] === "#";
      row += lit ? "#" : ".";
    }
    rows.push(row);
  }
  return rows;
}

/**
 * The colon between hour and minute: two square dots mirrored around the hinge
 * row, as tall as the cards themselves.
 */
export function colonRows(width: number, height: number, dot: number): string[] {
  const hinge = hingeRow(height);
  const gap = 2; // dark rows between a dot and the hinge
  const upper = hinge - gap - dot;
  const lower = hinge + gap + 1;
  const rows: string[] = [];
  for (let y = 0; y < height; y++) {
    const lit = (y >= upper && y < upper + dot) || (y >= lower && y < lower + dot);
    rows.push(lit ? "#".repeat(width) : ".".repeat(width));
  }
  return rows;
}

/** The device takes XPM2 as plain text: signature, header, two colour lines, then the rows. */
export function toXpm2(rows: string[], color = "white"): string {
  return [
    "! XPM2",
    `${rows[0].length} ${rows.length} 2 1`,
    ". c none",
    `# c ${color}`,
    ...rows,
  ].join("\n");
}

/** A digit card as one XPM2 bitmap. */
export function cardXpm(top: number, bottom: number, scale: number, color = "white"): string {
  return toXpm2(cardRows(top, bottom, scale), color);
}

/** The colon as one XPM2 bitmap. */
export function colonXpm(width: number, height: number, dot: number, color = "white"): string {
  return toXpm2(colonRows(width, height, dot), color);
}

/** Whether digit `d`'s glyph lights pixel (`row`, `col`) of its 3x5 grid. */
function glyphLit(digit: number, row: number, col: number): boolean {
  return digit >= 0 && GLYPHS[digit][row * 3 + col] === "#";
}

/**
 * Colours of a flip frame: the standing cards lit, the falling card tilted
 * away from the light and drawn at half brightness.
 */
const FLIP_COLOURS = [". c none", "# c white", "o c #808080"];

/**
 * One frame of a card falling from `old` to `new`, at `phase` 0..1. The card
 * is hinged at the middle, so the fall has two halves:
 *
 * - phase < 0.5: the old top card tilts toward the viewer; its projection is a
 *   dim band shrinking toward the hinge, the new top is revealed above it,
 *   and the old bottom still stands below.
 * - phase > 0.5: the card has swung past the hinge and is lying over the
 *   bottom half; a dim band of the new bottom grows away from the hinge while
 *   what is left of the old bottom shows beneath it.
 *
 * Phase 0.5 is the iconic half-state — new top, old bottom — and phase 1 is
 * the card landed flat, which is just the settled card drawn bright.
 */
export function flipRows(oldDigit: number, newDigit: number, phase: number, scale: number): string[] {
  const h = 5 * scale;
  const w = 3 * scale;
  const hinge = hingeRow(h);
  const half = (h - 1) >> 1;
  const p = phase <= 0 ? 0.0001 : phase >= 1 ? 0.9999 : phase;
  const topBand = p < 0.5 ? Math.round(half * (1 - 2 * p)) : 0;
  const bottomBand = p >= 0.5 ? Math.round(half * (2 * p - 1)) : 0;
  const rows: string[] = [];
  for (let y = 0; y < h; y++) {
    let row = "";
    for (let x = 0; x < w; x++) {
      const gx = Math.floor(x / scale);
      let lit = false;
      let dim = false;
      if (y < hinge) {
        const j = y - (half - topBand);
        if (j >= 0) {
          // The falling old top, foreshortened into the band.
          const sy = Math.floor((j * half) / topBand);
          lit = glyphLit(oldDigit, Math.floor(sy / scale), gx);
          dim = true;
        } else {
          // The new top, revealed behind the falling card.
          lit = glyphLit(newDigit, Math.floor(y / scale), gx);
        }
      } else if (y > hinge) {
        const j = y - (hinge + 1);
        if (j < bottomBand) {
          // The card's back — the new bottom — foreshortened into the band.
          const sy = hinge + 1 + Math.floor((j * half) / bottomBand);
          lit = glyphLit(newDigit, Math.floor(sy / scale), gx);
          dim = true;
        } else {
          // The old bottom, still standing.
          lit = glyphLit(oldDigit, Math.floor(y / scale), gx);
        }
      }
      row += lit ? (dim ? "o" : "#") : ".";
    }
    rows.push(row);
  }
  return rows;
}

/** One frame of a card fall, as one XPM2 bitmap (three colours: none, bright, dim). */
export function flipXpm(oldDigit: number, newDigit: number, phase: number, scale: number): string {
  const rows = flipRows(oldDigit, newDigit, phase, scale);
  return ["! XPM2", `${rows[0].length} ${rows.length} 3 1`, ...FLIP_COLOURS, ...rows].join("\n");
}
