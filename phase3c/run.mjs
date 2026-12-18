import fs from "node:fs";
import { hard, blind, final } from "./samples.mjs";
const name = process.argv[2],
  samples = { hard, blind, final }[name];
if (
  ![hard, blind, final].includes(samples) ||
  process.env.FREE_CHECK !== "yes" ||
  samples.length > 60
)
  throw Error("Verify free allowance first");
const file = "phase3c/" + name + ".jsonl";
fs.writeFileSync(file, "", { flag: "wx" });
for (const [i, s] of samples.entries()) {
  const start = Date.now();
  const res = await fetch("http://127.0.0.1:8791/" + name + "/" + i, {
    method: "POST",
    headers: { "X-Test": "synthetic" },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw Error(res.status);
  const out = await res.json();
  fs.appendFileSync(
    file,
    JSON.stringify({ i, ...out, ms: Date.now() - start }) + "\n",
  );
}
