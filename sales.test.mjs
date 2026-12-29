import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const scope = vm.createContext({});
for (const file of ["shared", "menu", "guide-menu", "sales"])
  vm.runInContext(fs.readFileSync("public/" + file + ".js", "utf8"), scope);
const { menu, salesRequest, runSalesTool } = vm.runInContext(
  "({menu,salesRequest,runSalesTool})",
  scope,
);
const lines = fs
  .readFileSync("seakings-kattur-zomato-prices-2026-12-19.csv", "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1);
for (const line of lines) {
  const [id, , , , price, options, , date] = line.slice(1, -1).split('","');
  Object.assign(
    menu.find((p) => p.id === id),
    {
      zomatoPrice: Number(price),
      hasOptions: Number(options === "true"),
      priceDate: date,
    },
  );
}
const observed = Date.parse("2026-12-19T00:00:00Z");
function ask(text, products = menu, now = observed) {
  const request = salesRequest(text, products);
  assert.ok(request, text);
  return runSalesTool(request, products, [], now);
}
for (const text of [
  "Three friends, ₹500 budget, two chocolate and one mango",
  "நாங்க 3 பேர் ₹500 பட்ஜெட் இரண்டு சாக்லேட் ஒரு மாம்பழம்",
  "Naanga 3 friends, ₹500 budget. Rendu peruku chocolate, oruthanuku mango venum",
]) {
  test(text, () => {
    const result = ask(text);
    assert.equal(result.tool, "group");
    const products = result.ids.map((id) =>
      menu.find((item) => item.id === id),
    );
    assert.equal(products.length, 3);
    assert.ok(products.slice(0, 2).every((p) => p.name.includes("Choco")));
    assert.match(products[2].name, /Mango/);
    assert.equal(
      result.total,
      products.reduce((n, p) => n + p.zomatoPrice, 0),
    );
    assert.ok(result.total <= 500);
  });
}
for (const text of [
  "mango shake under ₹150",
  "மாம்பழ ஷேக் 150 ரூபாய்",
  "150 kulla mango shake venum",
]) {
  test(text, () => assert.deepEqual([...ask(text).ids], ["6-8"]));
}
test("strict budgets, stale data, unknown options and infeasible totals", () => {
  assert.equal(ask("under ₹124 mango shake").ids.length, 0);
  assert.equal(
    ask("₹500 mango shake", menu, observed + 8 * 86400000).ids.length,
    0,
  );
  assert.equal(ask("Cassata · Family Pack ₹900").ids.length, 0);
  assert.equal(ask("3 friends ₹200").minimum, 288);
  assert.equal(ask("3 people 1 mango 1 chocolate ₹400").tool, "clarify");
});
test("names and requested styles in comparisons", () => {
  for (const q of [
    "Compare Mango Falooda and Vanilla Falooda",
    "மாம்பழ பலூடா வெனிலா பலூடா வித்தியாசம்",
    "Mango Falooda vs Vanilla Falooda",
  ])
    assert.equal(ask(q).ids.length, 2);
  assert.equal(ask("Cloud 9 price").ids[0], "1-5");
  assert.equal(ask("மாம்பழ ஷேக் விலை").ids[0], "6-8");
});
test("alternatives don't offer a sold-out item and label other categories", () => {
  const rows = menu.map((p) =>
    p.id === "0-9" ? { ...p, status: "sold_out" } : p,
  );
  const answer = ask("Mango Falooda", rows);
  assert.equal(answer.tool, "alternative");
  assert.ok(answer.ids.length && !answer.ids.includes("0-9"));
  assert.equal(
    ask("chocolateum vanillavum sentha maari falooda venum").tool,
    "missing",
  );
});

const { channelRequest, shopCatalogue, purchaseChannel } = vm.runInContext(
  "({channelRequest,shopCatalogue,purchaseChannel})",
  scope,
);
const printed = fs
  .readFileSync("printed-menu.csv", "utf8")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line, i) => {
    const [page, variant, name, amount, productId] = line.split(",");
    return {
      page,
      variant,
      name,
      inr: Number(amount),
      productId,
      sku: "shop-" + i,
      observed: "2026-12-19",
    };
  });
const shop = shopCatalogue(menu, printed);
function check(text, channel = "shop") {
  const rows = channel === "zomato" ? menu : shop;
  const plan = channelRequest(text, rows, [], channel);
  const answer = runSalesTool(plan, rows, [], observed);
  return {
    ...answer,
    prices: answer.ids?.map((id) => rows.find((p) => p.id === id).shopPrice),
  };
}
test("all printed rows are distinct and accessible", () => {
  assert.equal(new Set(shop.map((p) => p.id)).size, 201);
  assert.equal(new Set(printed.map((p) => p.page)).size, 16);
  assert.equal(shop.filter((p) => menu.some((m) => m.id === p.id)).length, 85);
});
for (const [q, price] of [
  ["in shop Blueberry Bliss price", 180],
  ["kadai la mango shake evlo", 110],
  ["கடையில் மாம்பழ ஷேக் விலை", 110],
  ["shop Chococino price", 190],
  ["shop Vanilla 500ml price", 230],
  ["shop Cassata 1 litre price", 900],
  ["shop chocolate milkshake with float price", 150],
  ["shop lime juice price", 40],
  ["shop Mango Falooda price", 190],
  ["shop vanilla scoop price", 80],
])
  test(q, () => {
    assert.equal(purchaseChannel(q), "shop");
    assert.deepEqual([...check(q).prices], [price]);
  });
test("budget and channel isolation", () => {
  assert.equal(check("3 friends ₹550 Blueberry Bliss").total, 540);
  assert.equal(check("3 friends ₹550 Blueberry Bliss", "zomato").minimum, 630);
  assert.equal(check("மாம்பழ ஷேக் 120 ரூபாய்").prices[0], 110);
  assert.equal(check("mango shake ₹120", "zomato").ids.length, 0);
  assert.equal(check("3 friends ₹200").minimum, 240);
  assert.equal(check("shop Vanilla Falooda price").tool, "noMatch");
  assert.equal(check("shop Vanilla 250ml price").tool, "noMatch");
  assert.equal(purchaseChannel("Zomato la evlo", "shop"), "zomato");
  assert.equal(purchaseChannel("shop vs zomato"), "both");
});

test("shop vs delivery wording keeps the group and its total", () => {
  assert.equal(
    check("3 friends ₹550 Blueberry Bliss shop vs Zomato", "both").total,
    540,
  );
  assert.equal(check("3 Blueberry Bliss for ₹550 at the shop").total, 540);
  assert.equal(check("shop vs Zomato Blueberry Bliss", "both").prices[0], 180);
  assert.equal(check("Zomato lime juice price", "zomato").tool, "noMatch");
});
test("strict group threshold preserves the displayed budget",()=>{
 const result=check("2 strawberry faloodas under ₹450","both");
 assert.equal(result.total,440);
 assert.equal(result.budget,450);
 assert.equal(check("2 strawberry faloodas under ₹440","both").tool,"over");
});
