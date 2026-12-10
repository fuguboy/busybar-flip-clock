/**
 * Sanity checks for the flip clock's card font: every glyph well-formed, the
 * hinge row always dark, half-and-half cards composed correctly, and the XPM2
 * output the shape the device parses.
 *
 * Run with: node test/flipfont.test.mjs   (Node 24 strips the types from flipfont.ts)
 */
import { GLYPHS, cardRows, colonRows, cardXpm } from "../shared/flipfont.ts";

let checks = 0;
const failures = [];
function ok(cond, label) {
  checks++;
  if (!cond) failures.push(label);
}

// Every glyph is a 3x5 grid of # and .
for (let g = 0; g < 10; g++) {
  ok(GLYPHS[g].length === 15, `glyph ${g} has 15 cells`);
  ok(/^[#.]{15}$/.test(GLYPHS[g]), `glyph ${g} uses only # and .`);
  ok(GLYPHS[g].includes("#"), `glyph ${g} lights pixels`);
}
ok(new Set(GLYPHS).size === 10, "all ten digits are distinct");

// Cards at both display scales
for (const scale of [3, 9]) {
  const h = 5 * scale;
  const w = 3 * scale;
  const hinge = (h - 1) >> 1;
  for (let d = 0; d < 10; d++) {
    const rows = cardRows(d, d, scale);
    ok(rows.length === h, `digit ${d} at scale ${scale} has ${h} rows`);
    ok(rows[0].length === w, `digit ${d} at scale ${scale} has ${w} columns`);
    ok(rows[hinge] === ".".repeat(w), `digit ${d} hinge row is dark`);
  }
  ok(cardRows(-1, -1, scale).every((r) => r === ".".repeat(w)), `blank card at scale ${scale} is fully dark`);

  // The mid-flip mix: top half from one digit, bottom half from another
  const mixed = cardRows(1, 2, scale);
  ok(
    mixed.slice(0, hinge).join("") === cardRows(1, 1, scale).slice(0, hinge).join(""),
    `scale ${scale} mix takes its top half from the first digit`,
  );
  ok(
    mixed.slice(hinge + 1).join("") === cardRows(2, 2, scale).slice(hinge + 1).join(""),
    `scale ${scale} mix takes its bottom half from the second digit`,
  );
}

// The colon: two dots straddling the hinge
const colon = colonRows(2, 15, 2);
ok(colon.length === 15 && colon[0].length === 2, "front colon is 2x15");
const litRows = colon.map((r, y) => (r.includes("#") ? y : -1)).filter((y) => y >= 0);
ok(litRows.length === 4, "front colon has two 2px dots");
ok(litRows[0] < 7 && litRows[1] < 7, "top dot sits above the hinge");
ok(litRows[2] > 7 && litRows[3] > 7, "bottom dot sits below the hinge");

// The XPM2 text the device parses
const lines = cardXpm(4, 4, 3).split("\n");
ok(lines[0] === "! XPM2", "xpm2 signature");
ok(lines[1] === "9 15 2 1", "xpm2 header is width height colours chars-per-pixel");
ok(lines[2] === ". c none" && lines[3] === "# c white", "xpm2 colour lines");
ok(lines.length === 4 + 15, "xpm2 has one line per pixel row");

// Every face a 24-hour clock can ever show builds without throwing
for (let hour = 0; hour < 24; hour++) {
  for (const minute of [0, 9, 10, 59]) {
    const digits = [Math.floor(hour / 10), hour % 10, Math.floor(minute / 10), minute % 10];
    for (const d of digits) {
      ok(cardXpm(d, d, 3).split("\n").length === 19, `face ${hour}:${minute} digit ${d} renders`);
    }
  }
}

if (failures.length === 0) {
  console.log(`flipfont: ${checks} checks passed`);
} else {
  console.error(`flipfont: ${failures.length}/${checks} checks FAILED:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
