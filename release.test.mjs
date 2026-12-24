// Checks on the release itself: what the build runs and what visitors' browsers are told.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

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

test("security headers match the page, and only files with a version in their name are kept long", async () => {
  const rules = [];
  for (const line of fs.readFileSync("public/_headers", "utf8").split(/\r?\n/)) {
    if (/^\//.test(line)) rules.push({ path: line.trim(), headers: {} });
    else if (/^\s+\S/.test(line)) {
      const [, name, value] = line.match(/^\s+([\w-]+):\s*(.+)$/);
      rules.at(-1).headers[name.toLowerCase()] = value;
    }
  }
  const all = rules.find((r) => r.path === "/*").headers;
  const page = fs.readFileSync("public/index.html", "utf8");
  const meta = page.match(/http-equiv="Content-Security-Policy"\s+content="([^"]+)"/)[1];
  assert.equal(all["content-security-policy"], meta + "; frame-ancestors 'self'");
  assert.equal(all["x-content-type-options"], "nosniff");
  assert.ok(all["strict-transport-security"] && all["referrer-policy"] && all["permissions-policy"]);
  assert.equal(all["cache-control"], undefined, "two rules for one file would be joined together");

  const files = fs.readdirSync("public", { recursive: true }).map((f) => "/" + f.replaceAll("\\", "/"));
  const versioned = /-\d+\.\d+\.\d+\.min\.js$/;
  for (const { path: rule, headers } of rules) {
    if (!/immutable|max-age=(\d{6,})/.test(headers["cache-control"] ?? "")) continue;
    const covered = files.filter((f) => path.matchesGlob(f, rule));
    assert.ok(covered.length, rule + " matches nothing");
    for (const f of covered) assert.match(f, versioned, f + " could go stale for a year");
  }
  assert.ok(rules.some((r) => /immutable/.test(r.headers["cache-control"])));
  // Every file the page asks for exists.
  for (const [, file] of page.matchAll(/(?:src|href)="([\w./-]+)(?:\?[^"]*)?"/g)) assert.ok(fs.existsSync("public/" + file), file);
  const { default: worker } = await import("./dist/server/index.js");
  assert.equal((await worker.fetch(new Request("https://example.test/_headers"), {})).status, 404);
});

test("pages opened from a link hold their space and ask for their first photo early", () => {
  const css = fs.readFileSync("public/style.css", "utf8").replace(/\s+/g, " ");
  assert.match(css, /\.inner main:has\(> \.opening\) \{ min-height: 100svh; \}/);
  const run = (hash) => {
    const asked = [];
    vm.runInNewContext(fs.readFileSync("public/route.js", "utf8"), {
      location: { hash },
      document: {
        documentElement: { classList: { add() {} } },
        createElement: () => ({}),
        head: { append: (link) => asked.push(link) },
      },
    });
    for (const { rel, as, href } of asked) {
      assert.deepEqual([rel, as], ["preload", "image"]);
      assert.ok(fs.existsSync("public/" + href), href);
    }
    return asked.map((l) => l.href.split("/").pop()).join();
  };
  assert.equal(run("#menu"), "0-0.webp");
  assert.equal(run("#menu/3/family"), "3-0.webp");
  assert.equal(run("#item/6-3"), "6-3.webp");
  assert.equal(run("#story"), "story.webp");
  for (const hash of ["", "#home", "#help", "#item/<x>", "#menu/99", "#item/../../x"]) assert.equal(run(hash), hash === "#menu/99" ? "0-0.webp" : "", hash);
});
