// "My order": what is kept on the phone, for how long, and what it adds up to.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (file) => fs.readFileSync("public/" + file, "utf8").replaceAll("\r\n", "\n");
const hour = 3600000;
// The real menu, prices and order code in a small fake browser. "phone" is its storage.
function openPage({ mode, phone = new Map(), now = Date.parse("2026-12-26T10:00:00+05:30"), prices = {}, status = {}, settings = {}, blocked = false } = {}) {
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
    document: { hidden: false, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null, getElementById: () => null, dispatchEvent() {} },
    Event: class {}, format: null,
    addEventListener() {}, setInterval() {}, countAction() {}, countDessert() {}, countSent() {}, viaOf() {},
  });
  for (const file of ["shared.js", "menu.js", "live.js", "order.js", "pairs.js"]) vm.runInContext(read(file), page);
  Object.assign(page, { testPrices: prices, testStatus: status, testSettings: settings });
  vm.runInContext("pricesChecked = true; shopSettings = testSettings; for (const m of menu) { m.status = testStatus[m.id] ?? 'unknown'; m.prices = testPrices[m.id] ?? []; m.zomatoName = ''; m.section = ''; }; saveLastList = () => {}; showLabels = () => {}", page);
  const run = (code) => vm.runInContext(code, page);
  if (mode) run(`setSiteMode("${mode}")`);
  return { context: page, phone, clock, run, set: (id, size, qty) => run(`setQty(${JSON.stringify(id)}, ${JSON.stringify(size)}, ${qty})`), lines: () => JSON.parse(run("JSON.stringify(orderLines().map(({ m, ...line }) => ({ name: m.name, ...line })))")), sum: () => JSON.parse(run("JSON.stringify(orderSum())")) };
}
const cassata = "3-33"; // Cassata · Family Pack
const shop = (inr, size = "") => ({ channel: "shop", size, inr, checked: "2026-12-19" });
const zomato = (inr, checked = "2026-12-25", size = "") => ({ channel: "zomato", size, inr, checked });
const cassataShop = [shop(450, "500 ml"), shop(900, "1 L")],
  cassataZomato = [zomato(477, "2026-12-25", "Serves 4"), zomato(943, "2026-12-25", "Serves 8")];
const none = { noPrice: 0, soldOut: 0, resize: 0 };

test("the order stays on the phone through a reload, in the menu's order", () => {
  const first = openPage({ mode: "pickup", prices: { "0-9": [shop(190)], [cassata]: cassataShop } });
  first.set(cassata, "1 L", 1);
  first.set("0-9", "", 2);
  first.set("0-0", "", 1);
  first.set(cassata, "500 ml", 1);
  first.set("0-0", "", 0);
  const again = openPage({ phone: first.phone, prices: { "0-9": [shop(190)], [cassata]: cassataShop } });
  assert.deepEqual(again.lines().map((l) => [l.qty, l.name, l.size, l.price?.inr]), [
    [2, "Mango Falooda", "", 190],
    [1, "Cassata · Family Pack", "500 ml", 450],
    [1, "Cassata · Family Pack", "1 L", 900],
  ]);
  assert.deepEqual(again.sum(), { count: 4, total: 1730, ...none });
  assert.deepEqual([...first.phone.keys()].sort(), ["seakings.mode.v1", "seakings.order.v1"]);
});

test("pickup prices are the shop's, and items without one stay out of the total", () => {
  const page = openPage({ mode: "pickup", prices: { "0-0": [shop(200), zomato(248)], "0-1": [shop(240)], "0-2": [zomato(248)], "0-4": [shop(100)] }, status: { "0-4": "sold_out" } });
  for (const id of ["0-0", "0-1", "0-2", "0-3", "0-4"]) page.set(id, "", 1);
  const label = (l) => (l.price ? l.price.from + " ₹" + l.price.inr : "none");
  assert.deepEqual(page.lines().map(label).slice(0, 4), ["Shop ₹200", "Shop ₹240", "none", "none"]);
  assert.deepEqual(page.sum(), { count: 5, total: 440, ...none, noPrice: 2, soldOut: 1 });
});

