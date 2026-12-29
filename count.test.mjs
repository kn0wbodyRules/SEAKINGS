// What the page counts: once per visit, totals only, in one packet, and never in the customer's way.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
function open({ nav = {}, session = new Map(), local = new Map(), now = 1800000000000, blocked = false } = {}) {
  const clock = { now }, events = {}, sent = [], timers = [];
  class FakeDate extends Date {
    static now() { return clock.now; }
  }
  const storage = (map) => ({
    getItem: (k) => { if (blocked) throw Error("off"); return map.get(k) ?? null; },
    setItem: (k, v) => { if (blocked) throw Error("off"); map.set(k, v); },
    removeItem: (k) => { if (blocked) throw Error("off"); map.delete(k); },
  });
  const listen = (name, run) => (events[name] = run);
  const page = vm.createContext({
    Date: FakeDate, sessionStorage: storage(session), localStorage: storage(local), location: { hash: "#menu" }, searchText: "",
    Blob: class { constructor([text]) { this.text = text; } },
    navigator: { sendBeacon: (url, blob) => (sent.push([url, JSON.parse(blob.text)]), true), ...nav },
    document: { hidden: false, addEventListener: listen }, addEventListener: listen,
    setTimeout: (run) => (timers.push(run), timers.length), clearTimeout: () => (timers.length = 0),
  });
  vm.runInContext(read("count.js"), page);
  events.DOMContentLoaded();
  return { page, clock, sent, session, local, timers, run: (code) => vm.runInContext(code, page), leave() { page.document.hidden = true; events.visibilitychange(); page.document.hidden = false; return sent.at(-1)?.[1]; } };
}

test("ten taps on + are one interested visitor, and the first way in keeps the credit", () => {
  const visit = open();
  visit.run('countDessert("opened", "0-9", "finder"); countDessert("opened", "0-9", "menu"); for (let i = 0; i < 10; i++) countDessert("added", "0-9", "menu"); countSent(["0-9", "0-1", "0-9"])');
  assert.equal(visit.sent.length, 0, "nothing is sent while they browse");
  assert.deepEqual(visit.leave(), { t: ["visit", "visit_opened", "visit_added", "visit_sent"], d: [["opened", "0-9", "finder"], ["added", "0-9", "finder"], ["sent", "0-9", "finder"], ["sent", "0-1", "link"]], p: [["0-1", "0-9"]], s: [] });
  visit.run('countDessert("added", "0-9", "menu"); countSent(["0-9", "0-1"])');
  visit.leave();
  assert.equal(visit.sent.length, 1, "nothing new, nothing sent");
});

test("a reload is the same visit, and half an hour away is a new one", () => {
  const first = open();
  first.run('countDessert("opened", "0-9", "swipe")');
  first.leave();
  const again = open({ session: first.session, now: first.clock.now + 60000 });
  again.run('countDessert("opened", "0-9", "menu"); countDessert("added", "0-9", "menu")');
  assert.deepEqual(again.leave(), { t: ["visit_added"], d: [["added", "0-9", "swipe"]], p: [], s: [] });
  again.clock.now += 31 * 60000;
  again.run('countDessert("opened", "0-9", "menu")');
  assert.deepEqual(again.leave().t, ["visit", "visit_opened"]);
});

test("nobody is counted who asked not to be, and the shop's own phones can switch it off", () => {
  const all = 'countDessert("opened", "0-9", "menu"); countAction("maps"); countSent(["0-9"]); countMiss("jigarthanda")';
  for (const nav of [{ doNotTrack: "1" }, { globalPrivacyControl: true }, { webdriver: true }]) {
    const visit = open({ nav });
    visit.run(all);
    assert.equal(visit.leave(), undefined, JSON.stringify(nav));
    assert.equal(visit.session.size, 0);
  }
  const shop = open();
  shop.run("setCounting(false)");
  shop.run(all);
  assert.equal(shop.leave(), undefined);
  const later = open({ local: shop.local });
  later.run(all);
  assert.equal(later.leave(), undefined, "it stays off on that phone");
  later.run("setCounting(true); " + 'countAction("maps")');
  assert.deepEqual(later.leave().t, ["visit", "maps"]);
});

test("a failed search is counted once they stop typing, not at every letter", () => {
  const visit = open();
  for (const words of ["jig", "jigar", "jigarthanda"]) {
    visit.run(`countMiss("${words}")`);
    if (words !== "jigar") visit.timers.splice(0).forEach((run) => run()); // a pause after "jig", and at the end
  }
  assert.deepEqual(visit.leave().s, ["jigarthanda"]);
});

test("when storage or sending fails, the page carries on", () => {
  const visit = open({ blocked: true, nav: { sendBeacon: () => { throw Error("no"); } } });
  visit.run('countDessert("opened", "0-9", "menu")');
  assert.doesNotThrow(() => visit.leave());
});

test("the page only sends names the server knows", () => {
  const server = fs.readFileSync("worker/shop.js", "utf8"), known = new Set([...server.slice(server.indexOf("const plainEvents"), server.indexOf("const mostInADay")).matchAll(/"(\w+)"/g)].map((m) => m[1]));
  const code = fs.readdirSync("public").filter((f) => /\.js$/.test(f) && !/^(morph|guide|assistant|sales)/.test(f)).map(read).join("\n").replace(/^\s*\/\/.*$/gm, "");
  for (const [, name] of code.matchAll(/countAction\("(\w+)"\)/g)) assert.ok(known.has(name), name);
  for (const [, name] of code.matchAll(/data-via="(\w+)"|return "(home|menu|swipe|search|finder|link)"/g)) if (name) assert.ok(known.has(name), name);
  for (const taste of ["chocolate", "berries", "tropical", "classics"]) assert.ok(known.has("taste_" + taste));
});
