// Checks on the release itself: what the build runs and what visitors' browsers are told.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

test("every script the site loads can be read by a browser", () => {
  for (const f of fs.readdirSync("public").filter((f) => f.endsWith(".js"))) assert.doesNotThrow(() => new vm.Script(fs.readFileSync("public/" + f, "utf8")), undefined, f);
});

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

test("search engines and shared links get the shop's real details", async () => {
  const page = fs.readFileSync("public/index.html", "utf8");
  const site = "https://seakings.seakings.workers.dev/";
  const meta = (name) => page.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]+)"`))?.[1];
  assert.equal(page.match(/<link rel="canonical" href="([^"]+)"/)[1], site);
  assert.equal(meta("og:url"), site);
  for (const name of ["og:title", "og:description", "og:type", "og:locale", "og:image:alt", "twitter:card"]) assert.ok(meta(name), name);
  assert.ok(fs.existsSync("public/" + meta("og:image").replace(site, "")), "the preview photo exists");
  const shop = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const app = fs.readFileSync("public/app.js", "utf8");
  assert.equal(shop["@type"], "IceCreamShop");
  assert.ok(app.includes("tel:" + shop.telephone), "the same phone number as the page");
  assert.ok(app.includes(shop.address.streetAddress), "the same address as the page");
  assert.equal(shop.openingHours ?? shop.openingHoursSpecification, undefined, "hours aren't known, so none are claimed");
  assert.match(fs.readFileSync("public/sitemap.xml", "utf8"), new RegExp("<loc>" + site + "</loc>"));
  const robots = fs.readFileSync("public/robots.txt", "utf8");
  assert.match(robots, /Disallow: \/api\//);
  assert.ok(robots.includes("Sitemap: " + site + "sitemap.xml"));
  const { default: worker } = await import("./dist/server/index.js");
  const type = async (f) => (await worker.fetch(new Request("https://example.test/" + f), {})).headers.get("content-type");
  assert.match(await type("sitemap.xml"), /xml/);
  assert.match(await type("robots.txt"), /text\/plain/);
});

test("the README says how to back up, undo a release and restore, and backups stay out of Git", () => {
  const readme = fs.readFileSync("README.md", "utf8");
  for (const command of ["wrangler d1 export DB --remote --output .wrangler/backup-", "wrangler deployments list", "wrangler rollback", "wrangler d1 time-travel restore DB --timestamp"])
    assert.ok(readme.includes(command), command);
  assert.match(fs.readFileSync(".gitignore", "utf8"), /^\.wrangler\/\r?$/m);
});

test("no package uses the old esbuild with the known warning", () => {
  const { packages } = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
  const versions = Object.entries(packages).filter(([name]) => name.endsWith("node_modules/esbuild")).map(([, p]) => p.version);
  assert.ok(versions.length);
  for (const v of versions) assert.ok(Number(v.split(".")[1]) >= 25, "esbuild " + v);
});
