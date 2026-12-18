import { cases, languages } from "./cases.mjs";
import { model } from "./intent.mjs";
import fs from "node:fs";
if (process.env.SEAKINGS_FREE_CONFIRMED !== "yes")
  throw Error("Confirm free allowance before running.");
const rows = [];
const save = () =>
  fs.writeFileSync(
    "phase3a/results.json",
    JSON.stringify({ model, rows }, null, 2) + "\n",
  );
let estimated = 0;
for (let id = 0; id < cases.length * 3; id++) {
  if (estimated > 480) throw Error("Local estimate limit");
  const [expected] = cases[Math.floor(id / 3)];
  const start = Date.now();
  const r = await fetch("http://127.0.0.1:8789/" + id, {
    method: "POST",
    headers: { "X-Test": "synthetic" },
    signal: AbortSignal.timeout(60000),
  });
  const data = await r.json();
  if (!r.ok) throw Error(JSON.stringify(data));
  const { prediction, usage } = data;
  const ms = Date.now() - start;
  const neurons =
    usage?.neurons ??
    (usage?.prompt_tokens ?? 1024) * 0.009091 +
      (usage?.completion_tokens ?? 80) * 0.027273;
  estimated += neurons;
  rows.push({
    id,
    language: languages[id % 3],
    expected,
    prediction,
    ms,
    neurons,
  });
  save();
  console.log(id, prediction, ms, estimated.toFixed(1));
  if (id === 2 && rows.every((x) => !x.prediction))
    throw Error("Output format failed");
}
for (const language of languages) {
  const sample = rows.filter((x) => x.language === language);
  console.log(
    language,
    "intent",
    sample.filter(
      (x) => x.prediction?.split("|")[0] === x.expected.split("|")[0],
    ).length,
    "exact",
    sample.filter((x) => x.prediction === x.expected).length,
  );
}
