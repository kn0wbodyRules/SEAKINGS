// "My order": what is kept on the phone, for how long, and what it adds up to.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
const hour = 3600000;
// The real menu, prices and order code in a small fake browser. "phone" is its storage.
function openPage({ mode, phone = new Map(), now = Date.parse("2026-12-26T10:00:00+05:30"), prices = {}, printed = [], blocked = false } = {}) {
  const clock = { now };
  class FakeDate extends Date {
    static now() {
      return clock.now;
    }
  }
  const store = (use) => (...args) => {
    if (blocked) throw Error("storage is off");
    return use(...args);
  };
  const page = vm.createContext({
    Date: FakeDate, AbortSignal, navigator: {}, console, structuredClone,
    localStorage: {
      getItem: store((k) => phone.get(k) ?? null),
      setItem: store((k, v) => phone.set(k, v)),
      removeItem: store((k) => phone.delete(k)),
    },
    document: { hidden: false, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null },
    addEventListener() {}, setInterval() {},
  });
  for (const file of ["shared.js", "menu.js", "live.js", "order.js"]) vm.runInContext(read(file), page);
  Object.assign(page, { testPrices: prices, testPrinted: printed });
  vm.runInContext("pricesChecked = true; printedRows = testPrinted; for (const m of menu) { m.status = 'unknown'; Object.assign(m, testPrices[m.id]); }", page);
  const run = (code) => vm.runInContext(code, page);
  if (mode) run(`setOrderMode("${mode}")`);
  return { context: page, phone, clock, run, set: (id, size, qty) => run(`setQty(${JSON.stringify(id)}, ${JSON.stringify(size)}, ${qty})`), lines: () => JSON.parse(run("JSON.stringify(orderLines().map(({ m, ...line }) => ({ name: m.name, ...line })))")), sum: () => JSON.parse(run("JSON.stringify(orderSum())")) };
}
const cassata = "3-33"; // Cassata · Family Pack
const packRows = [
  { page: "F14", name: "Cassata", variant: "500 ml", inr: 450, productId: null },
  { page: "F14", name: "Cassata", variant: "1 L", inr: 900, productId: null },
];

test("the order stays on the phone through a reload, in the menu's order", () => {
  const first = openPage({ mode: "pickup", printed: [{ productId: "0-9", inr: 190 }, ...packRows] });
  first.set(cassata, "1 L", 1);
  first.set("0-9", "", 2);
  first.set("0-0", "", 1);
  first.set(cassata, "500 ml", 1);
  first.set("0-0", "", 0);
  const again = openPage({ phone: first.phone, printed: [{ productId: "0-9", inr: 190 }, ...packRows] });
  assert.deepEqual(again.lines().map((l) => [l.qty, l.name, l.size, l.price?.inr]), [
    [2, "Mango Falooda", "", 190],
    [1, "Cassata · Family Pack", "500 ml", 450],
    [1, "Cassata · Family Pack", "1 L", 900],
  ]);
  assert.deepEqual(again.sum(), { count: 4, total: 1730, noPrice: 0, soldOut: 0 });
  assert.deepEqual([...first.phone.keys()], ["seakings.order.v1"]);
});

test("pickup prices follow the shop's rules, and items without one stay out of the total", () => {
  const page = openPage({
    mode: "pickup",
    printed: [{ productId: "0-0", inr: 220 }, { productId: "0-1", inr: 240 }, ...packRows],
    prices: {
      "0-0": { price: 200 },
      "0-2": { zomatoPrice: 248, priceDate: "2026-12-24", hasOptions: 0 },
      "0-3": { zomatoPrice: 248, priceDate: "2026-12-10", hasOptions: 0 },
      "0-4": { status: "sold_out", price: 100 },
    },
  });
  for (const id of ["0-0", "0-1", "0-2", "0-3", "0-4"]) page.set(id, "", 1);
  page.set("3-34", "1 L", 2);
  const label = (l) => (l.price ? l.price.from + " ₹" + l.price.inr : "Ask at the shop");
  assert.deepEqual(page.lines().map(label).slice(0, 4), ["Shop ₹200", "Shop ₹240", "Ask at the shop", "Ask at the shop"]);
  assert.deepEqual(page.sum(), { count: 7, total: 440, noPrice: 4, soldOut: 1 });
});

