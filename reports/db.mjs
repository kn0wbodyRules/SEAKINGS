// Talks to the database through wrangler. Without --live it is the local copy.
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const wrangler = "node_modules/wrangler/bin/wrangler.js";
function run(live, extra) {
  const config = process.env.SEAKINGS_CONFIG ? ["-c", process.env.SEAKINGS_CONFIG] : [];
  const done = spawnSync(process.execPath, [wrangler, "d1", "execute", "DB", live ? "--remote" : "--local", ...config, "--json", "--yes", ...extra], { encoding: "utf8", maxBuffer: 5e7 });
  const at = done.stdout.indexOf("[");
  if (done.status !== 0 || at < 0) throw Error("The database didn’t answer.\n" + (done.stderr || done.stdout).slice(-600));
  return JSON.parse(done.stdout.slice(at)).map((r) => r.results);
}
export function database(live) {
  return {
    // Reading only: anything else is refused before it leaves this computer.
    async read(queries) {
      for (const q of queries) if (!/^\s*(SELECT|WITH)\b/i.test(q) || q.includes(";")) throw Error("Not a reading query: " + q.slice(0, 80));
      return run(live, ["--command", queries.join(";\n")]);
    },
    async write(sql) {
      fs.mkdirSync(".wrangler", { recursive: true });
      fs.writeFileSync(".wrangler/week.sql", sql);
      run(live, ["--file", ".wrangler/week.sql"]);
    },
  };
}
export const addDays = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const isMonday = (day) => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day && new Date(day + "T00:00:00Z").getUTCDay() === 1;
