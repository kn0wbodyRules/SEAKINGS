// Checks on the release itself: what the build runs and what visitors' browsers are told.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("the release build makes a fresh copy, runs every test file and stops if one fails", () => {
  const { scripts } = JSON.parse(fs.readFileSync("package.json", "utf8"));
  assert.equal(scripts["build:cloudflare"], "npm test");
  const [build, run, ...rest] = scripts.test.split(" && ");
  assert.equal(build, "node build.mjs --cloudflare", "tests must check today's code, not an old dist");
  assert.match(run, /^node --test /);
  assert.deepEqual(rest, []);
  const patterns = run.replace("node --test ", "").split(" ").map((p) => p.replaceAll('"', ""));
  const files = fs.readdirSync(".").filter((f) => /(^|\.)test\.mjs$/.test(f));
  assert.ok(files.length >= 7);
  for (const file of files) assert.ok(patterns.some((p) => path.matchesGlob(file, p)), file + " is not run");
});
