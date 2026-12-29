// Budget maker and party planner. The sums are in small functions with no page in them, so they can be tested alone.
// Budget, nuts and sold out are strict: shuffling can never break them.

// ---------- What can be suggested ----------
// Desserts whose name or known scoops usually mean nuts. We can't see every ingredient, so this is never "nut-free".
const nutWords = /nut|badam|pista|almond|cashew|praline|rocky road|butterscotch|crunch|golden galaxy|cassata/i;
const mayHaveNuts = (m) => nutWords.test([m.name, ...(guideCombinations.get(m.name) ?? [])].join(" "));
const nutNote = "We left out names that usually mean nuts, but any dessert can contain traces. If someone has an allergy, ask the shop before you order.";
// How many it serves, only where the seller's own words say so. 500 ml and 1 L don't.
const servesOf = (m, size) => Number((size + " " + m.name).match(/Serves (\d+)|(\d+) servings|(\d+) Pack\b/)?.slice(1).find(Boolean)) || (isPack(m) ? 0 : 1);
function choices({ noNuts = false } = {}) {
  return menu
    .filter((m) => m.status !== "sold_out" && !(noNuts && mayHaveNuts(m)))
    .flatMap((m) => (sizesOf(m).length ? sizesOf(m) : [""]).map((size) => ({ id: m.id, m, size, inr: priceOf(m, size)?.inr, serves: servesOf(m, size) })))
    .filter((x) => x.inr && x.serves);
}
const costOf = (items) => items.reduce((n, x) => n + x.inr * x.qty, 0);
function mix(list, random) {
  const cards = [...list];
  for (let i = cards.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [cards[i], cards[k]] = [cards[k], cards[i]];
  }
  return cards;
}
// Same dessert twice becomes one line with an amount.
const together = (items) => [...items.reduce((all, x) => all.set(x.id + x.size, { ...x, qty: (all.get(x.id + x.size)?.qty ?? 0) + (x.qty ?? 1) }), new Map()).values()];

// ---------- Budget maker: three ready combos, one dessert each ----------
function budgetCombos(budget, people, options = {}, random = Math.random) {
  const all = choices(options).filter((x) => x.serves === 1).sort((a, b) => a.inr - b.inr);
  if (!all.length) return { combos: [], least: 0 };
  const cheapest = all[0].inr;
  if (cheapest * people > budget) return { combos: [], least: cheapest * people };
  const combos = [], used = new Set();
  for (let turn = 0; turn < 60 && combos.length < 3; turn++) {
    const cards = mix(all, random), picked = [];
    let left = budget;
    for (let i = 0; i < people; i++) {
      const others = people - i - 1, most = left - cheapest * others, fair = left / (others + 1);
      const fits = cards.filter((x) => x.inr <= most && !picked.includes(x));
      const pool = fits.length ? fits : cards.filter((x) => x.inr <= most);
      // Close to an equal share, a kind not in this combo yet, and nothing from the other combos.
      const score = (x) => Math.abs(x.inr - fair * 0.92) / fair + (x.inr > fair ? 0.3 : 0) + (picked.some((p) => p.m.c === x.m.c) ? 0.35 : 0) + (used.has(x.id) ? 1 : 0);
      const best = pool.slice(0, 24).sort((a, b) => score(a) - score(b))[0];
      picked.push(best);
      left -= best.inr;
    }
    const items = together(picked), key = items.map((x) => x.id).sort().join();
    if (combos.some((c) => c.key === key)) continue;
    picked.forEach((x) => used.add(x.id));
    combos.push({ key, items, total: costOf(items) });
  }
  return { combos: combos.filter((c) => c.total <= budget), least: cheapest * people };
}

// ---------- Party planner: enough for everyone, inside the budget ----------
function partyList(people, budget, options = {}, random = Math.random) {
  const all = choices(options).sort((a, b) => a.inr / a.serves - b.inr / b.serves);
  if (!all.length) return { items: [], least: 0 };
  const fill = (pool) => {
    const items = [];
    let left = people;
    for (let i = 0; left > 0 && i < 400; i++) {
      // The last few guests get something small, not another big tub, when there is something small to give.
      const small = left < 4 ? pool.filter((x) => x.serves <= left) : [];
      const x = (small.length ? small : pool)[i % (small.length || pool.length)];
      const line = items.find((y) => y.id === x.id && y.size === x.size);
      if (line?.qty >= 20) {
        if (pool.every((p) => items.find((y) => y.id === p.id && y.size === p.size)?.qty >= 20)) return null;
        continue;
      }
      if (line) line.qty++;
      else items.push({ ...x, qty: 1 });
      left -= x.serves;
    }
    return left > 0 ? null : items;
  };
  const cheapest = fill(all.slice(0, Math.max(1, Math.ceil(people / 80)))), least = cheapest ? costOf(cheapest) : Infinity;
  const each = budget / people, kinds = Math.min(6, Math.max(2, Math.ceil(people / 8)));
  const affordable = all.filter((x) => x.inr / x.serves <= each);
  // Big packs first for a crowd: fewer things to carry and to copy.
  const big = affordable.filter((x) => x.serves > 1), pool = people >= 8 && big.length >= 2 ? big : affordable;
  for (let turn = 0; turn < 80 && pool.length; turn++) {
    const items = fill(mix(pool, random).slice(0, turn < 60 ? kinds : 2));
    if (items && costOf(items) <= budget) return { items, total: costOf(items), least };
  }
  return least <= budget ? { items: cheapest, total: least, least } : { items: [], least };
}

