/**
 * Sanity checks for the flip clock's card font: every glyph well-formed, the
 * hinge row always dark, half-and-half cards composed correctly, and the XPM2
 * output the shape the device parses.
 *
 * Run with: node test/flipfont.test.mjs   (Node 24 strips the types from flipfont.ts)
 */
import { GLYPHS, cardRows, colonRows, cardXpm, flipRows } from "../shared/flipfont.ts";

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

// The card fall, phase by phase (scale 3: 9x15, hinge row 7, halves of 7 rows)
{
  const hinge = 7;
  const oldFull = cardRows(3, 3, 3);
  const newFull = cardRows(8, 8, 3);

  // Phase 0.5: exactly the iconic half-state — new top, old bottom, hinge dark
  const mid = flipRows(3, 8, 0.5, 3);
  ok(mid.length === 15 && mid[0].length === 9, "flip frame is 9x15");
  ok(mid.slice(0, hinge).join("") === newFull.slice(0, hinge).join(""), "phase 0.5 top half is the new digit's top");
  ok(mid.slice(hinge + 1).join("") === oldFull.slice(hinge + 1).join(""), "phase 0.5 bottom half is the old digit's bottom");
  ok(mid[hinge] === ".".repeat(9), "phase 0.5 hinge row is dark");

  // Just started: the old digit still stands — its tilted top card dim, its bottom bright
  const start = flipRows(3, 8, 0.0001, 3);
  ok(start.slice(0, hinge).join("").replace(/o/g, "#") === oldFull.slice(0, hinge).join(""), "phase ~0 top half is the old digit, dimmed");
  ok(!start.slice(0, hinge).join("").includes("#"), "phase ~0 top card is entirely dim");
  ok(start.slice(hinge + 1).join("") === oldFull.slice(hinge + 1).join(""), "phase ~0 bottom half is the old digit, still bright");

  // Almost landed: the new top bright, its landing bottom card dim
  const end = flipRows(3, 8, 0.9999, 3);
  ok(end.slice(0, hinge).join("") === newFull.slice(0, hinge).join(""), "phase ~1 top half is the new digit, bright");
  ok(end.slice(hinge + 1).join("").replace(/o/g, "#") === newFull.slice(hinge + 1).join(""), "phase ~1 bottom half is the new digit, dimmed");
  ok(!end.slice(hinge + 1).join("").includes("#"), "phase ~1 landing card is entirely dim");

  // The sweep is motion: every phase differs from its neighbours, hinge always dark
  const phases = [0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875];
  for (let i = 0; i < phases.length; i++) {
    const f = flipRows(3, 8, phases[i], 3);
    ok(f[hinge] === ".".repeat(9), `phase ${phases[i]} hinge row is dark`);
    ok(f.every((r) => /^[#.o]{9}$/.test(r)), `phase ${phases[i]} uses only # . o`);
    if (i > 0) {
      const prev = flipRows(3, 8, phases[i - 1], 3);
      ok(f.join("") !== prev.join(""), `phase ${phases[i]} differs from phase ${phases[i - 1]}`);
    }
  }

  // Falling toward blank and out of blank never throws, and lands clean
  for (const d of [-1, 0, 9]) {
    for (const p of [0.125, 0.5, 0.875]) {
      ok(flipRows(d, 5, p, 3).length === 15, `flip from ${d} at ${p} renders`);
      ok(flipRows(5, d, p, 3).length === 15, `flip to ${d} at ${p} renders`);
    }
  }
}

if (failures.length === 0) {
  console.log(`flipfont: ${checks} checks passed`);
} else {
  console.error(`flipfont: ${failures.length}/${checks} checks FAILED:\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
