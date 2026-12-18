import { readFileSync } from "node:fs";
import { cases, languages } from "./cases.mjs";
import { parse } from "./intent.mjs";
import assert from "node:assert/strict";
const { model, rows } = JSON.parse(
  readFileSync(new URL("./results.json", import.meta.url)),
);
assert.equal(new Set(rows.map((x) => x.id)).size, cases.length * 3);
assert.equal(rows.length, cases.length * 3);
for (const row of rows) {
  assert.equal(row.expected, cases[Math.floor(row.id / 3)][0]);
  assert.equal(row.language, languages[row.id % 3]);
  assert.equal(parse(row.expected), row.expected);
  if (row.prediction !== row.expected)
    console.log(row.id, row.language, row.expected, row.prediction);
}
function stats(sample) {
  const ms = sample.map((r) => r.ms).sort((a, b) => a - b);
  return {
    n: sample.length,
    intent: sample.filter(
      (r) => r.prediction?.split("|")[0] === r.expected.split("|")[0],
    ).length,
    exact: sample.filter((r) => r.prediction === r.expected).length,
    medianMs: ms[Math.ceil(ms.length / 2) - 1],
    p95Ms: ms[Math.ceil(ms.length * 0.95) - 1],
    neurons: sample.reduce((a, b) => a + b.neurons, 0).toFixed(2),
  };
}
console.log(model);
console.table(
  Object.fromEntries(
    [...languages, "All"].map((lang) => [
      lang,
      stats(rows.filter((x) => lang === "All" || x.language === lang)),
    ]),
  ),
);