test("a list of 20 different desserts adds up", () => {
  const ids = JSON.parse(openPage().run("JSON.stringify(menu.slice(0, 20).map((m) => m.id))"));
  const page = openPage({ mode: "pickup", prices: Object.fromEntries(ids.map((id, i) => [id, [shop(100 + i)]])) });
  for (const id of ids.toReversed()) page.set(id, "", 3);
  assert.deepEqual(page.lines().map((l) => l.id), ids);
  assert.deepEqual(page.sum(), { count: 60, total: 3 * (2000 + 190), ...none });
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
  const items = [{ id: "0-9", size: "", qty: 2 }, { id: "9-9", size: "", qty: 1 }, { id: "0-8", size: "", qty: -4 }, { id: "0-7", size: "", qty: "<b>" }, { id: cassata, size: "<b>", qty: 1 }, null];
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
  assert.deepEqual(page.lines().map((l) => [l.id, l.ticked]), [["0-8", false], ["0-9", true]], "what is done goes to the end");
  page.set("0-9", "", 3);
  assert.equal(page.lines()[1].ticked, false, "it needs changing on Zomato again");
  page.set(cassata, "<b>", 1);
  assert.equal(page.lines().length, 2, "a size has to read like one");
  page.run("clearOrder()");
  assert.equal(page.lines().length, 0);
});