// ---------- The page ----------
let planned = {}; // what is on screen now, so a tap adds exactly that
const listed = (items) => items.map((x) => `<li><a href="#item/${x.id}">${x.m.name}</a><span>${x.size ? x.size + " · " : ""}${x.qty > 1 ? x.qty + " × " : ""}₹${x.inr}</span></li>`).join("");
const planPage = () => `<section class="page plan"><div class="k">Made for your budget</div><h1>What can we get?</h1>${modeBar("plan")}
  <form id="budgetForm"><h2>A treat for a few</h2><div class="fields"><label>Budget, in rupees<input name="budget" type="number" inputmode="numeric" min="30" max="20000" value="300" required></label><label>People<input name="people" type="number" inputmode="numeric" min="1" max="10" value="2" required></label></div>
  <label class="check"><input type="checkbox" name="nuts"> Leave out nuts</label><button class="btn">Show me 3 combos</button></form><div id="budgetOut" data-via="budget" role="status"></div>
  <form id="partyForm"><h2>A party</h2><div class="fields"><label>People<input name="people" type="number" inputmode="numeric" min="4" max="200" value="20" required></label><label>Budget, in rupees<input name="budget" type="number" inputmode="numeric" min="100" max="100000" value="2000" required></label><label>Date<input name="date" type="date"></label></div>
  <label class="check"><input type="checkbox" name="nuts"> Leave out nuts</label><button class="btn">Plan my party</button></form><div id="partyOut" data-via="party" role="status"></div></section>`;
const askLess = (least, what) => (least && Number.isFinite(least) ? `<p>That’s a little tight. ${what} starts at ₹${least} with today’s prices.</p>` : "<p>We don’t have enough prices to work this out right now. Try the other one of Delivery and Pickup, or call the shop.</p>");
function drawBudget(again) {
  const form = $("#budgetForm"), out = $("#budgetOut"), f = new FormData(form);
  const budget = Number(f.get("budget")), people = Number(f.get("people")), noNuts = f.has("nuts");
  const { combos, least } = budgetCombos(budget, people, { noNuts });
  planned.budget = combos;
  if (!again) {
    countAction("use_budget");
    countAction("budget_" + (budget < 200 ? "under_200" : budget < 400 ? "200_400" : budget <= 800 ? "400_800" : "over_800"));
  }
  out.innerHTML = combos.length
    ? `<div class="combos">${combos.map((c, i) => `<article><h3>₹${c.total}</h3><p>${budget - c.total ? "₹" + (budget - c.total) + " left over" : "Exactly your budget"}</p><ul>${listed(c.items)}</ul><button class="btn dark" data-add-combo="${i}">Add all to My order</button></article>`).join("")}</div>${noNuts ? `<p class="small">${nutNote}</p>` : ""}<button class="under" data-more-combos>Show me 3 more</button>`
    : askLess(least, people === 1 ? "One dessert" : "One dessert each for " + people);
}
function drawParty() {
  const f = new FormData($("#partyForm")), out = $("#partyOut");
  const people = Number(f.get("people")), budget = Number(f.get("budget")), noNuts = f.has("nuts"), date = f.get("date");
  const plan = partyList(people, budget, { noNuts });
  planned.party = { ...plan, people, budget, date };
  countAction("use_party");
  const day = date ? new Date(date + "T12:00:00").toLocaleDateString("en-IN", { dateStyle: "long" }) : "";
  const text = ["Hi Seakings! I’m planning a party" + (day ? " on " + day : "") + ".", "People: " + people, "Budget: ₹" + budget, ...(noNuts ? ["Please help us avoid nuts."] : []), "Our idea:", ...plan.items.map((x) => x.qty + " × " + x.m.name + (x.size ? ", " + x.size : "")), "Could you tell me what’s possible? Thank you!"].join("\n");
  out.innerHTML = plan.items.length
    ? `<article><h3>₹${plan.total} for ${people}</h3><p>About ₹${Math.ceil(plan.total / people)} each${day ? ", for " + day : ""}. ${siteMode() === "pickup" ? "Shop" : "Zomato"} prices, before any fees.</p><ul>${listed(plan.items)}</ul>${noNuts ? `<p class="small">${nutNote}</p>` : ""}
    <div class="actions"><button class="btn dark" data-add-party>Add all to My order</button>${whatsapp() ? `<a class="btn outline" href="${whatsapp(text)}" target="_blank" rel="noopener" data-party-chat>Ask on WhatsApp ${icon("out")}</a>` : ""}<button class="under" data-party-again>Try another mix</button></div><p class="small">For a big order, talk to the shop a few days before. ${link("party", "Send an enquiry", "")}</p></article>`
    : askLess(plan.least, "Something for " + people + " people");
}
function openPlan() {
  main.innerHTML = planPage();
  planned = {};
  const today = new Date();
  today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
  $("#partyForm [type=date]").min = today.toISOString().slice(0, 10);
  for (const [form, draw] of [["#budgetForm", drawBudget], ["#partyForm", drawParty]])
    $(form).onsubmit = (e) => {
      e.preventDefault();
      draw();
      $(form).nextElementSibling.scrollIntoView({ behavior: reduced.matches ? "instant" : "smooth", block: "nearest" });
    };
}
// New prices, or a switch between Delivery and Pickup: work it out again, so a total on screen is never an old one.
document.addEventListener("prices", () => {
  if (planned.budget && $("#budgetOut")) drawBudget(true);
  if (planned.party && $("#partyOut")) drawParty();
});
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-add-combo],[data-more-combos],[data-add-party],[data-party-again],[data-party-chat]");
  if (!b) return;
  if (b.hasAttribute("data-more-combos")) return drawBudget(true);
  if (b.hasAttribute("data-party-again")) return drawParty();
  if (b.hasAttribute("data-party-chat")) return countAction("whatsapp");
  const party = b.hasAttribute("data-add-party");
  addMany(party ? planned.party.items : planned.budget[b.dataset.addCombo].items, party ? "party" : "budget");
  openOrder();
});