test("a list of 20 different desserts adds up", () => {
  const ids = JSON.parse(openPage().run("JSON.stringify(menu.slice(0, 20).map((m) => m.id))"));
  const page = openPage({ mode: "pickup", prices: Object.fromEntries(ids.map((id, i) => [id, { price: 100 + i }])) });
  for (const id of ids.toReversed()) page.set(id, "", 3);
  assert.deepEqual(page.lines().map((l) => l.id), ids);
  assert.deepEqual(page.sum(), { count: 60, total: 3 * (2000 + 190), noPrice: 0, soldOut: 0 });
});

test("the order clears after 24 hours without a change, and bad data is ignored", () => {
  const page = openPage();
  page.set("0-9", "", 1);
  page.clock.now += 23 * hour;
  page.set("0-9", "", 2);
  page.clock.now += 23 * hour;
  assert.equal(page.lines().length, 1, "a change starts the 24 hours again");
  page.clock.now += hour;
  assert.equal(page.lines().length, 0);
  assert.equal(page.phone.size, 0, "it is removed from the phone, not only hidden");
  const at = page.clock.now;
  const items = [{ id: "0-9", size: "", qty: 2 }, { id: "9-9", size: "", qty: 1 }, { id: "0-8", size: "", qty: -4 }, { id: "0-7", size: "", qty: "<b>" }, { id: cassata, size: "", qty: 1 }, { id: "0-6", size: "1 L", qty: 1 }, null];
  for (const [bad, left] of [["{oops", 0], ["5", 0], ["null", 0], [JSON.stringify({ at: at + 5 * hour, items }), 0], [JSON.stringify({ at, items: "x" }), 0], [JSON.stringify({ at, items }), 1]])
    assert.equal(openPage({ phone: new Map([["seakings.order.v1", bad]]), now: at }).lines().length, left, bad);
});

test("amounts stay between 1 and 20, ticks are kept until the amount changes, and private mode still works", () => {
  const page = openPage({ blocked: true });
  page.set("0-9", "", 50);
  assert.equal(page.lines()[0].qty, 20);
  page.run('tickLine("0-9", "", true)');
  assert.equal(page.lines()[0].ticked, true);
  page.set("0-8", "", 1);
  assert.deepEqual(page.lines().map((l) => l.ticked), [false, true]);
  page.set("0-9", "", 3);
  assert.equal(page.lines()[1].ticked, false, "it needs changing on Zomato again");
  page.set(cassata, "", 1);
  assert.equal(page.lines().length, 2, "a Family Pack needs a size");
  page.run("clearOrder()");
  assert.equal(page.lines().length, 0);
});

test("every card and dessert page has one + that becomes − 1 +", () => {
  const page = openPage({ prices: { "0-4": { status: "sold_out" } }, printed: packRows });
  const control = (id) => page.run(`orderControl(menu.find((m) => m.id === "${id}"))`);
  assert.match(control("0-9"), /<button class="qtyAdd" data-step="1" [^>]*aria-label="Add Mango Falooda to my order">\+<\/button>/);
  page.set("0-9", "", 1);
  const one = control("0-9");
  assert.match(one, /role="group" aria-label="Mango Falooda in my order"/);
  assert.deepEqual([...one.matchAll(/data-step="(-?1)"/g)].map((m) => m[1]), ["-1", "1"]);
  assert.match(one, /<b>1<\/b>/);
  assert.match(one, /aria-label="One less Mango Falooda"/);
  page.set("0-9", "", 20);
  assert.match(control("0-9"), /data-step="1"[^>]* disabled/);
  assert.match(control("0-4"), /<button class="qtyAdd" disabled>Sold out<\/button>/);
  page.set("0-4", "", 1);
  assert.match(control("0-4"), /data-step="-1"/, "a sold-out dessert can still be taken off");
  assert.match(control("0-4"), /data-step="1"[^>]* disabled/);
  // The old Save button and list are gone, so there is only one list.
  for (const file of ["finder.js", "customer.js", "customer.css"]) assert.doesNotMatch(read(file), /data-save|savedList|shortlist|\.save\b/, file);
  assert.match(read("app.js"), /orderControl\(m\)/);
  assert.match(read("customer.js"), /orderControl\(m, true\)/);
});