test("every card and dessert page has one + that becomes − 1 +", () => {
  const page = openPage({ status: { "0-4": "sold_out" } });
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

test("Family Packs ask for the size of the place they order from, and one size alone is not a question", () => {
  const page = openPage({ mode: "pickup", prices: { [cassata]: [...cassataShop, ...cassataZomato], "3-34": [zomato(334, "2026-12-25", "Serves 4")] } });
  const control = (id = cassata) => page.run(`orderControl(menu.find((m) => m.id === "${id}"))`);
  assert.match(control(), /data-sizes="3-33" aria-expanded="false" aria-label="Add Cassata · Family Pack to my order: choose a size"/);
  assert.doesNotMatch(control(), /data-step/);
  page.run(`openSizes.add("${cassata}")`);
  assert.match(control(), /Which size\?/);
  assert.match(control(), /aria-label="Add Cassata · Family Pack, 500 ml to my order"/);
  assert.match(control(), /aria-label="Add Cassata · Family Pack, 1 L to my order"/);
  assert.doesNotMatch(control(), /Serves/);
  page.set(cassata, "1 L", 2);
  assert.match(control(), /<b>2<\/b>/);
  page.run('setSiteMode("delivery")');
  assert.match(control(), /Serves 4[\s\S]*Serves 8/);
  assert.doesNotMatch(control(), /500 ml|1 L/);
  assert.match(control("3-34"), /data-step="1" data-id="3-34" data-size="Serves 4" aria-label="Add Chocolate Chips · Family Pack, Serves 4 to my order"/);
});

test("switching between Delivery and Pickup asks for a pack's size again, and keeps the amount", () => {
  const page = openPage({ mode: "pickup", prices: { [cassata]: [...cassataShop, ...cassataZomato], "0-9": [shop(190), zomato(219)] } });
  page.set(cassata, "1 L", 2);
  page.set("0-9", "", 1);
  assert.equal(page.sum().total, 1990);
  page.run('setSiteMode("delivery")');
  assert.deepEqual(page.sum(), { count: 3, total: 219, ...none, resize: 2 }, "1 L is never turned into Serves 8 by itself");
  const html = page.run("sheetInside(orderLines())");
  assert.match(html, /Which size\?[\s\S]*data-resize="Serves 4"[^>]*>Serves 4 ₹477<[\s\S]*data-resize="Serves 8"[^>]*>Serves 8 ₹943</);
  assert.doesNotMatch(html, /₹900|1 L ·/);
  assert.deepEqual(JSON.parse(page.run("JSON.stringify(barText(orderSum()))")), ["3 items · ₹219 on Zomato", "Choose a size again"]);
  page.run(`changeSize("${cassata}", "1 L", "Serves 8")`);
  assert.deepEqual(page.lines().map((l) => [l.size, l.qty]), [["", 1], ["Serves 8", 2]]);
  assert.equal(page.sum().total, 219 + 2 * 943);
});

test("a bigger pack says what it saves only when it really does", () => {
  const cost = (small, large) => openPage({ prices: { [cassata]: [zomato(small, "2026-12-25", "Serves 4"), zomato(large, "2026-12-25", "Serves 8")] } }).run(`betterValue(menu.find((m) => m.id === "${cassata}"))`);
  assert.match(cost(477, 943), /One Serves 8 costs ₹11 less than two Serves 4\./);
  assert.equal(cost(248, 496), "");
  assert.equal(cost(248, 500), "");
});

test("the bar says how many and about how much, and stays out of the way", () => {
  const page = openPage({ mode: "pickup", prices: { "0-9": [shop(200)] }, status: { "0-5": "sold_out" } });
  const bar = () => JSON.parse(page.run("JSON.stringify(barText(orderSum()))"));
  page.set("0-9", "", 1);
  assert.deepEqual(bar(), ["1 item · ₹200 at the shop", ""]);
  page.set("0-9", "", 3);
  assert.deepEqual(bar(), ["3 items · ₹600 at the shop", ""]);
  page.set("0-8", "", 2);
  assert.deepEqual(bar(), ["5 items · ₹600 at the shop", "2 not in the total"]);
  page.set("0-9", "", 0);
  assert.deepEqual(bar(), ["2 items", "Ask at the shop"]);
  const css = read("order.css");
  assert.match(css, /body:has\(#orderBar:not\(\[hidden\]\)\) footer \{\s*padding-bottom/, "the page grows, so the footer clears the bar");
  assert.match(read("index.html"), /<div id="orderBar" [^>]*hidden>/);
});

test("the copy list: one name at a time, in Zomato's groups, with what is done at the end", async () => {
  const page = openPage({ prices: { "0-9": [zomato(219)], "0-7": [zomato(219)], "6-0": [zomato(143)], "0-4": [zomato(100)] }, status: { "0-4": "sold_out" } });
  const sheet = () => page.run("sheetInside(orderLines())");
  assert.match(sheet(), /Your order is empty/);
  page.run(`for (const [id, name, section] of [["0-9", "Mango Falooda", "Falooda"], ["0-7", "Chocolate Falooda", "Falooda"], ["6-0", "Chocolate Milkshake [Tall]", "Shakes"]]) Object.assign(menu.find((m) => m.id === id), { zomatoName: name, section })`);
  page.set("6-0", "", 2);
  page.set("0-9", "", 1);
  page.set("0-7", "", 1);
  const names = () => [...sheet().matchAll(/<strong data-words>([^<]+)</g)].map((m) => m[1]);
  assert.deepEqual(names(), ["Chocolate Falooda", "Mango Falooda", "Chocolate Milkshake [Tall]"]);
  assert.deepEqual([...sheet().matchAll(/class="lineGroup">([^<]+)</g)].map((m) => m[1]), ["Falooda", "Shakes"]);
  assert.match(sheet(), /<b>0 of 3 added<\/b>/);
  assert.match(sheet(), /Total on Zomato<\/span><strong>₹724</);
  assert.match(sheet(), /Before Zomato’s fees\. Estimated, from prices checked on 25 Dec\./);
  // One tap copies the exact name, ticks it, and the next one comes to the top.
  const copied = [];
  page.run("document.querySelector = (s) => (s === '#myOrder' ? { querySelector: () => null, open: false } : null); drawBar = () => {}; keepFocus = (draw) => draw()");
  const tap = (attribute, id, clipboard) => {
    const view = { navigator: { clipboard }, getSelection: () => ({ selectAllChildren: (x) => (view.selected = x) }) };
    const b = { dataset: { id, size: "" }, ownerDocument: { defaultView: view }, hasAttribute: (a) => a === attribute, closest: () => ({ querySelector: () => "the name" }) };
    page.context.tapped = b;
    return page.run("lineAction(tapped)").then(() => ({ view, b }));
  };
  const works = { writeText: async (x) => copied.push(x) };
  await tap("data-copy-name", "0-7", works);
  assert.deepEqual(names(), ["Mango Falooda", "Chocolate Milkshake [Tall]", "Chocolate Falooda"]);
  await tap("data-copy-name", "0-9", works);
  await tap("data-copy-name", "6-0", works);
  assert.deepEqual(copied, ["Chocolate Falooda", "Mango Falooda", "Chocolate Milkshake [Tall]"], "only the name: no size, no amount");
  assert.match(sheet(), /<b>3 of 3 added<\/b> All added/);
  await tap("data-untick", "0-9");
  assert.equal(names()[0], "Mango Falooda", "Undo puts it back");
  const again = openPage({ phone: page.phone, now: page.clock.now });
  assert.deepEqual(again.lines().map((l) => l.ticked), [false, true, true], "still there after a trip to Zomato or a reload");
  for (const broken of [undefined, { writeText: async () => { throw Error("no"); } }]) {
    const { view, b } = await tap("data-copy-name", "0-9", broken);
    assert.equal(view.selected, "the name", "a copy that fails leaves the name selected");
    assert.equal(b.textContent, "Selected");
    assert.equal(names()[0], "Mango Falooda", "and it isn't ticked");
  }
  page.set("0-4", "", 1);
  const soldOut = sheet().slice(sheet().indexOf('data-line="0-4|"'));
  assert.doesNotMatch(soldOut.slice(0, soldOut.indexOf("</li>")), /data-copy-name/, "nothing to copy for a sold-out dessert");
});

test("the pickup sheet lists size, amount, price and remove, plus an honest total", () => {
  const page = openPage({ mode: "pickup", prices: { "0-9": [shop(190)], [cassata]: cassataShop, "0-4": [shop(100)] }, status: { "0-4": "sold_out" } });
  page.set(cassata, "1 L", 1);
  page.set("0-9", "", 2);
  page.set("0-7", "", 1); // no price
  page.set("0-4", "", 1); // sold out
  const html = page.run("sheetInside(orderLines())");
  assert.deepEqual([...html.matchAll(/data-line="([^"]+)"/g)].map((m) => m[1]), ["0-4|", "0-7|", "0-9|", "3-33|1 L"]);
  const row = (id) => html.slice(html.indexOf(`data-line="${id}`), html.indexOf("</li>", html.indexOf(`data-line="${id}`)));
  assert.match(row("0-9"), /Mango Falooda<\/strong><small>₹190 each/);
  assert.match(row("0-9"), /class="lineTotal">₹380</);
  assert.match(row("0-9"), /aria-label="Remove Mango Falooda"/);
  assert.match(row("3-33"), /Cassata · Family Pack<\/strong><small>1 L · ₹900/);
  assert.match(row("0-7"), /Ask at the shop/);
  assert.doesNotMatch(row("0-7"), /₹/);
  assert.match(row("0-4"), /Sold out/);
  assert.match(html, /Total at the shop<\/span><strong>₹1280</);
  assert.match(html, /1 item has no shop price yet, so it isn’t in the total\. Ask at the shop\./);
  assert.match(html, /1 sold-out item isn’t in the total\./);
  assert.doesNotMatch(html, /data-copy-name|goZomato/);
  assert.equal(page.run("orderAsText()"), "1 × Blackcurrant Falooda\n1 × Chocolate Falooda\n2 × Mango Falooda\n1 × Cassata · Family Pack, 1 L");
  assert.match(read("index.html"), /<dialog id="myOrder" aria-labelledby="orderTitle"/);
});

test("Open Zomato waits under a second, then opens the shop's page in a way phones allow", async () => {
  const link = "https://www.zomato.com/trichy/seakings-ice-creams-kattur/order";
  const go = (blocked) => {
    const page = openPage({ settings: { zomato_link: link } });
    page.set("0-9", "", 1);
    const opened = [], waits = [], counted = [], sent = [], button = { textContent: "" }, where = {};
    const tab = { opener: "us" };
    Object.assign(page.run("globalThis"), {
      setTimeout: (fn, ms) => waits.push([fn, ms]),
      open: (url, target) => (opened.push([url, target]), blocked ? null : tab),
      location: where, spy: { counted, sent, button },
    });
    page.run(`countAction = (x) => spy.counted.push(x); countSent = (x) => spy.sent.push(...x); sayOrder = () => {}; drawSheet = () => {};
      document.querySelector = (s) => (s === "#goZomato" ? spy.button : null); goToZomato(); goToZomato();`);
    assert.equal(waits.length, 1, "a double tap opens one page");
    assert.equal(button.innerHTML, "Getting your order ready…");
    assert.equal(opened.length, 0);
    assert.ok(waits[0][1] >= 400 && waits[0][1] < 1000);
    waits[0][0]();
    return { page, opened, counted, sent, button, where, tab };
  };
  const ok = go(false);
  assert.deepEqual(ok.opened, [[link, "_blank"]]);
  assert.equal(ok.tab.opener, null, "Zomato's page can't reach back into ours");
  assert.equal(ok.where.href, undefined);
  assert.equal(ok.button.innerHTML.replace(/<svg.*svg>/, "drawn arrow"), "Open Zomato drawn arrow");
  assert.deepEqual([ok.counted, ok.sent], [["zomato"], ["0-9"]]);
  assert.equal(ok.page.lines().length, 1, "the list stays");
  assert.equal(go(true).where.href, link, "a blocked pop-up opens in the same tab instead");
  assert.doesNotMatch(read("order.js"), /(?:items|order) (?:were|was|have been|are) (?:sent|placed)/i);
});

test("WhatsApp stays hidden until the shop has a number, then the message is ready to send", () => {
  const prices = { "0-9": [shop(190)], [cassata]: cassataShop };
  const without = openPage({ mode: "pickup", prices, settings: { whatsapp_number: "" } });
  without.set("0-9", "", 1);
  assert.doesNotMatch(without.run("sheetInside(orderLines())"), /WhatsApp/);
  assert.match(without.run("sheetInside(orderLines())"), /<a class="btn" href="tel:\+914314976731">Call the shop to order<\/a>/);
  const page = openPage({ mode: "pickup", prices, settings: { whatsapp_number: "919876543210" } });
  page.set("0-9", "", 2);
  page.set(cassata, "1 L", 1);
  page.set("0-7", "", 1);
  const html = page.run("sheetInside(orderLines())");
  assert.match(html, /id="goWhatsApp"/);
  assert.match(html, /You press Send there\. The order is confirmed only when the shop replies\./);
  page.run('pickupAt = "18:30"');
  assert.equal(page.run("pickupMessage()"), "Hi Seakings! I’d like to pick up:\n1 × Chocolate Falooda (price?)\n2 × Mango Falooda (₹380)\n1 × Cassata · Family Pack, 1 L (₹900)\nShop total: ₹1280, without the ones marked “price?”\nPickup time: 6:30 pm\nPlease confirm. Thank you!");
  assert.ok(page.run("whatsapp(pickupMessage())").startsWith("https://wa.me/919876543210?text=Hi%20Seakings!"));
  assert.equal(openPage({ settings: { whatsapp_number: "javascript:alert(1)" } }).run('whatsapp("x")'), "");
});

test("the last list comes back with one tap, without what is sold out, and never says it was paid for", () => {
  const page = openPage({ prices: { "0-9": [zomato(219)], "0-8": [zomato(219)] }, status: { "0-8": "sold_out" } });
  vm.runInContext(read("order.js").match(/function saveLastList\(\) \{[\s\S]*?\n\}\n/)[0], page.context); // the real one again
  page.set("0-9", "", 2);
  page.set("0-8", "", 1);
  page.run("saveLastList(); clearOrder()");
  assert.match(page.run("sheetInside([])"), /Your last list[\s\S]*Lychee Falooda|Your last list[\s\S]*Mango Falooda/);
  page.run("refreshOrder = () => {}; var said; sayOrder = (x) => (said = x)");
  assert.equal(page.run('addMany(lastList(), "again")'), 1);
  assert.deepEqual(page.lines().map((l) => [l.id, l.qty]), [["0-9", 2]]);
  assert.equal(page.run("said"), "2 items added to my order. 1 sold out, so left out.");
  assert.doesNotMatch(read("order.js"), /last order|previous order/i);
  page.phone.set("seakings.last.v1", '[{"id":"9-9","size":"","qty":1},{"id":"0-9","size":"<b>","qty":1},5]');
  assert.equal(page.run("lastList().length"), 0);
});

test("one small suggestion, from the rules or from real pairs, and never a sold-out one", () => {
  const page = openPage({ prices: Object.fromEntries(["0-9", "5-0", "6-15", "1-0"].map((id) => [id, [zomato(100)]])) });
  page.set("0-9", "", 1);
  const pick = () => page.run("sheetInside(orderLines())").match(/Goes well with this<\/small><span><strong>([^<]+)/)?.[1];
  assert.equal(pick(), "Ice Cream Sandwich");
  page.run('menu.find((m) => m.id === "5-0").status = "sold_out"');
  assert.equal(pick(), "Cold Coffee");
  page.run('pairIds = [["0-9", "1-0"]]');
  assert.equal(pick(), "Chocolate Factory", "what customers really put together comes first");
  page.run('tickLine("0-9", "", true)');
  assert.equal(pick(), undefined, "not in the middle of copying to Zomato");
  const names = JSON.parse(page.run("JSON.stringify([menu.map((m) => m.name), pairRules.flatMap(([, x]) => x)])"));
  for (const name of names[1]) assert.ok(names[0].includes(name), name + " is on the menu");
});

test("the Help page says where the order is kept and for how long", () => {
  const help = read("app.js");
  assert.match(help, /My order is kept on this phone only, never on our server/);
  assert.match(help, /24 hours after your last change, or when you tap Clear order/);
  assert.doesNotMatch(read("order.js"), /fetch\(|sendJSON|sendBeacon|XMLHttpRequest/, "nothing is sent");
});

test("one switch: Delivery uses Zomato prices, Pickup uses the shop's, and nothing is guessed", () => {
  const page = openPage({ prices: { "0-9": [zomato(219), shop(190)], "0-8": [zomato(219, "2026-11-10"), shop(190)], "0-7": [zomato(219)] } });
  for (const id of ["0-8", "0-7"]) page.set(id, "", 1);
  page.set("0-9", "", 2);
  const sheet = () => page.run("sheetInside(orderLines())");
  assert.equal(page.run("siteMode()"), "delivery", "Delivery is where it starts");
  assert.deepEqual(page.sum(), { count: 4, total: 3 * 219, ...none, noPrice: 1 });
  assert.match(sheet(), /<input type="radio" name="mode-sheet" value="delivery" checked>/);
  assert.match(sheet(), /1 item has no Zomato price right now, so it isn’t in the total\./);
  assert.doesNotMatch(sheet(), /₹190/, "a shop price is never shown as a delivery price");
  page.run('setSiteMode("pickup")');
  assert.deepEqual(page.sum(), { count: 4, total: 3 * 190, ...none, noPrice: 1 });
  assert.match(sheet(), /value="pickup" checked/);
  assert.doesNotMatch(sheet(), /₹219|Zomato’s fees/);
  assert.equal(page.run('priceLabel(menu.find((m) => m.id === "0-9"))'), "Shop ₹190", "the menu follows the same switch");
  assert.equal(openPage({ phone: page.phone }).run("siteMode()"), "pickup", "remembered on this device");
  const before = (mode) => openPage({ phone: new Map([["seakings.order.v1", JSON.stringify({ at: page.clock.now, mode, items: [{ id: "0-9", size: "", qty: 1 }] })]]) });
  assert.equal(before("pickup").run("siteMode()"), "pickup", "the choice saved inside older lists still counts");
  assert.equal(before(undefined).run("siteMode()"), "delivery");
  assert.equal(before("pickup").lines().length, 1);
});

test("Clear order can be undone for 6 seconds", () => {
  const waits = [];
  const page = openPage({ mode: "pickup", prices: { "0-9": [shop(190)] } });
  Object.assign(page.run("globalThis"), { setTimeout: (fn, ms) => waits.push([fn, ms]), clearTimeout() {} });
  page.run("refreshOrder = () => {}");
  page.set("0-9", "", 3);
  page.run('tickLine("0-9", "", true); clearWithUndo()');
  assert.equal(page.lines().length, 0);
  assert.equal(page.phone.has("seakings.order.v1"), false, "really cleared, not hidden");
  assert.match(page.run("sheetInside([])"), /Order cleared\. <button class="under" data-undo>Undo<\/button>/);
  assert.equal(waits.at(-1)[1], 6000);
  page.run("undoClear()");
  assert.deepEqual(page.lines().map((l) => [l.qty, l.ticked]), [[3, true]]);
  assert.equal(page.run("siteMode()"), "pickup");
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
  const page = openPage({ mode: "pickup", prices: { [cassata]: cassataShop } });
  const big = (id) => page.run(`orderControl(menu.find((m) => m.id === "${id}"), true)`);
  assert.match(big("0-9"), /data-big/);
  assert.match(big("0-9"), /<button class="btn" data-step="1"[^>]*aria-label="Add Mango Falooda to my order">Add to my order<\/button>/);
  assert.match(big(cassata), /<button class="btn" data-sizes="3-33"[^>]*>Add to my order<\/button>/, "packs still ask for a size");
  page.set("0-9", "", 1);
  assert.match(big("0-9"), /<b>1<\/b>/);
  Object.assign(page.run("globalThis"), { order: '<a class="btn order" href="z">Order online</a>' });
  const details = read("customer.js").match(/<div class="actions">\$\{orderControl\(m, true\)\}\$\{quietOrder\(\)\}<\/div>/);
  assert.ok(details, "in that order");
  vm.runInContext(read("customer.js"), page.context);
  assert.equal(page.run("quietOrder()"), '<a class="under order" href="z">Order online</a>');
});

test("every Order online button opens My order when there is a list, and one small sheet when there isn't", () => {
  const listeners = [];
  const page = openPage();
  page.run("globalThis").document.addEventListener = (type, fn, capture) => listeners.push([type, fn, capture]);
  vm.runInContext(read("order.js").slice(read("order.js").indexOf("// Every Order online button")), page.context);
  const [type, click, capture] = listeners[0];
  assert.deepEqual([type, capture], ["click", true], "it goes first");
  page.run("var opened = []; openOrder = () => opened.push('list'); openOnline = () => opened.push('sheet')");
  const tap = (order = true) => {
    const e = { target: { closest: (s) => (order && s === "a.order" ? {} : null) }, preventDefault: () => (e.stopped = true), stopPropagation() {} };
    click(e);
    return !!e.stopped;
  };
  assert.equal(tap(), true);
  page.set("0-9", "", 1);
  tap();
  assert.deepEqual([...page.run("opened")], ["sheet", "list"]);
  assert.equal(tap(false), false, "other links are left alone");
  assert.match(read("index.html"), /class="btn order"\s+href="https:\/\/www\.zomato\.com/, "still a real link before the scripts arrive");
  assert.doesNotMatch(read("index.html") + read("app.js") + read("customer.js"), /Order on Zomato/);
  const body = {};
  page.context.sheet = { querySelector: () => body, showModal() {} };
  const open = (settings) => (page.context.testSettings = settings, page.run("shopSettings = testSettings; document.querySelector = () => sheet"), vm.runInContext(read("order.js").match(/function openOnline\(\) \{[\s\S]*?\n\}\n/)[0] + "openOnline()", page.context), body.innerHTML);
  assert.match(open({ zomato_link: "https://www.zomato.com/x" }), /Zomato, for delivery/);
  assert.doesNotMatch(open({ zomato_link: "https://www.zomato.com/x" }), /WhatsApp|Open \d/);
  assert.match(open({ zomato_link: "", whatsapp_number: "919876543210", opening_hours: "10:30 to 22:30" }), /WhatsApp, for pickup and parties[\s\S]*Open 10:30 to 22:30/);
  assert.doesNotMatch(body.innerHTML, /Zomato, for delivery/, "an empty setting hides its button");
  assert.match(read("assistant.js"), /if \(history\.state\?\.assistant\) \{\s*if \(!panel\.open\) show\(\);/, "back from My order returns to an open chat");
});

test("the chat puts a + beside each dessert it suggests", () => {
  const page = openPage({ mode: "pickup", prices: { "0-9": [shop(190)] } });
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
  const page = openPage({ mode: "pickup", prices: { "0-9": [shop(190)] } });
  page.set("0-9", "", 2);
  for (const mode of ["delivery", "pickup"]) {
    page.run(`setSiteMode("${mode}"); pricesChecked = false`);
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
  const page = openPage({ prices: { "0-9": [zomato(248), shop(220)] } });
  page.set("0-9", "", 2);
  const bar = () => page.run("barText(orderSum())[0]");
  assert.equal(bar(), "2 items · ₹496 on Zomato");
  page.run('setSiteMode("pickup")');
  assert.equal(bar(), "2 items · ₹440 at the shop");
  assert.match(read("order.css"), /#orderBar strong,\s*#orderBar small \{\s*white-space: nowrap;/);
});

test("an old Zomato price stays for 30 days, with the day it was checked", () => {
  const page = openPage({ prices: { "0-9": [zomato(248, "2026-12-19")] } });
  const on = (day) => {
    page.clock.now = Date.parse(day + "T10:00:00+05:30");
    page.set("0-9", "", 2); // keeps the list itself from clearing after 24 hours
    return { html: page.run("sheetInside(orderLines())"), total: page.sum().total, menu: page.run('priceLabel(menu.find((m) => m.id === "0-9"))') };
  };
  assert.equal(on("2026-12-25").menu, "Zomato ₹248");
  const old = on("2026-12-26");
  assert.match(old.html, /from prices checked on 19 Dec/);
  assert.equal(old.total, 496, "the total is not blank");
  assert.equal(old.menu, "Zomato ₹248 · checked\u00a0on\u00a019\u00a0Dec", "the menu follows the same rule");
  assert.equal(on("2027-01-18").total, 496, "30 days");
  const gone = on("2027-01-19");
  assert.equal(gone.total, 0);
  assert.equal(gone.menu, "No Zomato price right now");
  assert.doesNotMatch(gone.html, /₹248|checked on/);
});
