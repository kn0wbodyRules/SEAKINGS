import { fixtures } from "./fixtures.mjs";
import fs from "node:fs";
if (process.env.SEAKINGS_FREE_CONFIRMED !== "yes" || fixtures.length !== 180)
  throw Error("Check free balance and fixture count");
const fresh = process.argv.includes("--fresh");
const hybrid = fresh || process.argv.includes("--hybrid");
const log = fresh
  ? "phase3b/fresh.jsonl"
  : hybrid
    ? "phase3b/hybrid.jsonl"
    : "phase3b/raw.jsonl";
const done = new Set(
  fs.existsSync(log)
    ? fs
        .readFileSync(log, "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((x) => JSON.parse(x).id)
    : [],
);
let next = fresh ? 180 : 0,
  spent = done.size * 12,
  stop = false;
async function run() {
  while (!stop && next < (fresh ? 216 : 180) && spent < 2300) {
    const id = next++;
    if (done.has(id)) continue;
    const start = Date.now();
    try {
      const res = await fetch(
        "http://127.0.0.1:8790/" + id + (hybrid ? "?hybrid" : ""),
        {
          method: "POST",
          headers: { "X-Test": "synthetic" },
          signal: AbortSignal.timeout(45000),
        },
      );
      if (!res.ok) {
        console.log(id, res.status, await res.text());
        stop = true;
        break;
      }
      const { prediction, usage, source, action } = await res.json();
      const row = {
        id,
        source,
        action,
        prediction,
        ms: Date.now() - start,
        neurons: source === "rules" ? 0 : (usage?.neurons ?? 12),
      };
      spent += row.neurons;
      fs.appendFileSync(log, JSON.stringify(row) + "\n");
      if (id % 15 === 0) console.log(id, Math.round(spent));
    } catch (e) {
      stop = true;
      console.log(id, e.message);
    }
  }
}
await Promise.all(Array.from({ length: 4 }, run));
