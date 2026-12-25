const privateText =
  /@|(?:\d[\s()+.-]*){6}|https?:|www\.|\b(?:my address|my phone)\b|[\x00-\x1f]/i;
const dietaryQuestion =
  /allerg|alerg|intoleran|ingredient|safe\b|(?<![a-z])(?:pea|wal|hazel|chest|ground)?nuts?\b|lactose|gluten|diabet|pregnan|milk protein|ஒவ்வாம|அலர்ஜ|முட்டை|muttai|othuk/i;

// Answered, but not written down.
const healthMessage =
  /\b(?:fever|asthma|wheez\w*|cough\w*|sore throat|throat pain|tonsil\w*|sinus|migraine|headache|stomach ache|stomach pain|vomit\w*|ulcer|rash|rashes|cancer|chemo|surgery|operation|hospital|doctor|medicine|tablets?|blood pressure|heart (?:patient|problem|attack)|sugar patient|thyroid|cholesterol|disease|illness|sick|unwell|depress\w*|kaa?ch+al|irumal|sali pidi\w*|udambu sari\w*|noi)\b|காய்ச்சல்|இருமல்|சளி|நோய்|மருந்து|உடம்பு சரி|ஆஸ்துமா|வயிற்று வலி/i;

function responseLanguage(text) {
  if (/[\u0b80-\u0bff]/.test(text)) return "colloquial Tamil in Tamil script";
  if (
    /\b(?:evlo|evalo|kulla|peru|kadai|eppo|enga|vaang\w*|romba|iruk\w*|venum|saap\w*|edh\w*|pann\w*|enna|enaku|enakku|soll\w*|ah|la|vera|illa|epdi|vanakkam|konjam|pola|adhu|adhe|nalla|pidik\w*|theriy\w*)\b/i.test(
      text,
    )
  )
    return "casual Trichy Tanglish (Tamil written using English letters only)";
  return "the customer's language, English for English messages";
}

// Give the model a shortlist for elliptical follow-ups; keep the rest of the
// catalogue visible so a correction can switch both category and flavour.
function conversationFocus(history, message, products) {
  let format,
    flavours = [];
  for (const line of [...history.map((turn) => turn[0]), message]) {
    const t = guideText(line);
    const types = guideKeys(guideFormats, t);
    const neg =
      /\b(?:no|not|avoid|without|venam|vendam|don't like)\b|வேண்டாம்|வேணாம்/.test(
        t,
      );
    if (types.length === 1 && !neg) format = types[0];
    else if (!types.length && /ice[ -]?cream|ஐஸ்கிரீம்/.test(t)) format = "3";
    const parts = t.split(/,| but | instead of |vendam|venam|வேண்டாம்|வேணாம்/);
    const next = guideKeys(guideFlavours, neg ? parts.at(-1) : t);
    if (neg || next.length) flavours = neg && parts.length === 1 ? [] : next;
  }
  if (!flavours.length) return;
  const matching = products.filter((p) => saleMatches(p, flavours, format));
  const exact =
    format === "3" &&
    flavours.length === 1 &&
    matching.find((p) => guideText(p.name) === flavours[0]);
  return {
    format,
    flavours,
    matches: exact ? [exact.id] : matching.slice(0, 6).map((p) => p.id),
  };
}

function dialoguePrompt(message, products, context, memory = {}) {
  const rows = products.map(({ id, name }) => {
    const flavours = guideCombinations.get(name);
    return id + " " + name + (flavours ? " (" + flavours.join(", ") + ")" : "");
  });
  return [
    "You're Ask Seakings, the ice cream buddy at Seakings near Montfort School, Kattur, Trichy. You know this menu by heart and you enjoy helping people pick. Speak in " +
      responseLanguage(message) +
      ". For a one-word reply follow the conversation language. Mirror their tone without forcing slang. For Tamil use Tamil script only except for product IDs. Never mix in Hindi.",
    "Talk like a friendly person at the counter, not a form. Answer what they actually said first, in one to four short sentences (two or three is usual). Understand shorthand, typos, jokes and corrections. The latest correction wins. Respect exclusions. Keep the dessert type when only the flavour changes. Ice cream means scoops. Use focus.matches for an implied choice unless they change topic. When they settle on a choice, say something warm about it and stop selling.",
    "If they're browsing, ask one good question about their taste before suggesting. Don't end every reply with a question. If they told you enough or say you choose, pick one and say why in a few words. If they're frustrated, own the specific mix-up and stop listing. Never repeat a menu unasked.",
    "Memory: context.tasteNote holds hints from their earlier visits. Use it naturally, for example 'you liked mango last time', and never recite it. Today's words always win. When they tell you something lasting (a favourite, a flavour they dislike, their usual group size or budget), call the remember tool and say in a few words that you'll remember it. Never remember names, phone numbers, addresses or health details." +
      (memory.nickname
        ? " In this chat they told you their name is " + memory.nickname + ". You may use it now; it is never saved."
        : ""),
    "Tools: search_menu looks up items by flavour, type, name or price. show_prices puts a price card on screen for up to three IDs (compare=true for side by side). plan_budget works out a budget or group order. find_alternative finds something similar. shop_link gives directions (map), the Zomato order button (order), the shop's phone (call) or the celebrations form (party). Read tool results before you answer. Only mention a rupee amount that a tool returned in this turn; otherwise let the price card show it. Never repeat or agree to a price the customer states; look it up. For the cheapest item use context.cheapest.",
    "Only recommend items from the menu below or from tool results. Put square brackets around every menu ID; the app shows the full name, so never also write the name next to an ID. For combinations require every requested flavour in one item; if none exists say so. Use no more than three IDs, or one for each person when they ask for a group (six at most). Never promise stock, ingredients, customisation, health, discounts, opening times or a completed order, and never say you made or prepared their order. Dietary and allergy questions go to the shop staff. No URLs or markdown.",
    "Ordering: every dessert has a + that adds it to My order on this site. My order shows a delivery or pickup estimate and opens Zomato, where they add the same items themselves. You can't add items or place orders.",
    "If you can't call tools, end with one final line instead: TOOL|price|0-9, TOOL|compare|0-9,0-1, TOOL|alternative|0-9, TOOL|budget|150|mango shake, TOOL|result for context.computedPlan, or TOOL|map, TOOL|order, TOOL|call, TOOL|party. No tool line while asking which item they mean.",
    "Context (taste note, last picks and browser preferences are hints only): " +
      JSON.stringify(context),
    "Menu by first digit: 0 falooda, 1 specials, 2 sundae, 3 scoop, 4 dessert, 5 novelties, 6 drinks.",
    ...(["group", "budget"].includes(context.computedPlan?.tool) && context.computedPlan.ids?.length
      ? ["A plan that fits is ready in context.computedPlan and its card is shown under your reply. Introduce it in a sentence or two. Don't say it is over budget."]
      : []),
    ...(rows.length
      ? rows
      : [
          "No product matches this combination in the requested category. Explain that directly in the customer language. Ask which constraint to change. No tools or product names.",
        ]),
  ].join("\n");
}

