/**
 * Dev aid: print one card's fall as ASCII frames, so the sweep can be checked
 * without a device. '#' bright, 'o' the dim falling card, '.' off.
 *
 * Run with: node tools/flipframes.mjs [oldDigit] [newDigit]
 */
import { flipRows, cardRows } from "../shared/flipfont.ts";

const old = process.argv[2] !== undefined ? Number(process.argv[2]) : 9;
const newDigit = process.argv[3] !== undefined ? Number(process.argv[3]) : 0;
const phases = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];

for (const p of phases) {
  const rows = p === 0 ? cardRows(old, old, 3) : p === 1 ? cardRows(newDigit, newDigit, 3) : flipRows(old, newDigit, p, 3);
  console.log(`--- phase ${p}  (${old} -> ${newDigit}) ---`);
  console.log(rows.join("\n"));
}
