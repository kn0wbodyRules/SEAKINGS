// npm run report -- 2027-01-25           one week, from its Monday, from the local copy
// npm run report -- 2027-01              one month: the weeks whose Monday is in it
// add --live to read the live database. It only ever reads.
import fs from "node:fs";
import path from "node:path";
import { database } from "./db.mjs";
import { periodOf, readFacts } from "./facts.mjs";
import { reportPage } from "./page.mjs";

const [text] = process.argv.slice(2).filter((a) => !a.startsWith("--")), live = process.argv.includes("--live");
try {
  const period = periodOf(text ?? ""), facts = await readFacts(period, database(live).read);
  fs.mkdirSync("owner-numbers", { recursive: true });
  const name = "owner-numbers/" + period.name + (live ? "" : "-local");
  fs.writeFileSync(name + "-report.html", reportPage(facts));
  // The same facts as data, for Claude to read. See reports/README.md.
  fs.writeFileSync(name + "-facts.json", JSON.stringify(facts, null, 1));
  console.log(`${period.kind === "week" ? "Week" : "Month"} ${period.name}, from the ${live ? "LIVE" : "local"} database: ${facts.now.visits} visits on ${facts.now.days} days.`);
  console.log("Report: " + path.resolve(name + "-report.html"));
  if (!facts.enough) console.log("Too early for advice: it needs 7 counted days and 100 visits.");
  facts.proposals.forEach((p, i) => console.log(`Idea ${i + 1} (${p.kind}): ${p.say}. ${p.because}.`));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