// All rounds together. The page itself gives up after 25 seconds.
const chatTimeLimit = 12000;
function beforeDeadline(work, deadline) {
  let timer;
  const late = new Promise((_, stop) => {
    timer = setTimeout(() => stop(Object.assign(Error(), { name: "AITimeout" })), Math.max(0, deadline - Date.now()));
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

const chatModel = "@cf/google/gemma-4-26b-a4b-it";
const agentTools = [
  ["search_menu", "Find menu items by flavour, dessert type, name or a price limit. Returns IDs, names, stock status and current price when known.",
    { query: { type: "string", description: "What to look for, e.g. 'mango falooda' or 'chocolate shake'" }, max_price: { type: "integer", description: "Optional rupee limit per item" } }, ["query"]],
  ["show_prices", "Show the customer a price card for up to three menu IDs. Use compare=true to put two or three side by side.",
    { ids: { type: "array", items: { type: "string" } }, compare: { type: "boolean" } }, ["ids"]],
  ["plan_budget", "Work out what fits a budget, for one person or a group. Shows the plan on screen and returns it.",
    { budget: { type: "integer", description: "Total rupees" }, people: { type: "integer" }, wants: { type: "string", description: "Flavours or dessert types they asked for" } }, ["budget"]],
  ["find_alternative", "Find up to three items similar to one menu ID and show them.",
    { id: { type: "string" } }, ["id"]],
  ["shop_link", "Give the customer a button: map (directions), order (Zomato), call (shop phone) or party (celebration form).",
    { kind: { type: "string", enum: ["map", "order", "call", "party"] } }, ["kind"]],
  ["remember", "Save a lasting taste for their next visit: favourite flavours, flavours to avoid, usual group size or budget. Never names or contact details.",
    { likes: { type: "array", items: { type: "string" } }, avoid: { type: "array", items: { type: "string" } }, group_size: { type: "integer" }, budget: { type: "integer" } }, []],
].map(([name, description, properties, required]) => ({
  type: "function",
  function: { name, description, parameters: { type: "object", properties, required } },
}));

function readToolCalls(result) {
  const calls = result?.choices?.[0]?.message?.tool_calls ?? result?.tool_calls ?? [];
  if (!Array.isArray(calls)) return [];
  return calls
    .flatMap((call, i) => {
      const fn = call?.function ?? call ?? {};
      // Gemma sometimes glues several requests together: {"query":"a"}{"query":"b"}
      const parts = typeof fn.arguments === "string" ? fn.arguments.split(/(?<=\})\s*(?=\{)/) : [fn.arguments ?? {}];
      return parts.map((args, part) => {
        if (typeof args === "string") {
          try {
            args = JSON.parse(args);
          } catch {
            args = {};
          }
        }
        return {
          id: String(call?.id ?? "call_" + i) + (part ? "_" + part : ""),
          name: String(fn.name ?? ""),
          args: args && typeof args === "object" && !Array.isArray(args) ? args : {},
        };
      });
    })
    .filter((c) => c.name)
    .slice(0, 4);
}
const modelText = (result) =>
  String(result?.choices?.[0]?.message?.content ?? result?.response ?? "")
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    // Gemma's own marks. Everything before <channel|> is private thinking.
    .replace(/^[\s\S]*<channel\|>/, "")
    .replaceAll('<|"|>', '"')
    .replace(/<\|?(?:tool_call|tool_response|turn|channel|think)\|?>/g, "")
    .trim();

function itemPrice(p) {
  return fixedPrice(p) ? (p.shopPrice ?? p.zomatoPrice) : null;
}

// Each tool returns small plain data for the model and may set what the screen shows.
function runAgentTool(call, ctx) {
  const { products, catalog, listed, channel, preferences, state } = ctx;
  const find = (id) => products.find((p) => p.id === String(id).trim());
  const describe = (p) => {
    const price = itemPrice(p);
    if (price) state.prices.add(price);
    state.toolIds.add(p.id);
    return { id: p.id, name: p.name, status: p.status, price };
  };
  const a = call.args;
  if (call.name === "search_menu") {
    const q = guideText(String(a.query ?? "")).slice(0, 80);
    const flavours = guideKeys(guideFlavours, q);
    const format =
      guideKeys(guideFormats, q)[0] ?? (/ice[ -]?cream|ஐஸ்/.test(q) ? "3" : null);
    const named = namedProducts(q, products);
    let hits = named.length
      ? named
      : flavours.length || format
        ? products.filter((p) => saleMatches(p, flavours, format))
        : products.filter((p) => q && guideText(p.name).includes(q));
    const max = Number(a.max_price);
    if (max > 0) hits = hits.filter((p) => itemPrice(p) && itemPrice(p) <= max);
    return { items: hits.slice(0, 8).map(describe), more: Math.max(0, hits.length - 8) };
  }
  if (call.name === "show_prices") {
    const ids = Array.isArray(a.ids) ? a.ids.slice(0, 3) : [];
    const items = ids.map(find);
    if (!items.length || items.some((p) => !p)) throw Error("Use menu IDs from the list");
    const tool = a.compare && items.length > 1 ? "compare" : "price";
    state.sales = runSalesTool({ tool, items }, catalog, preferences);
    return { shown: true, items: items.map(describe) };
  }
  if (call.name === "plan_budget") {
    const budget = Math.round(Number(a.budget));
    if (!(budget >= 10 && budget <= 100000)) throw Error("Ask for the budget in rupees");
    const people = Math.round(Number(a.people));
    const text =
      "₹" + budget + " " + (people > 1 ? people + " friends " : "") + String(a.wants ?? "").slice(0, 70);
    let request = channelRequest(text, listed, [], channel);
    if ((!request || request.tool === "clarify") && people > 1 && people <= 12) {
      // Fewer favourites than people: one each for those named, and anything that fits for the rest.
      const group = channelRequest("₹" + budget + " " + people + " friends", listed, [], channel);
      const wants = guideKeys(guideFlavours, guideText(String(a.wants ?? ""))).slice(0, people);
      if (group?.tool === "group")
        request = { ...group, guests: Array.from({ length: people }, (_, i) => (wants[i] ? [wants[i]] : [])) };
    }
    if (!request || !["budget", "group"].includes(request.tool))
      return { planned: false, hint: "Ask which flavours or dessert type they want" };
    const plan = runSalesTool(request, catalog, preferences);
    state.said.add(budget);
    if (plan.total) state.prices.add(plan.total);
    if (plan.minimum) state.prices.add(plan.minimum);
    if (!plan.ids?.length) return { planned: false, result: plan.tool, minimum: plan.minimum };
    state.sales = plan;
    return { planned: true, total: plan.total, items: plan.ids.map(find).filter(Boolean).map(describe) };
  }
  if (call.name === "find_alternative") {
    const base = find(a.id ?? "");
    if (!base) throw Error("Use a menu ID from the list");
    const plan = runSalesTool({ tool: "alternative", items: [base] }, catalog, preferences);
    state.sales = plan;
    return { items: (plan.ids || []).map(find).filter(Boolean).map(describe) };
  }
  if (call.name === "shop_link") {
    if (!["map", "order", "call", "party"].includes(a.kind)) throw Error("Unknown link");
    state.action = a.kind;
    return { shown: a.kind };
  }
  if (call.name === "remember") {
    const flavourList = (v) =>
      (Array.isArray(v) ? v : [])
        .slice(0, 6)
        .flatMap((f) => guideKeys(guideFlavours, guideText(String(f))));
    const saved = (state.remember ??= {});
    const likes = flavourList(a.likes),
      avoid = flavourList(a.avoid);
    if (likes.length) saved.likes = [...new Set([...(saved.likes || []), ...likes])];
    if (avoid.length) saved.avoid = [...new Set([...(saved.avoid || []), ...avoid])];
    const group = Math.round(Number(a.group_size));
    if (group >= 2 && group <= 30) saved.group = group;
    const budget = Math.round(Number(a.budget));
    if (budget >= 20 && budget <= 5000) saved.budget = budget;
    return { saved: true, note: "Say briefly that you'll remember it." };
  }
  throw Error("Unknown tool");
}

// Sometimes the model writes a tool call as words, like shop_link{kind: "call"}. Run it if it
// can be read, and take it out of the sentence either way. checkReply rejects any that are left.
const toolNames = "(?:search_menu|show_prices|plan_budget|find_alternative|shop_link|remember)";
const writtenTool = new RegExp("(?:\\bcall:)?\\b(" + toolNames + ")\\s*(?:\\(\\s*\\{?|\\{)([^{}()]*)(?:\\}?\\s*\\)|\\})", "g");
function readWrittenTools(text) {
  return [...text.matchAll(writtenTool)].flatMap(([, name, inside], i) => {
    try {
      const json = inside
        .replaceAll("'", '"')
        .replace(/(^|,)\s*"?(\w+)"?\s*[:=]/g, '$1"$2":');
      return [{ id: "written_" + i, name, args: JSON.parse("{" + json + "}") }];
    } catch {
      return []; // Not readable, so it only gets removed.
    }
  });
}
function runWrittenTools(text, ctx) {
  for (const call of readWrittenTools(text)) {
    try {
      runAgentTool(call, ctx);
    } catch {
      // A bad request changes nothing on screen.
    }
  }
  return text
    .replace(writtenTool, "")
    .replace(/<\/?tool_call>/g, "")
    .trim();
}

// Keep good replies. Only reject what would mislead: made-up prices, unknown or
// sold-out items, links, HTML and promises about stock or orders.
// Prices the customer could really pay for one item: shop, Zomato or both.
const itemPrices = (p) => [itemPrice(p), p.delivery, fixedPrice(p) ? p.zomatoPrice : null].filter((n) => n > 0);
const wantsCheapest = /cheap|lowest|least expensive|low price|kammi|kuraiv|kuranja|மலிவ|குறைந்த|கம்மி/i;
function cheapestItems(products, formats) {
  return products
    .filter((p) => !p.pack && p.variant !== "extra" && itemPrice(p) && (!formats.length || formats.includes(p.kind ?? p.id.split("-")[0])))
    .sort((a, b) => itemPrice(a) - itemPrice(b));
}

// Every rupee amount must be true. "verified" came from the menu, a tool or a plan. "said" is what the
// customer typed: fine as their budget, never as a price.
function pricesAreTrue(text, { products, verified, said, formats, message }) {
  const counts = new Set([...salesNumbers(guideText(message + " " + text)).matchAll(/(?<!\d)\d{1,2}(?!\d)/g)].map((m) => Number(m[0])));
  for (const sentence of text.split(/[!?।\n]+|\.(?=\s+\D)/)) {
    const prose = sentence.replace(/\[(?:\d+-\d+|shop-[a-z0-9-]{1,80})\]/g, (id) => "#".repeat(id.length));
    const amounts = [
      ...prose.matchAll(/(?:₹|\brs\.?|\binr)\s*(\d[\d,]*)|(\d[\d,]*)\s*(?:₹|\brs\b|rupees?|ரூபா)|(?:\bcosts?|\bpriced? (?:at|is)|விலை)\s+(?:only |just )?(\d[\d,]*)/gi),
    ].map((m) => ({ n: Number((m[1] ?? m[2] ?? m[3]).replaceAll(",", "")), before: prose.slice(0, m.index), after: prose.slice(m.index + m[0].length) }));
    const lowest = /\bstart(?:s|ing)?\s+(?:at|from)|cheapest|lowest/i.test(prose);
    if (!amounts.length && !lowest) continue;
    const items = [
      ...[...sentence.matchAll(/\[(\d+-\d+|shop-[a-z0-9-]{1,80})\]/g)].map((m) => products.find((p) => p.id === m[1])),
      ...namedProducts(guideText(prose), products.filter((p) => p.name.includes(" "))),
    ].filter(Boolean);
    const isBudget = ({ before, after }) =>
      /\b(?:under|within|below|budget(?: of| is)?|up ?to|around|your|for)\s*$/i.test(before) ||
      /^\s*(?:budget|kulla|க்குள்|பட்ஜெட்|or less|limit|to spend)/i.test(after);
    const kinds = guideKeys(guideFormats, guideText(prose));
    if (lowest && items.length) {
      // "The cheapest is [0-9]" has to be true even without a number.
      const least = cheapestItems(products, kinds.length ? kinds : formats)[0];
      if (!least || !items.every((p) => itemPrices(p).includes(itemPrice(least)))) return false;
    }
    for (const amount of amounts) {
      const { n } = amount;
      if (said.has(n) && isBudget(amount)) {
        // "[0-9] is under ₹50" is only true if it is.
        if (items.some((p) => !itemPrices(p).some((x) => x <= n))) return false;
        continue;
      }
      if (lowest) {
        const least = cheapestItems(products, kinds.length ? kinds : formats)[0];
        if (!least || itemPrice(least) !== n) return false;
        continue;
      }
      if (items.some((p) => itemPrices(p).includes(n))) continue;
      // "Two of them come to ₹380": right only if that many were mentioned.
      if (items.length === 1 && itemPrices(items[0]).some((x) => n % x === 0 && counts.has(n / x))) continue;
      if (!verified.has(n)) return false;
      const alone = items.length === 1 && amounts.filter((a) => !isBudget(a)).length === 1;
      if (alone && itemPrices(items[0]).length && !itemPrices(items[0]).some((x) => n % x === 0)) return false;
    }
  }
  return true;
}

const forGroup = /\b(?:friends?|family|people|persons?|peru|kids|of us|wife|husband|son|daughter|grandma|grandpa|mom|dad|naanga|group)\b|பேர்|குடும்ப|நாங்க/i;
// Returns the clean reply, or the reason it can't be shown. The reason is logged, the words never are.
function checkReply(raw, { candidates, products, priceFacts, cut, mostItems }) {
  let text = raw.replace(/\*\*|__|`/g, "").replace(/^[ \t]*[*•-][ \t]+/gm, "")
    // Tables: drop the heading and its line of dashes, and turn each row into "item: price".
    .replace(/^[ \t]*\|.*\|[ \t]*\n[ \t]*\|[ :|-]+\|[ \t]*(?:\n|$)/gm, "")
    .replace(/^[ \t]*\|[ \t]*(.*?)[ \t]*\|[ \t]*$/gm, (_, row) => row.split(/\s*\|\s*/).filter(Boolean).join(": "))
    .trim();
  if (cut) {
    const end = Math.max(...[".", "!", "?", "।"].map((c) => text.lastIndexOf(c)));
    text = end > 20 ? text.slice(0, end + 1) : "";
  }
  text = text.replace(
    /(?<![\w\[-])(\d+-\d+|shop-[a-z0-9-]{1,80})(?![\w\]-])/g,
    "[$1]",
  );
  const ids = [
    ...new Set(
      Array.from(
        text.matchAll(/\[((?:\d+-\d+|shop-[a-z0-9-]{1,80}))\]/g),
        (match) => match[1],
      ),
    ),
  ];
  for (const id of ids) {
    const name = products.find((p) => p.id === id)?.name;
    if (name)
      text = text
        .replaceAll(name + " [" + id + "]", "[" + id + "]")
        .replaceAll("[" + id + "] " + name, "[" + id + "]")
        .replaceAll("[" + id + "] (" + name + ")", "[" + id + "]");
  }
  // Stray brackets that aren't menu IDs are only punctuation.
  text = text.replace(/\[(?!(?:\d+-\d+|shop-[a-z0-9-]{1,80})\])([^\]]*)\]/g, "$1");
  if (text.length > 900) {
    const end = text.lastIndexOf(".", 900);
    text = text.slice(0, end > 200 ? end + 1 : 900);
  }
  const prose = text.replace(/\[(?:\d+-\d+|shop-[a-z0-9-]{1,80})\]/g, "");
  const reason =
    !text ? "empty"
    : /\w\|\w/.test(text) || new RegExp("\\b" + toolNames.replace("|remember", "") + "\\b|\\bremember\\s*[({]").test(text) ? "tool text"
    : ids.length > mostItems ? "too many items"
    : !ids.every((id) => candidates.some((p) => p.id === id)) ? "unknown item"
    : /<\/?[a-z!]|[<>]|[$@]|https?:|www\.|\b(?:in stock|available now|guaranteed|allergen.free|order (?:is )?(?:confirmed|placed))\b/i.test(prose) ? "promise or link"
    : /₹\s*(?!\d)/.test(prose) || !pricesAreTrue(text, { products, ...priceFacts }) ? "price"
    : null;
  return reason ? { reason } : { text, ids };
}

// The backup answer when the AI can't answer. Same memory, same tools, shorter words.
function backupReply(message, ctx) {
  const { products, plan, focus, note, channel, cheapest } = ctx;
  const language = responseLanguage(message);
  const say = (en, ta, mix) =>
    language.startsWith("colloquial Tamil") ? ta : language.startsWith("casual") ? mix : en;
  const t = guideText(message);
  const action =
    /\b(?:where|location|directions?|address|enga|route|map)\b|எங்க|வழி/.test(t) ? "map"
    : /\b(?:open|close|closing|hours|timing|timings|call)\b|நேரம்/.test(t) ? "call"
    : /\b(?:party|birthday|celebration|bulk)\b|பிறந்தநாள்/.test(t) ? "party"
    : /\b(?:zomato|delivery|order)\b/.test(t) && !plan?.ids?.length ? "order"
    : null;
  if (action) {
    const lines = {
      map: say("Here's the way to the shop.", "கடைக்கு வழி இதோ.", "Shop ku vazhi idho."),
      call: say("The shop can tell you today's timings.", "இன்றைய நேரத்தை கடையில் கேட்கலாம்.", "Innaiku timing shop la kekalam."),
      party: say("Let's plan it. The celebration form has the details.", "கொண்டாட்டத்துக்கு இந்த படிவம் உதவும்.", "Celebration ku indha form use pannunga."),
      order: say("You can order on Zomato here.", "Zomatoவில் இங்கே ஆர்டர் செய்யலாம்.", "Zomato la inga order pannalaam."),
    };
    return { text: lines[action], ids: [], action };
  }
  if (cheapest?.length) {
    const [{ id, price }] = cheapest;
    return {
      text: say("The lowest price is [" + id + "] at ₹" + price + ".", "குறைந்த விலை [" + id + "], ₹" + price + ".", "Kammi vilai [" + id + "], ₹" + price + "."),
      ids: [id],
    };
  }
  if (plan?.ids?.length && !["browse", "clarify"].includes(plan.tool))
    return {
      text: say("Here's what I worked out for you.", "உங்களுக்காக கணக்கிட்டது இதோ.", "Ungalukaga plan idho."),
      ids: [],
      sales: plan,
    };
  let pick = focus?.matches?.length ? products.find((p) => p.id === focus.matches[0]) : null;
  const likes = Object.keys(note?.likes || {});
  if (!pick && likes.length && !guideKeys(guideFormats, t).length && !guideKeys(guideFlavours, t).length)
    pick = products.find((p) => saleMatches(p, [likes[0]], null) && !p.id.startsWith("shop-"));
  if (pick)
    return {
      text: say(
        "How about [" + pick.id + "]? I can show the price or find something different.",
        "[" + pick.id + "] எப்படி? விலை காட்டவா, வேற ஏதாவது பார்க்கவா?",
        "[" + pick.id + "] epdi? Price kaatava, illa vera edhavadhu paakalaama?",
      ),
      ids: [pick.id],
    };
  return {
    text: say(
      "What are you in the mood for today? Something fruity, chocolatey, or a cold shake?",
      "இன்னைக்கு என்ன சாப்பிடலாம்? பழச் சுவையா, சாக்லேட்டா, இல்ல ஷேக்கா?",
      "Innaiku enna mood? Fruity ah, chocolate ah, illa shake ah?",
    ),
    ids: [],
  };
}

function rememberedLine(text, ids, sales, action, products) {
  let line = text.replace(/\[((?:\d+-\d+|shop-[a-z0-9-]{1,80}))\]/g, (_, id) => products.find((p) => p.id === id)?.name ?? id);
  const names = (sales?.ids || []).map((id) => products.find((p) => p.id === id)?.name).filter(Boolean);
  if (names.length) line += " (showed " + sales.tool + " card: " + names.join(", ") + ")";
  if (action) line += " (showed the " + action + " button)";
  return line;
}

// One visitor's share of the site's daily total, so nobody uses up everyone's chat.
const visitorDailyCap = 30;
function dailyLimitReply(message) {
  const language = responseLanguage(message);
  const text = language.startsWith("colloquial Tamil")
    ? "இன்னைக்கு நம்ம 30 மெசேஜ் முடிஞ்சது! நாளைக்கு மீண்டும் பேசலாம். மெனு எப்பவும் திறந்திருக்கும், இல்லன்னா கடைக்கு கூப்பிடுங்க."
    : language.startsWith("casual")
      ? "Innaiku namma 30 messages mudinjiduchu! Thirumba naalaiku pesalaam. Menu eppavum open, illa shop ku call pannunga."
      : "That's our 30 messages for today! Come back tomorrow and we'll pick another scoop. The menu is still open, or you can call the shop.";
  return { text, ids: [], action: "call", limit: "day" };
}

async function handleChat(req, db, env, body) {
  if (!env.AI) {
    logProblem("AI binding missing");
    return fail(503);
  }
  const { message, history: sentHistory = [], picks = [], preferences = [] } = body;
  const memoryMode = Object.hasOwn(body, "visitor");
  if (
    Object.keys(body).some(
      (k) =>
        !["message", "history", "picks", "preferences", "channel", "visitor", "nickname"].includes(k),
    ) ||
    !["shop", "both", "zomato"].includes(body.channel ?? "zomato") ||
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 300 ||
    privateText.test(message) ||
    (memoryMode && body.visitor !== null && typeof body.visitor !== "string") ||
    (body.nickname !== undefined &&
      (typeof body.nickname !== "string" || !/^[\p{L}\p{M} .'-]{1,30}$/u.test(body.nickname))) ||
    !Array.isArray(sentHistory) ||
    sentHistory.length > 6 ||
    !sentHistory.every(
      (turn) =>
        Array.isArray(turn) &&
        turn.length === 2 &&
        turn.every(
          (t) =>
            typeof t === "string" && t.length <= 300 && !privateText.test(t),
        ),
    ) ||
    !Array.isArray(preferences) ||
    preferences.length > 3 ||
    preferences.some((id) => !seed.some((row) => row[0] === id)) ||
    !Array.isArray(picks) ||
    picks.length > 3 ||
    !picks.every(
      (id) =>
        typeof id === "string" &&
        (seed.some((row) => row[0] === id) ||
          /^shop-[a-z0-9-]{1,80}$/.test(id)),
    )
  )
    return fail(400);
  // Allergy questions go to the shop and are never saved.
  if (
    dietaryQuestion.test(
      message.replace(
        /\b(?:nut corner|raisin nut|nut milkshake|gem nut sundae|choc-o-nut brownie|fruit nut crackle|honey fried nuts)\b/gi,
        "",
      ),
    )
  )
    return json({ action: "safety" });
  const now = Date.now();
  // Memory mode: the Worker keeps the conversation. Older clients still send history.
  let visitor = null,
    history = sentHistory,
    lastIds = [];
  if (memoryMode) {
    if (!(await allowed(req, db, "chat", 15))) return fail(429);
    if (await memoryReady(db)) {
      visitor = await loadVisitor(db, body.visitor);
      if (!visitor) {
        if (!(await allowed(req, db, "visitor", 5))) return fail(429);
        visitor = await createVisitor(db, now);
      }
      if (!(await limitKey(db, "chatv:" + visitor.id + ":" + Math.floor(now / 60000), 8)))
        return fail(429);
      if (!(await limitKey(db, "chatday:" + visitor.id + ":" + today(), visitorDailyCap, 1440)))
        return json(dailyLimitReply(message));
      await foldConversation(db, visitor, now);
      ({ history, lastIds } = await recentExchanges(db, visitor, now));
    } else history = [];
  }
  const menuData = await (
    await menuResponse(new Request(req.url), db, env)
  ).json();
  const channel = purchaseChannel(message, body.channel);
  const catalog =
    channel === "zomato"
      ? menuData.products
      : shopCatalogue(menuData.products, menuData.printed);
  const previous = (picks.length ? picks : lastIds)
    .map((id) => catalog.find((row) => row.id === id))
    .filter(Boolean);
  const products = catalog.filter(
    (p) =>
      p.status !== "sold_out" &&
      (seed.some(([id, name]) => p.id === id && p.name === name) ||
        (/^shop-[a-z0-9-]{1,80}$/.test(p.id) && !p.pack)),
  );
  // Price and group calculations are evidence for the model, never a forced reply.
  let query = message;
  if (/^\s*(?:now |instead |ippo |இப்ப )?₹?\d{2,5}[?!. ]*$/i.test(message)) {
    const prior = history.at(-1)?.[0];
    if (prior && /₹|under |budget|kulla|க்குள்/i.test(prior))
      query = prior.replace(/\d{2,5}(?!.*\d{2,5})/, message.match(/\d+/)[0]);
  }
  const focus = conversationFocus(history, message, products);
  const priceFollowUp =
    /how much|price|rate\b|cost|evlo|evalo|vilai|விலை|எவ்ளோ|எவ்வளவு/i.test(
      message,
    ) &&
    !guideKeys(guideFlavours, guideText(message)).length &&
    !guideKeys(guideFormats, guideText(message)).length &&
    !/another|instead|வேற|vera/i.test(message);
  let references = previous;
  if (
    priceFollowUp &&
    focus &&
    !previous.some((p) => focus.matches.includes(p.id))
  ) {
    references =
      focus.matches.length === 1
        ? products.filter((p) => p.id === focus.matches[0])
        : [];
  }
  const request = channelRequest(query, catalog, references, channel);
  const plan =
    request && !["browse", "clarify"].includes(request.tool)
      ? runSalesTool(request, catalog, preferences)
      : null;
  const listed = products.filter((p) => !p.id.startsWith("shop-"));
  const named = namedProducts(guideText(message), products).filter(
    (p) =>
      p.name.includes(" ") ||
      !guideKeys(guideFlavours, guideText(p.name)).length ||
      guideCombinations.has(p.name),
  );
  // For one person, "chocolate and pista scoop" means both in one. For a group it means one of each.
  const combo =
    !forGroup.test(message) &&
    focus?.format &&
    focus.flavours.length > 1 &&
    guideKeys(guideFlavours, guideText(message)).length > 1 &&
    !/compare|instead|without| or |avoid|vendam|venam|வேண்டாம்|தவிர|பதிலா|வேணாம்|வித்தியாச|₹|\d/i.test(
      message,
    );
  const candidates = combo
    ? products.filter((p) => saleMatches(p, focus.flavours, focus.format))
    : products;
  const note = visitor?.note ?? {};
  const askedFormats = guideKeys(guideFormats, guideText(message));
  const wholeMenu = /\b(?:menu|anything|thing|everything|overall|all|item)\b|மெனு/i.test(message);
  if (!askedFormats.length && focus?.format && !wholeMenu) askedFormats.push(focus.format);
  const cheapest = wantsCheapest.test(message)
    ? cheapestItems(products, askedFormats).slice(0, 3).map((p) => ({ id: p.id, name: p.name, price: itemPrice(p) }))
    : undefined;
  const context = {
    channel,
    cheapest,
    lastPicks: references.map((p) => p.id),
    preferences,
    focus,
    computedPlan: plan,
    ...(visitor ? { tasteNote: noteSummary(note, products) || "first visit" } : {}),
  };
  const finish = async (reply, extra = {}) => {
    const { text, ids, sales, action } = reply;
    if (sales) sales.channel = channel;
    const out = { text, ids };
    if (sales) {
      out.sales = sales;
      out.rows = catalog.filter((p) => sales.ids?.includes(p.id) || sales.base === p.id);
    }
    if (action) out.action = action;
    if (visitor?.created) out.visitor = visitor.token;
    if (visitor && !healthMessage.test(message)) {
      const facts = { ids };
      const stated = purchaseChannel(message, "");
      if (stated) facts.channel = stated;
      if (sales?.ids?.length) facts.ids = [...new Set([...ids, ...sales.ids])].slice(0, 3);
      if (extra.remember) facts.remember = extra.remember;
      // The customer gets the reply even when it can't be saved.
      try {
        await saveExchange(db, visitor, message, rememberedLine(text, ids, sales, action, catalog), facts, now, body.nickname);
        if (extra.remember) out.remembered = extra.remember;
      } catch (e) {
        logProblem("chat not saved", e);
      }
      if (visitor.created)
        await cleanMemory(db, now).catch((e) => logProblem("chat cleanup failed", e));
    }
    if (visitor && extra.backup) out.backup = true;
    return json(out);
  };
  const backup = () =>
    finish(backupReply(message, { products: candidates, plan, focus, note, channel, cheapest }), { backup: true });

  const help = orderHelp(message);
  if (help) return finish({ text: help, ids: [] });

  const day = today();
  const cap = Number(env.CHAT_DAILY_CAP) || 80;
  if (saturated.get("chat") === day) return memoryMode ? backup() : fail(429);
  if (!memoryMode && !(await allowed(req, db, "chat", 5))) return fail(429);
  // Reserve before inference, including concurrent calls, errors and timeouts.
  const ticket = await db
    .prepare(
      "INSERT INTO totals(day,event,count) VALUES (?,'chat',1) ON CONFLICT(day,event) DO UPDATE SET count=count+1 WHERE count<? RETURNING count",
    )
    .bind(day, cap)
    .first();
  if (!ticket || ticket.count >= cap) saturated.set("chat", day);
  if (!ticket) return memoryMode ? backup() : fail(429);

  const state = {
    sales: undefined,
    action: undefined,
    remember: undefined,
    prices: new Set(
      [
        plan?.total,
        plan?.minimum,
        ...(cheapest || []).map((x) => x.price),
        // Prices already shown earlier in this conversation may be repeated.
        ...history.flatMap(([, answer]) => [...answer.matchAll(/₹\s*(\d{2,5})/g)].map((m) => m[1])),
      ]
        .flat()
        .map(Number)
        .filter((n) => n > 0),
    ),
    toolIds: new Set(),
    said: new Set([plan?.budget, ...[...salesNumbers(guideText(message)).matchAll(/\d{2,5}/g)].map((m) => Number(m[0]))].filter((n) => n > 0)),
  };
  const toolContext = { products, catalog, listed, channel, preferences, state };
  const messages = [
    {
      role: "system",
      content: dialoguePrompt(message, candidates, context, { nickname: body.nickname }),
    },
    ...history.flatMap(([question, answer]) => [
      { role: "user", content: question },
      { role: "assistant", content: answer },
    ]),
    { role: "user", content: message },
  ];
  let result, text = "";
  const deadline = Date.now() + chatTimeLimit;
  try {
    // Up to three rounds: the model can look something up, read the result, then answer.
    for (let round = 0; round < 3; round++) {
      const work = env.AI.run(chatModel, {
        messages,
        ...(round < 2 ? { tools: agentTools } : {}),
        chat_template_kwargs: { enable_thinking: false },
        temperature: 0.5,
        max_tokens: 400,
      });
      result = await beforeDeadline(work, deadline);
      text = modelText(result);
      let calls = readToolCalls(result);
      // It asked to look something up, but as text. Look it up, so it can answer.
      if (!calls.length)
        calls = readWrittenTools(text).filter((c) => /search_menu|plan_budget|find_alternative/.test(c.name));
      if (!calls.length || round === 2) break;
      messages.push({
        role: "assistant",
        content: text.replace(writtenTool, "").trim(),
        tool_calls: calls.map((c) => ({
          id: c.id,
          type: "function",
          function: { name: c.name, arguments: JSON.stringify(c.args) },
        })),
      });
      for (const call of calls) {
        let output;
        try {
          output = runAgentTool(call, toolContext);
        } catch (e) {
          output = { error: e.message };
        }
        messages.push({ role: "tool", tool_call_id: call.id, name: call.name, content: JSON.stringify(output) });
      }
      text = "";
    }
  } catch (e) {
    logProblem("chat model failed", e, { detail: false });
    return memoryMode ? backup() : fail(502);
  }
  text = runWrittenTools(text, toolContext);
  let { sales, action } = state;
  if (combo && !candidates.length && /TOOL\||\[|\d+-\d+/.test(text))
    return memoryMode ? backup() : fail(502);
  // Shorthand for the buttons: "shop|map", "shop_link|map".
  text = text.replace(/(?:^|\n)\s*(?:TOOL\|)?shop(?:_link)?\|(map|order|call|party)\s*$/, "\nTOOL|$1").trim();
  // Older single-line tools, still understood.
  const command = text.match(/(?:^|\n)\s*TOOL\|([^\n]+)$/);
  if (command) {
    text = text.slice(0, command.index).trim();
    const [tool, args, terms = ""] = command[1].split("|");
    if (["map", "order", "call", "party"].includes(tool)) action = tool;
    else if (tool === "result" && plan) sales = plan;
    else if (tool === "budget" && ["budget", "group"].includes(request?.tool))
      sales = plan;
    else if (
      tool === "budget" &&
      /^\d{2,5}$/.test(args) &&
      terms.length <= 70
    ) {
      const parsed = channelRequest(
        "₹" + args + " " + terms,
        listed,
        [],
        channel,
      );
      if (parsed?.tool === "budget")
        sales = runSalesTool(parsed, catalog, preferences);
    } else if (["price", "compare", "alternative"].includes(tool) && args) {
      const items =
        named.length && tool === "price"
          ? named
          : args
              .split(",")
              .map((id) => products.find((p) => p.id === id.trim()));
      if (items.length <= 3 && items.every(Boolean))
        sales = runSalesTool({ tool, items }, catalog, preferences);
      else if (!memoryMode) return fail(502);
    }
    if (!action && !sales && !memoryMode) return fail(502);
  }
  // A tool suggestion is not permission to flood casual turns with price cards.
  if (combo && sales?.ids?.some((id) => !candidates.some((p) => p.id === id)))
    return memoryMode ? backup() : fail(502);
  if (
    sales?.tool === "compare" &&
    request?.tool !== "compare" &&
    !/compare|difference|cheaper|vs\b|better|வித்தியாச|ஒப்பிட|ethu/i.test(message)
  )
    sales = undefined;
  if (sales?.tool === "price" && !named.length && priceFollowUp) {
    if (references.length === 1 && request?.tool === "price") sales = plan;
    if (
      /which (?:one|item|flavour)|எது|எந்த|edhu|endha/i.test(text) ||
      (focus &&
        !references.length &&
        !sales.ids?.every((id) => focus.matches.includes(id)))
    )
      sales = undefined;
  }
  const checked = checkReply(text, {
    candidates: [...candidates, ...products.filter((p) => state.toolIds.has(p.id))],
    products,
    priceFacts: { verified: state.prices, said: state.said, formats: askedFormats, message },
    cut: result?.choices?.[0]?.finish_reason === "length",
    mostItems: forGroup.test(message) ? 6 : 3,
  });
  // A plan that found nothing would only show an empty card under a good answer.
  if (text && ["budget", "group", "browse"].includes(sales?.tool) && !sales.ids?.length) sales = undefined;
  // They asked for both prices, so show both even if the model says it can't.
  if (!action && channel === "both" && plan?.tool === "price" && plan.ids?.length) {
    sales = plan;
    if (!/\d/.test(text.replace(/\[[\w-]+\]/g, ""))) checked.reason ??= "plan ignored";
  }
  // They named a dessert, so the price has to be for that one.
  if (named.length && plan?.tool === "price" && plan.ids?.length && sales?.tool === "price" && !plan.ids.some((id) => sales.ids?.includes(id))) {
    sales = plan;
    checked.reason ??= "wrong item";
  }
  // They gave a budget and a plan fits, so show it even if the model forgot to.
  if (!sales && ["group", "budget"].includes(plan?.tool) && plan.ids?.length) {
    sales = plan;
    if (/\bover\b|exceed|not enough|too (?:much|low|small)|மீற|அதிகம்/i.test(text)) checked.reason ??= "plan ignored";
  }
  if (cheapest?.length && sales?.tool === "price" && !sales.ids.some((id) => itemPrice(products.find((p) => p.id === id) ?? {}) === cheapest[0].price)) {
    sales = undefined;
    checked.reason ??= "price";
  }
  if (checked.reason && !(text === "" && (sales || action))) {
    logProblem("chat reply rejected", null, { reason: checked.reason });
    return memoryMode ? backup() : fail(502);
  }
  return finish(
    { text: checked.reason ? "" : checked.text, ids: checked.ids ?? [], sales, action },
    { remember: state.remember },
  );
}
