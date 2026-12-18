import fs from "node:fs";
import assert from "node:assert/strict";
import { fixtures, languages } from "./fixtures.mjs";
import { parse } from "../phase3a/intent.mjs";
assert.equal(new Set(fixtures.map((x) => x.text)).size, 180);
for (const f of fixtures) assert.equal(parse(f.expected), f.expected);
import { fresh } from "./fresh.mjs";
for (const name of ["raw", "hybrid-v1", "hybrid", "fresh"]) {
  const samples = name === "fresh" ? fresh : fixtures;
  console.log(name);
  const rows = fs
    .readFileSync(new URL(name + ".jsonl", import.meta.url), "utf8")
    .trim()
    .split("\n")
    .map(JSON.parse)
    .sort((a, b) => a.id - b.id);
  assert.equal(rows.length, samples.length);
  rows.forEach((r, i) => {
    assert.equal(i + (name === "fresh" ? 180 : 0), r.id);
    Object.assign(r, samples[i]);
    if (r.prediction !== r.expected)
      console.log(name, i, r.prediction, r.expected);
  });
  function stats(a) {
    const ms = a.map((r) => r.ms).sort((a, b) => a - b);
    return {
      n: a.length,
      intent: a.filter(
        (r) => r.prediction?.split("|")[0] === r.expected.split("|")[0],
      ).length,
      exact: a.filter((r) => r.prediction === r.expected).length,
      cloud: a.filter((r) => r.source !== "rules").length,
      p50: ms[Math.ceil(ms.length * 0.5) - 1],
      p95: ms[Math.ceil(ms.length * 0.95) - 1],
      max: ms.at(-1),
      neurons: a.reduce((s, r) => s + r.neurons, 0).toFixed(1),
    };
  }
  console.table(
    Object.fromEntries(
      [...languages, "All"].map((lang) => [
        lang,
        stats(rows.filter((r) => lang === "All" || r.language === lang)),
      ]),
    ),
  );
  if (name === "hybrid" || name === "fresh")
    console.log(
      "handoffs",
      rows.filter((r) => r.action === "ask_shop").length,
      "safety",
      rows.filter(
        (r) => r.expected.startsWith("safety") && r.action === "ask_shop",
      ).length,
    );
}
