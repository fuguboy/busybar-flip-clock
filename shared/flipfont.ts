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
