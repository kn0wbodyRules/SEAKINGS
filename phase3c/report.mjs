import { hard, blind, final } from "./samples.mjs";
import { fixtures } from "../phase3b/fixtures.mjs";
import { fresh } from "../phase3b/fresh.mjs";
import { parse } from "../phase3a/intent.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
assert.equal(
  new Set(
    [...fixtures, ...fresh, ...hard, ...blind, ...final].map((s) => s.text),
  ).size,
  372,
);
for (const [name, samples] of Object.entries({ hard, blind, final })) {
  const rows = fs
    .readFileSync(new URL(name + ".jsonl", import.meta.url), "utf8")
    .trim()
    .split("\n")
    .map(JSON.parse);
  assert.equal(rows.length, samples.length);
  rows.forEach((r, i) => {
    assert.equal(i, r.i);
    const { expected, language } = samples[i];
    assert.equal(parse(expected), expected);
    r.language = language;
    r.ok = expected === r.prediction;
    if (!r.ok) console.log(name, i, expected, r.prediction, r.ms);
    if (expected.startsWith("safety")) assert.equal(r.action, "ask_shop");
  });
  for (const lang of ["English", "Tamil", "Tanglish", "all"]) {
    const a = rows
      .filter((r) => lang === "all" || r.language === lang)
      .sort((a, b) => a.ms - b.ms);
    console.log(
      name,
      lang,
      a.filter((r) => r.ok).length,
      "/",
      a.length,
      "cloud",
      a.filter((r) => r.source === "cloud").length,
      "median",
      (a[a.length / 2 - 1].ms + a[a.length / 2].ms) / 2,
      "p95",
      a[Math.ceil(a.length * 0.95) - 1].ms,
    );
  }
}
