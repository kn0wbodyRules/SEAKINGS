import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

function openChat(soldOut = "") {
  const context = vm.createContext({ soldOut });
  for (const name of [
    "shared",
    "menu",
    "guide-menu",
    "guide-memory",
    "sales",
    "guide-chat",
  ])
    vm.runInContext(
      fs.readFileSync(
        new URL("./public/" + name + ".js", import.meta.url),
        "utf8",
      ),
      context,
    );
  return vm.runInContext(
    'q=>{const catalog=menu.map(p=>p.name===soldOut?{...p,status:"sold_out"}:p);const answer=tasteReply(q,catalog,recentGuideItems);return {answer,pick:recentGuideItems[0]?.name,lang:chatLanguage}}',
    context,
  );
}

test("screenshot sequence asks about taste without pushing a list", () => {
  const ask = openChat();
  for (const q of [
    "hi",
    "s",
    "ice creams",
    "why didnt you ask me what oi would like?",
    "?",
    "hey",
    "dont reply back the sam emenu",
  ]) {
    const { answer, pick } = ask(q);
    assert.match(answer, /\?/);
    assert.equal(pick, undefined);
  }
  assert.equal(ask("mango").pick, "Mango");
});
for (const [lang, first, category, fruit, why, swap, price] of [
  [
    "en",
    "hi",
    "falooda",
    "mango",
    "why",
    "not mango, chocolate",
    "how much is it?",
  ],
  [
    "ta",
    "வணக்கம்",
    "பலூடா வேணும்",
    "மாம்பழம்",
    "ஏன்",
    "மாம்பழம் வேண்டாம் சாக்லேட்",
    "விலை என்ன",
  ],
  [
    "mix",
    "vanakkam",
    "falooda venum",
    "mango",
    "yen",
    "mango vendam chocolate venum",
    "evlo",
  ],
]) {
  test(lang + " keeps format through a correction and defers prices", () => {
    const ask = openChat();
    assert.equal(ask(first).lang, lang);
    assert.match(ask(category).answer, /\?/);
    const result = ask(fruit);
    assert.equal(result.lang, lang);
    assert.equal(result.pick, "Mango Falooda");
    assert.match(ask(why).answer, /mango/i);
    assert.equal(ask(swap).pick, "Chocolate Falooda");
    assert.equal(ask(price).answer, null);
  });
}
test("independent conversations, rejection and sold out filtering", () => {
  const a = openChat(),
    b = openChat("Mango Falooda");
  a("milkshake");
  b("falooda");
  assert.equal(a("mango").pick, "Mango Milkshake");
  assert.notEqual(b("mango").pick, "Mango Falooda");
  assert.equal(a("no mango").pick, undefined);
  assert.equal(a("chocolate").pick, "Chocolate Milkshake");
  assert.notEqual(a("something else").pick, "Chocolate Milkshake");
});
test("defer safety, private data, budgets and explicit combinations", () => {
  const ask = openChat();
  for (const q of [
    "milk allergy ice creams",
    "my phone 1234567890",
    "mango under ₹100",
    "vanilla chocolate falooda",
    "சாக்லேட் முட்டை",
    "muttai iruka",
  ])
    assert.equal(ask(q).answer, null);
});
