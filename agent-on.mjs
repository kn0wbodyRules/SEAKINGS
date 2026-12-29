// Brings Ask Seakings back by uncommenting every AGENT OFF block. See AGENT-RESTORE.md.
//   node agent-on.mjs         changes the files here
//   node agent-on.mjs test    changes a copy in .wrangler/agent-on, builds it and runs the chat's own tests there
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const places = ["public/index.html", "public/app.js", "public/live.js", "build.mjs", "worker/api.js", "wrangler.jsonc"];

export function agentOn(text) {
  return text
    .replaceAll("\r\n", "\n")
    .replace(/^ *<!-- AGENT OFF START .*\n([\s\S]*?)^ *AGENT OFF END -->\n/gm, "$1")
    .replace(/^ *\/\/ AGENT OFF START .*\n([\s\S]*?)^ *\/\/ AGENT OFF END\n/gm, (_, lines) => lines.replace(/^( *)\/\/ ?/gm, "$1"))
    .replace(/^ *\/\/ ONLY WHILE THE AGENT IS OFF START .*\n[\s\S]*?^ *\/\/ ONLY WHILE THE AGENT IS OFF END\n/gm, "");
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const testing = process.argv[2] === "test",
    to = testing ? ".wrangler/agent-on/" : "./";
  if (testing) {
    fs.rmSync(to, { recursive: true, force: true });
    for (const item of ["public", "worker", "drizzle", ".openai", "build.mjs", "wrangler.jsonc", "wrangler.example.json", "package.json", ...fs.readdirSync(".").filter((f) => /\.agent\.mjs$|\.csv$/.test(f))])
      fs.cpSync(item, to + item, { recursive: true });
  }
  for (const file of places) {
    const before = fs.readFileSync(file, "utf8"),
      after = agentOn(before);
    if (after === before.replaceAll("\r\n", "\n")) throw Error("No AGENT OFF block in " + file);
    if (after.includes("AGENT OFF")) throw Error("A block without its other half in " + file);
    fs.writeFileSync(to + file, after);
  }
  if (testing) {
    const run = (...args) => spawnSync(process.execPath, args, { cwd: to, stdio: "inherit" }).status;
    process.exitCode = run("build.mjs", "--cloudflare") || run("--test", "*.agent.mjs");
  } else console.log("Ask Seakings is back in: " + places.join(", "));
}