test("Family Packs ask for 500 ml or 1 L before anything is added", () => {
  const page = openPage({ printed: packRows });
  const control = () => page.run(`orderControl(menu.find((m) => m.id === "${cassata}"))`);
  assert.match(control(), /data-sizes="3-33" aria-expanded="false" aria-label="Add Cassata · Family Pack to my order: choose a size"/);
  assert.doesNotMatch(control(), /data-step/);
  page.run(`openSizes.add("${cassata}")`);
  assert.match(control(), /Which size\?/);
  assert.match(control(), /aria-label="Add Cassata · Family Pack, 500 ml to my order"/);
  assert.match(control(), /aria-label="Add Cassata · Family Pack, 1 L to my order"/);
  page.set(cassata, "1 L", 2);
  assert.match(control(), /<b>2<\/b>/);
});

test("the bar says how many and about how much, and stays out of the way", () => {
  const page = openPage({ mode: "pickup", printed: [{ productId: "0-9", inr: 200 }], prices: { "0-5": { status: "sold_out" } } });
  const bar = () => JSON.parse(page.run("JSON.stringify(barText(orderSum()))"));
  page.set("0-9", "", 1);
  assert.deepEqual(bar(), ["1 item · ₹200 at the shop", ""]);
  page.set("0-9", "", 3);
  assert.deepEqual(bar(), ["3 items · ₹600 at the shop", ""]);
  page.set("0-8", "", 2);
  assert.deepEqual(bar(), ["5 items · ₹600 at the shop", "2 not in the total"]);
  page.set("0-9", "", 0);
  assert.deepEqual(bar(), ["2 items", "Ask at the shop for the price"]);
  const css = read("order.css");
  assert.match(css, /body:has\(#orderBar:not\(\[hidden\]\)\) footer \{\s*padding-bottom/, "the page grows, so the footer clears the bar");
  assert.match(read("index.html"), /<div id="orderBar" [^>]*hidden>/);
});

test("the sheet lists each dessert with size, amount, price, remove and a tick, plus an honest total", () => {
  const page = openPage({ mode: "pickup", printed: [{ productId: "0-9", inr: 190 }, ...packRows], prices: { "0-4": { status: "sold_out", price: 100 } } });
  const sheet = () => page.run("sheetInside(orderLines())");
  assert.match(sheet(), /Your order is empty/);
  page.set(cassata, "1 L", 1);
  page.set("0-9", "", 2);
  page.set("0-7", "", 1); // no price
  page.set("0-4", "", 1); // sold out
  page.run('tickLine("0-9", "", true)');
  const html = sheet();
  assert.deepEqual([...html.matchAll(/data-line="([^"]+)"/g)].map((m) => m[1]), ["0-4|", "0-7|", "0-9|", "3-33|1 L"]);
  const row = (id) => html.slice(html.indexOf(`data-line="${id}`), html.indexOf("</li>", html.indexOf(`data-line="${id}`)));
  assert.match(row("0-9"), /type="checkbox"[^>]* checked/);
  assert.match(row("0-9"), /<strong>Mango Falooda<\/strong>/);
  assert.match(row("0-9"), /Shop ₹190 each/);
  assert.match(row("0-9"), /class="lineTotal">₹380</);
  assert.match(row("0-9"), /aria-label="Remove Mango Falooda"/);
  assert.match(row("3-33"), /<strong>Cassata · Family Pack<\/strong><small>1 L · Shop ₹900/);
  assert.match(row("0-7"), /Ask at the shop/);
  assert.doesNotMatch(row("0-7"), /₹/);
  assert.match(row("0-4"), /Sold out in shop/);
  assert.match(html, /Estimated total<\/span><strong>₹1280</);
  assert.match(html, /1 item has no shop price yet, so it isn’t in the total\. Ask at the shop\./);
  assert.match(html, /1 sold-out item isn’t in the total\./);
  page.run('setOrderMode("delivery")');
  assert.match(sheet(), /Estimated\. Zomato prices can be different\./);
  assert.match(sheet(), /Tick each one/);
  assert.equal(page.run("orderAsText()"), "1 × Blackcurrant Falooda\n1 × Chocolate Falooda\n2 × Mango Falooda\n1 × Cassata · Family Pack, 1 L");
  assert.match(read("index.html"), /<dialog id="myOrder" aria-labelledby="orderTitle"/);
});

test("Order on Zomato waits under a second, then opens the shop's page in a way phones allow", async () => {
  const go = (blocked) => {
    const page = openPage();
    page.set("0-9", "", 1);
    const opened = [], waits = [], counted = [], said = [], button = { textContent: "", setAttribute(k, v) { this[k] = v; } }, where = {};
    const tab = { opener: "us" };
    Object.assign(page.run("globalThis"), {
      setTimeout: (fn, ms) => waits.push([fn, ms]),
      open: (url, target) => (opened.push([url, target]), blocked ? null : tab),
      location: where, spy: { counted, said, button },
    });
    page.run(`countAction = (x) => spy.counted.push(x); sayOrder = (x) => spy.said.push(x); drawSheet = () => {};
      document.querySelector = (s) => (s === ".order" ? { href: "https://zomato.example/shop" } : s === "#goZomato" ? spy.button : null); goToZomato(); goToZomato();`);
    assert.equal(waits.length, 1, "a double tap opens one page");
    assert.equal(button.innerHTML, "Getting your order ready…");
    assert.equal(opened.length, 0);
    assert.ok(waits[0][1] >= 400 && waits[0][1] < 1000);
    waits[0][0]();
    return { page, opened, counted, said, button, where, tab };
  };
  const ok = go(false);
  assert.deepEqual(ok.opened, [["https://zomato.example/shop", "_blank"]]);
  assert.equal(ok.tab.opener, null, "Zomato's page can't reach back into ours");
  assert.equal(ok.where.href, undefined);
  assert.equal(ok.button.innerHTML.replace(/<svg.*svg>/, "drawn arrow"), "Order on Zomato drawn arrow");
  assert.deepEqual(ok.counted, ["zomato"]);
  assert.equal(ok.page.lines().length, 1, "the list stays");
  const blocked = go(true);
  assert.equal(blocked.where.href, "https://zomato.example/shop", "a blocked pop-up opens in the same tab instead");
  const html = ok.page.run("sheetInside(orderLines())");
  assert.ok(html.indexOf("Your list stays here. Tap Add on Zomato for each one.") < html.indexOf('id="goZomato"'));
  assert.match(html, /<a class="under" href="tel:\+914314976731">Picking up\? Call the shop<\/a>/);
  assert.ok(read("app.js").includes("tel:+914314976731"), "the landline already on the site");
  assert.doesNotMatch(read("order.js"), /(?:items|order) (?:were|was|have been|are) (?:added|sent)/i);
});

test("the Help page says where the order is kept and for how long", () => {
  const help = read("app.js");
  assert.match(help, /My order is kept on this phone only, never on our server/);
  assert.match(help, /24 hours after your last change, or when you tap Clear order/);
  assert.doesNotMatch(read("order.js"), /fetch\(|sendJSON|sendBeacon|XMLHttpRequest/, "nothing is sent");
});

test("Delivery uses Zomato prices, Pickup uses the shop's, and nothing is guessed", () => {
  const page = openPage({
    printed: [{ productId: "0-9", inr: 190 }, { productId: "0-8", inr: 190 }, ...packRows],
    prices: {
      "0-9": { zomatoPrice: 219, priceDate: "2026-12-25", hasOptions: 0 },
      "0-8": { zomatoPrice: 219, priceDate: "2026-11-10", hasOptions: 0 }, // too old
      "0-7": { zomatoPrice: 219, priceDate: "2026-12-25", hasOptions: 0 }, // not on the shop's menu
      [cassata]: { zomatoPrice: 300, priceDate: "2026-12-25", hasOptions: 1 }, // one price for many sizes
    },
  });
  for (const id of ["0-9", "0-8", "0-7"]) page.set(id, "", 1);
  page.set("0-9", "", 2);
  page.set(cassata, "1 L", 1);
  const sheet = () => page.run("sheetInside(orderLines())");
  assert.equal(page.run("orderMode()"), "delivery", "Delivery is where it starts");
  assert.deepEqual(page.sum(), { count: 5, total: 3 * 219, noPrice: 2, soldOut: 0 });
  assert.match(sheet(), /<input type="radio" name="orderMode" value="delivery" checked>/);
  assert.match(sheet(), /Before Zomato’s fees/);
  assert.match(sheet(), /2 items have no Zomato price right now, so they aren’t in the total\./);
  assert.match(sheet(), /1 L · No Zomato price right now/);
  assert.doesNotMatch(sheet(), /₹300|₹190|₹900/, "a shop price is never shown as a delivery price");
  page.run('setOrderMode("pickup")');
  assert.deepEqual(page.sum(), { count: 5, total: 2 * 190 + 190 + 900, noPrice: 1, soldOut: 0 });
  assert.match(sheet(), /value="pickup" checked/);
  assert.match(sheet(), /1 item has no shop price yet, so it isn’t in the total\. Ask at the shop\./);
  assert.doesNotMatch(sheet(), /₹219|Zomato’s fees/);
  assert.match(sheet(), /<a class="btn" href="tel:\+914314976731">Call the shop to order<\/a>/, "pickup is ordered by phone");
  page.set("0-9", "", 1);
  assert.equal(openPage({ phone: page.phone }).run("orderMode()"), "pickup", "the choice is kept with the list");
  page.phone.set("seakings.order.v1", JSON.stringify({ at: page.clock.now, items: [{ id: "0-9", size: "", qty: 1 }] }));
  assert.equal(openPage({ phone: page.phone }).run("orderMode()"), "delivery", "lists saved before this still open");
});

test("Clear order can be undone for 6 seconds", () => {
  const waits = [];
  const page = openPage({ mode: "pickup", printed: [{ productId: "0-9", inr: 190 }] });
  Object.assign(page.run("globalThis"), { setTimeout: (fn, ms) => waits.push([fn, ms]), clearTimeout() {} });
  page.run("refreshOrder = () => {}");
  page.set("0-9", "", 3);
  page.run('tickLine("0-9", "", true); clearWithUndo()');
  assert.equal(page.lines().length, 0);
  assert.equal(page.phone.size, 0, "really cleared, not hidden");
  assert.match(page.run("sheetInside([])"), /Order cleared\. <button class="under" data-undo>Undo<\/button>/);
  assert.equal(waits.at(-1)[1], 6000);
  page.run("undoClear()");
  assert.deepEqual(page.lines().map((l) => [l.qty, l.ticked]), [[3, true]]);
  assert.equal(page.run("orderMode()"), "pickup");
  page.run("clearWithUndo()");
  waits.at(-1)[0]();
  page.run("undoClear()");
  assert.equal(page.lines().length, 0, "too late");
  assert.doesNotMatch(page.run("sheetInside([])"), /Undo/);
  page.set("0-9", "", 1);
  page.run("clearWithUndo()");
  page.set("0-8", "", 1);
  page.run("undoClear()");
  assert.deepEqual(page.lines().map((l) => l.id), ["0-8"], "a new list is never replaced by the old one");
});

test("on a dessert page, Add to my order is the main button and Zomato is quieter", () => {
  const page = openPage({ printed: packRows });
  const big = (id) => page.run(`orderControl(menu.find((m) => m.id === "${id}"), true)`);
  assert.match(big("0-9"), /data-big/);
  assert.match(big("0-9"), /<button class="btn" data-step="1"[^>]*aria-label="Add Mango Falooda to my order">Add to my order<\/button>/);
  assert.match(big(cassata), /<button class="btn" data-sizes="3-33"[^>]*>Add to my order<\/button>/, "packs still ask for a size");
  page.set("0-9", "", 1);
  assert.match(big("0-9"), /<b>1<\/b>/);
  Object.assign(page.run("globalThis"), { order: '<a class="btn order" href="z">Order on Zomato</a>' });
  const details = read("customer.js").match(/<div class="actions">\$\{orderControl\(m, true\)\}\$\{quietOrder\(\)\}<\/div>/);
  assert.ok(details, "in that order");
  vm.runInContext(read("customer.js"), page.context);
  assert.equal(page.run("quietOrder()"), '<a class="under order" href="z">Order on Zomato</a>');
});

test("with items in the list, every Order on Zomato button opens My order first", () => {
  const listeners = [];
  const page = openPage();
  page.run("globalThis").document.addEventListener = (type, fn, capture) => listeners.push([type, fn, capture]);
  vm.runInContext(read("order.js").slice(read("order.js").indexOf("// Every other Order on Zomato button")), page.context);
  const [type, click, capture] = listeners[0];
  assert.deepEqual([type, capture], ["click", true], "it goes first, so the visit isn't counted as an order");
  page.run("var opened = 0; openOrder = () => opened++");
  const tap = (order = true) => {
    const e = { target: { closest: (s) => (order && s === "a.order" ? {} : null) }, preventDefault: () => (e.stopped = true), stopPropagation() {} };
    click(e);
    return !!e.stopped;
  };
  assert.equal(tap(), false, "with no list it goes to Zomato, as before");
  page.set("0-9", "", 1);
  assert.equal(tap(), true);
  assert.equal(page.run("opened"), 1);
  assert.equal(tap(false), false, "other links are left alone");
  assert.match(read("assistant.js"), /if \(history\.state\?\.assistant\) \{\s*if \(!panel\.open\) show\(\);/, "back from My order returns to an open chat");
});

test("the chat puts a + beside each dessert it suggests", () => {
  const page = openPage({ printed: [{ productId: "0-9", inr: 190 }] });
  assert.match(page.run('chatPick("0-9", "Mango Falooda")'), /^<div class="chatPick"><div>Mango Falooda<\/div><div class="orderControl" data-order="0-9">/);
  assert.equal(page.run('chatPick("shop-kiddies-scoop", "Kiddies")'), '<div class="chatPick"><div>Kiddies</div></div>', "not on the site's menu, so it can't be added");
  // The shop, Zomato and side-by-side cards all use it.
  Object.assign(page.run("globalThis"), { itemRow: (m) => m.name, maps: "", order: "", call: "", recentGuideItems: [] });
  vm.runInContext(read("guide-menu.js") + read("sales.js"), page.context);
  vm.runInContext(read("sales-ui.js").replace(/document\.addEventListener[\s\S]*$/, ""), page.context);
  const row = '{ id: "0-9", name: "Mango Falooda", shopPrice: 190, delivery: 219, zomatoPrice: 219, status: "unknown" }';
  for (const [channel, tool] of [["shop", "price"], ["zomato", "price"], ["both", "price"]])
    assert.match(page.run(`salesDisplay({ tool: "${tool}", ids: ["0-9"], channel: "${channel}" }, [${row}], "price")`), /data-order="0-9"/, channel);
  assert.match(read("guide-chat.js"), /items\.map\(\(m\) => chatPick\(m\.id, itemRow\(m\)\)\)/);
  assert.match(read("guide-chat.js"), /chatPicks\(items\)/);
});

test("while prices load, nothing says Ask at the shop or that a price is missing", () => {
  const page = openPage({ printed: [{ productId: "0-9", inr: 190 }] });
  page.set("0-9", "", 2);
  for (const mode of ["delivery", "pickup"]) {
    page.run(`setOrderMode("${mode}"); pricesChecked = false`);
    const html = page.run("sheetInside(orderLines())");
    assert.match(html, /Checking price…/);
    assert.doesNotMatch(html, /Ask at the shop|No Zomato price|isn’t in the total|aren’t in the total/, mode);
    assert.deepEqual(JSON.parse(page.run("JSON.stringify(barText(orderSum()))")), ["2 items", "Checking prices…"]);
    assert.equal(page.run('priceLabel(menu[0])'), "\u00a0", "the menu keeps the line's place");
  }
  page.run("pricesChecked = true");
  assert.match(page.run("sheetInside(orderLines())"), /₹380/);
});

test("the round button has its own place and never floats over the page", () => {
  const css = read("order.css"), quick = read("quick.css");
  assert.match(quick, /@media \(max-width: 1100px\) \{\s*#quick,\s*#quick:hover \{[^}]*left: 16px;/, "Quick help sits inside the bar too");
  assert.match(quick, /@media \(min-width: 1101px\) \{[\s\S]*#quick\.away \{\s*visibility: hidden;/, "only laptops have a margin to lose");
  assert.match(quick, /body:has\(main :is\(input, textarea, select\):focus\) #quick \{\s*display: none;/);
  assert.match(quick, /#ask ~ #quick \{\s*display: none;/, "only one round button if the chat comes back");
  const narrow = css.slice(css.indexOf("/* Phones and tablets: one bar"), css.indexOf("/* Laptops: the chat button"));
  assert.match(narrow, /@media \(max-width: 1100px\)/);
  assert.match(narrow, /#orderBar \{[^}]*left: 0;[^}]*bottom: 0;[^}]*width: 100%;/, "a solid bar across the bottom");
  assert.match(narrow, /#ask,\s*#ask:hover \{[^}]*left: 14px;/, "with the chat button inside it");
  assert.match(css, /#viewOrder\[hidden\] \{\s*display: none;/, "an empty bar has no View order");
  assert.match(css, /#ask\.away \{[^}]*visibility: hidden;/);
  assert.match(read("app.js"), /"away", strip\?\.top < innerHeight && strip\?\.bottom > innerHeight - 110/, "on laptops it steps aside for the full-width dessert strip");
  assert.match(narrow, /body:has\(main :is\(input, textarea, select\):focus\) :is\(#orderBar, #ask\) \{\s*display: none;/, "gone while typing in a form");
  const page = openPage();
  const bar = { hidden: false, dataset: {}, setAttribute(k, v) { this[k] = v; } }, ask = { hidden: false, id: "quick" }, p = {}, view = {};
  Object.assign(page.run("globalThis"), { parts: { "#orderBar": bar, "#quick": ask, "#orderBar p": p, "#viewOrder": view } });
  page.run("document.querySelector = (s) => parts[s]; var narrow = true; matchMedia = () => ({ matches: narrow }); drawBar()");
  assert.deepEqual([bar.hidden, view.hidden], [false, true], "with no list, phones still have the bar for Quick help");
  assert.match(p.innerHTML, /Quick help/);
  page.run('parts["#ask"] = { hidden: false, id: "ask" }; drawBar()');
  assert.match(p.innerHTML, /Ask Seakings/, "the chat goes first when it is back");
  page.run('delete parts["#ask"]; drawBar()');
  page.run("narrow = false; drawBar()");
  assert.equal(bar.hidden, true, "laptops show it only with a list");
  page.set("0-9", "", 1);
  page.run("narrow = true; drawBar()");
  assert.deepEqual([bar.hidden, view.hidden], [false, false]);
  ask.hidden = true;
  page.run("placeBar()");
  assert.equal(bar.hidden, true, "nothing over the opening photo");
});

test("the bar says which price it uses", () => {
  const page = openPage({ printed: [{ productId: "0-9", inr: 220 }], prices: { "0-9": { zomatoPrice: 248, priceDate: "2026-12-25", hasOptions: 0 } } });
  page.set("0-9", "", 2);
  const bar = () => page.run("barText(orderSum())[0]");
  assert.equal(bar(), "2 items · ₹496 on Zomato");
  page.run('setOrderMode("pickup")');
  assert.equal(bar(), "2 items · ₹440 at the shop");
  assert.match(read("order.css"), /#orderBar strong,\s*#orderBar small \{\s*white-space: nowrap;/);
});

test("an old Zomato price stays in My order for 30 days, with the day it was checked", () => {
  const page = openPage({ now: Date.parse("2026-12-25T10:00:00+05:30"), prices: { "0-9": { zomatoPrice: 248, priceDate: "2026-12-19", hasOptions: 0 } } });
  page.set("0-9", "", 2);
  const on = (day) => {
    page.clock.now = Date.parse(day + "T10:00:00+05:30");
    page.set("0-9", "", 2); // keeps the list itself from clearing after 24 hours
    return { html: page.run("sheetInside(orderLines())"), total: page.sum().total, menu: page.run('priceLabel(menu.find((m) => m.id === "0-9"))') };
  };
  assert.match(on("2026-12-25").html, /<small>Zomato ₹248 each</);
  const old = on("2026-12-26");
  assert.match(old.html, /<small>₹248 each, checked 19 Dec</);
  assert.equal(old.total, 496, "the total is not blank");
  assert.match(old.html, /Some prices were last checked more than a week ago, so they may have changed\./);
  assert.equal(old.menu, "Zomato ₹248 · checked\u00a0on\u00a019\u00a0Dec", "the menu follows the same rule");
  assert.equal(on("2027-01-18").total, 496, "30 days");
  const gone = on("2027-01-19");
  assert.equal(gone.total, 0);
  assert.equal(gone.menu, "Ask at the shop");
  assert.match(gone.html, /No Zomato price right now/);
  assert.doesNotMatch(gone.html, /₹248|last checked/);
});

test("each size has its own Zomato price, for packs and for other desserts with options", () => {
  const today = "2026-12-25";
  const sizes = (...rows) => rows.map(([size, price, observed = today]) => ({ size, price, observed }));
  const page = openPage({
    now: Date.parse("2026-12-26T10:00:00+05:30"),
    printed: packRows,
    prices: {
      [cassata]: { zomatoPrice: 477, priceDate: today, hasOptions: 1, zomatoSizes: sizes(["500 ml", 480], ["1 L", 950, "2026-12-10"]) },
      "4-0": { zomatoPrice: 162, priceDate: today, hasOptions: 1, zomatoSizes: sizes(["Regular", 162], ["Large", 210]) },
      "4-1": { zomatoPrice: 162, priceDate: today, hasOptions: 1, zomatoSizes: [] },
    },
  });
  page.set(cassata, "500 ml", 2);
  page.set(cassata, "1 L", 1);
  page.set("4-0", "Large", 1);
  page.set("4-1", "", 1);
  assert.deepEqual(page.sum(), { count: 5, total: 2 * 480 + 950 + 210, noPrice: 1, soldOut: 0 });
  const html = page.run("sheetInside(orderLines())");
  assert.match(html, /500 ml · Zomato ₹480 each/);
  assert.match(html, /1 L · ₹950, checked 10 Dec/);
  assert.match(html, /Large · Zomato ₹210/);
  assert.match(html, /<strong>Jelly with Premium Ice Cream<\/strong><small>No Zomato price right now/, "its one saved price isn't used for an unknown size");
  const ask = page.run('openSizes.add("4-0"); clearOrder(); orderControl(menu.find((m) => m.id === "4-0"))');
  assert.match(ask, /Which size\?[\s\S]*Regular[\s\S]*Large/);
  page.set("4-0", "Huge", 1);
  assert.equal(page.lines().length, 0, "only sizes Zomato has");
  page.set("4-0", "Regular", 1);
  page.run('pricesChecked = false; menu.find((m) => m.id === "4-0").zomatoSizes = undefined');
  assert.equal(page.lines().length, 1, "a saved size waits for the prices to load");
  page.phone.set("seakings.order.v1", JSON.stringify({ at: page.clock.now, items: [{ id: "4-0", size: '"><img src=x>', qty: 1 }] }));
  assert.equal(page.lines().length, 0, "nothing odd gets into the page");
});
