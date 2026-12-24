let printedRows = [];
function purchaseChannel(message, fallback = "zomato") {
  const t = guideText(message);
  const shop =
    /\b(?:shop|instore|inshop|store|visit(?:ing)?|counter|walk[- ]?in|dine[- ]?in|pickup|kadai\w*|kadaila|nerla|parlour)\b|கடை|நேரில்/.test(
      t,
    );
  const online =
    /zomato|delivery|online|at home|டெலிவரி|சொமாட்டோ|ஜொமாட்டோ|ஆன்லைன்/.test(t);
  return shop && online ? "both" : shop ? "shop" : online ? "zomato" : fallback;
}
function shopCatalogue(products, printed) {
  const byId = new Map(products.map((p) => [p.id, p]));
  return printed.map((r) => {
    const match = byId.get(r.productId);
    const variant = r.variant;
    const pack = r.page === "F14";
    const tier = ["regular", "premium"].includes(variant);
    const name = pack
      ? r.name + " " + variant
      : tier
        ? r.name + " with " + variant + " ice cream"
        : match?.name || r.name;
    const kind =
      {
        falooda: "0",
        special: "1",
        waffle: "2",
        sundae: "2",
        scoop: "3",
        shake: "6",
        float: "6",
      }[variant] ||
      match?.id.split("-")[0] ||
      "other";
    return {
      id: r.productId || r.sku,
      name,
      variant,
      pack,
      kind,
      category: variant,
      status: match?.status || "unknown",
      shopPrice: match?.price ?? r.inr,
      priceDate: r.observed,
      hasOptions: 0,
      delivery: match && fixedPrice(match) ? match.zomatoPrice : null,
    };
  });
}
function channelRequest(input, products, previous, channel) {
  // Explanations and feedback need the dialogue model, even if a product is named.
  if (/\b(?:why|describe|explain|tell me about|what is|taste like|yen|epdi)\b|ஏன்|எப்படி/.test(guideText(input)) &&
      !/₹|\d|price|cost|budget|compare|evlo|விலை|எவ்வளவு/i.test(input)) return null;
  // Explicit quantities for a named dessert also work without a guest count.
  const qty = salesNumbers(guideText(input)).match(
    /(?:^|\s)(\d{1,2})\s+([a-z].*)/,
  );
  if (
    qty &&
    Number(qty[1]) > 1 &&
    Number(qty[1]) <= 12 &&
    /₹|budget|rupees|kulla|ரூபா|பட்ஜெட்/i.test(input) &&
    products.some((p) => qty[2].startsWith(guideText(p.name))) &&
    !/friends|people|peru|பேர்/.test(input)
  ) {
    input = salesNumbers(guideText(input)).replace(
      qty[0].trim().split(" ").slice(1).join(" "),
      "people " + qty[2],
    );
  }
  if (
    channel === "zomato" &&
    /\b\d+\s*(?:ml|litres?|liters?|ltr|lit|l)\b|\bfloat\b/i.test(input)
  )
    return { tool: "noMatch" };
  if (channel === "zomato") {
    if (
      /\b(?:lime juice|grape juice|rose milk|lassi|sathugudi juice|falooda fantasy|junior waffle sundae|chocoscotch)\b/i.test(
        input,
      )
    )
      return { tool: "noMatch" };
    const plan = salesRequest(input, products, previous);
    if (plan?.tool === "group") {
      const named = namedProducts(guideText(input), products);
      if (named.length === 1 && named[0].name.includes(" "))
        plan.specific = named[0].id;
    }
    if (
      !plan &&
      previous.length &&
      /^(?:what about |and )?(?:zomato|online|delivery)(?: la)?[?!. ]*$/i.test(
        input,
      )
    )
      return { tool: "price", items: previous };
    return plan;
  }
  const t = guideText(input)
    .replace(/(\d+)\s*(?:ml|மிலி)\b/g, "$1 ml")
    .replace(/\b1\s*(?:litres?|liters?|ltr|lit|l)\b/g, "1 l")
    .replace(/milk shake/g, "milkshake")
    .replace(/pistha/g, "pista");
  if (
    /hours?|where|location|directions?|address|open|closing|எங்கே/.test(t) &&
    !/[₹]|price|விலை/.test(t)
  )
    return null;
  const size = t.match(/\b(500 ml|1 l|1 piece)\b/)?.[1];
  const packs = !!size || /family pack|carry home|take home|\bpack\b/.test(t);
  const pool = products.filter((p) =>
    packs ? p.pack && (!size || p.variant.toLowerCase() === size) : !p.pack,
  );
  const normalized = t
    .replace(/500 ml|1 l\b|1 piece/g, "")
    .replace(/\s+/g, " ");
  const lookup = pool.map((p) => ({
    ...p,
    name: p.pack ? p.name.slice(0, -p.variant.length - 1) : p.name,
  }));
  const hits = namedProducts(normalized, lookup);
  const names = pool.filter((p) =>
    hits.some(
      (h) =>
        h.name === (p.pack ? p.name.slice(0, -p.variant.length - 1) : p.name),
    ),
  );
  const formats = guideKeys(guideFormats, t),
    flavours = guideKeys(guideFlavours, t);
  const budgeted =
    /₹|budget|under|below|within|\d+\s*(?:rs|rupees|kulla|ரூபா|க்குள்)|பட்ஜெட்/i.test(
      t,
    );
  if (packs) {
    if (!names.length || (!size && budgeted)) return { tool: "noMatch" };
    if (!budgeted) return { tool: "price", items: names };
  }
  const variants = /float/.test(t)
    ? ["float"]
    : /juice|ஜூஸ்/.test(t)
      ? ["drink"]
      : null;
  const candidates = pool.filter(
    (p) =>
      (!variants || variants.includes(p.variant)) &&
      (p.variant !== "drink" ||
        variants ||
        names.some((n) => n.id === p.id) ||
        /drink|lassi|juice|rose|பானம்/.test(t)) &&
      (p.variant !== "extra" || names.some((n) => n.id === p.id)) &&
      (p.variant !== "float" || variants) &&
      (p.name !== "Kiddies" || /kiddies/.test(t)),
  );
  const exact =
    names.length === 1 &&
    (packs ||
      names[0].name.includes(" ") ||
      (!formats.length && !flavours.length)) &&
    names[0].name !== "Falooda" &&
    candidates.some((p) => p.id === names[0].id);
  const query =
    channel === "both" && budgeted
      ? t.replace(/\b(?:vs|compare|difference|cheaper)\b/g, " ")
      : t;
  const plan = salesRequest(query, candidates, previous);
  if (!packs && /\b(\d+\s*(?:ml|litres?|ltr|l|pieces?))\b/.test(t))
    return { tool: "noMatch" };
  if (
    !packs &&
    formats.includes("0") &&
    flavours.includes("vanilla") &&
    flavours.length === 1
  )
    return { tool: "noMatch" };
  if (plan?.tool === "missing" || plan?.tool === "alternative") return plan;
  if (plan?.tool === "group" || plan?.tool === "budget") {
    if (exact) plan.specific = names[0].id;
    if (
      !plan.specific &&
      !formats.length &&
      !flavours.length &&
      !variants &&
      !names.length &&
      /\b(cake|sandwich|roll|waffles?)\b/.test(t)
    )
      return { tool: "noMatch" };
    plan.allowed = candidates.map((p) => p.id);
    return plan;
  }
  if (plan?.tool === "clarify") return plan;
  if (plan?.tool === "compare" && (channel !== "both" || plan.items.length > 1))
    return plan;
  if (
    !names.length &&
    !flavours.length &&
    !formats.length &&
    previous.length &&
    /zomato|shop|kadai|கடை|delivery/.test(t)
  )
    return { tool: "price", items: previous };
  if (exact && names[0].status === "sold_out")
    return { tool: "alternative", items: names };
  if (exact) return { tool: "price", items: names };
  if (formats.length || flavours.length || variants) {
    const matching = candidates.filter((p) =>
      saleMatches(p, flavours, formats[0]),
    );
    if (!matching.length) return { tool: "noMatch" };
    if (
      plan?.tool === "price" &&
      plan.items.length &&
      plan.items.every((p) => matching.includes(p))
    )
      return plan;
    if (
      plan?.tool === "price" &&
      flavours.length === 1 &&
      formats.length === 0
    ) {
      const scoop = matching.find(
        (p) => p.variant === "scoop" && p.name.toLowerCase() === flavours[0],
      );
      if (scoop) return { tool: "price", items: [scoop] };
    }
    return { tool: "browse", allowed: matching.map((p) => p.id) };
  }
  if (plan) return plan;
  if (names.length) return { tool: "price", items: names };
  if (/recommend|suggest|options|what can|venum|வேண்டும்|பரிந்துரை/.test(t))
    return { tool: "browse", allowed: candidates.map((p) => p.id) };
  return null;
}
// All Zomato amounts are integer rupees. Only verified fixed prices enter totals.
function fixedPrice(item, now = Date.now()) {
  if (item.shopPrice != null)
    return Number.isInteger(item.shopPrice) && item.shopPrice > 0;
  const age = now - Date.parse(item.priceDate + "T00:00:00+05:30");
  return (
    Number.isInteger(item.zomatoPrice) &&
    item.zomatoPrice > 0 &&
    item.hasOptions === 0 &&
    age >= 0 &&
    age < 7 * 86400000
  );
}

function salesFlavours(item) {
  return (
    guideCombinations.get(item.name) ??
    guideKeys(guideFlavours, guideText(item.name))
  );
}

function saleMatches(item, flavours, format) {
  if (format && (item.kind ?? item.id.split("-")[0]) !== format) return false;
  if (flavours.length > 1 && !guideCombinations.has(item.name)) return false;
  return flavours.every((f) => salesFlavours(item).includes(f));
}

function namedProducts(text, products) {
  let remaining = text;
  const found = [];
  for (const item of [...products].sort(
    (a, b) => b.name.length - a.name.length,
  )) {
    const name = guideText(item.name);
    const index = remaining.indexOf(name);
    if (index < 0) continue;
    found.push({ item, index });
    remaining =
      remaining.slice(0, index) +
      " ".repeat(name.length) +
      remaining.slice(index + name.length);
  }
  return found.sort((a, b) => a.index - b.index).map((hit) => hit.item);
}

function salesNumbers(text) {
  const words = [
    ["one", "oru", "oruthanuku", "ஒரு", "ஒருவருக்கு", "ஒன்று"],
    ["two", "rendu", "இரண்டு", "ரெண்டு", "இருவருக்கு"],
    ["three", "moonu", "மூன்று", "மூணு"],
    ["four", "naalu", "நான்கு"],
    ["five", "anju", "ஐந்து"],
  ];
  for (const [i, variants] of words.entries()) {
    for (const word of variants)
      text = text.replaceAll(
        new RegExp("(?<![\\p{L}\\p{M}])" + word + "(?![\\p{L}\\p{M}])", "gu"),
        String(i + 1),
      );
  }
  // "six hundred rupees", "for eight of us"
  for (const [i, word] of ["six", "seven", "eight", "nine", "ten"].entries())
    text = text.replaceAll(new RegExp("\\b" + word + "(?= (?:hundred|of us|people|friends))", "g"), String(i + 6));
  text = text.replace(/\b(\d{1,2}) hundred\b/g, (_, n) => String(n * 100));
  return text;
}

function salesRequest(input, products, previous = []) {
  const text = guideText(input);
  const names = namedProducts(text, products);
  const formats = guideKeys(guideFormats, text);
  const flavours = guideKeys(guideFlavours, text);
  const numbered = salesNumbers(text.replace(/(\d),(\d{3})/g, "$1$2"));
  const money = numbered.match(
    /(?:₹|rs\.?|inr|budget(?: is| of)?|under|below|within|max|less than|பட்ஜெட்)\s*(\d{2,5})(?!\d)|(?<!\d)(\d{2,5})\s*(?:rs\b|rupees|rooba|kulla|ரூபா|க்குள்|budget|பட்ஜெட்)/,
  );
  const budget = money ? Number(money[1] || money[2]) : null;
  const clean = money ? numbered.replace(money[0], " ") : numbered;
  const group = clean.match(
    /(\d+)\s*(?:of us|people|persons?|friends?|kids?|peru|per\b|பேர்|பேரு|நண்பர்|குழந்தை)|(?:for|naanga|நாங்க|நாங்கள்|group of)\s+(\d+)(?!\d)/,
  );
  const count = group ? Number(group[1] || group[2]) : 1;
  const compare =
    /compare|\bvs\b|difference|cheaper|வித்தியாசம்|ஒப்பிடு|ethu cheap/.test(text);
  const alternative =
    /alternative|similar|instead of|replacement|மாற்று|பதிலா|vera option/.test(
      text,
    );
  const price =
    /\b(?:price|cost|rate|the damage|set me back|how much|evlo|evalo|vilai)\b|விலை|எவ்வளவு/.test(
      text,
    );
  const translated =
    formats.length === 1 && flavours.length
      ? flavours.flatMap((f) =>
          products
            .filter(
              (p) => saleMatches(p, [f], formats[0]) && !p.name.includes("·"),
            )
            .slice(0, 1),
        )
      : [];
  const items =
    translated.length &&
    (!names.length || names.every((p) => !p.name.includes(" ")))
      ? translated
      : names.length
        ? names
        : previous;

  if (compare) return { tool: "compare", items };
  if (
    alternative ||
    (!budget &&
      items.length === 1 &&
      items[0].status === "sold_out" &&
      (formats.length || names.length))
  )
    return { tool: "alternative", items };
  if (!budget && !group) {
    if (price) return { tool: "price", items };
    if (
      flavours.length > 1 &&
      formats.length === 1 &&
      !products.some((p) => saleMatches(p, flavours, formats[0])) &&
      !/without|except|or |venam|தவிர|வேண்டாம்/.test(text)
    ) {
      return { tool: "missing", flavours, format: formats[0] };
    }
    return null;
  }
  if (
    /without|except|avoid|venam|vendam|வேண்டாம்|தவிர|\bno\b/.test(text) ||
    formats.length > 1 ||
    /\d\.\d/.test(text)
  )
    return { tool: "clarify" };
  if (
    count < 1 ||
    count > 12 ||
    (count > 1 && /\b(each|per person)\b/.test(text))
  )
    return { tool: "clarify" };
  const ceiling =
    budget && /under|below|less than/.test(text) ? budget - 1 : budget;
  if (
    count === 1 &&
    /\b\d+\s+(?:choco|mango|vanilla|pista|strawberry)/.test(clean)
  )
    return { tool: "clarify" };
  if (count === 1)
    return {
      tool: "budget",
      budget: ceiling,
      flavours,
      format: formats[0],
      specific:
        names.length === 1 && names[0].name.includes(" ") ? names[0].id : null,
    };
  const parts = group ? clean.replace(group[0], " ") : clean;
  const guests = [];
  if (flavours.length > 1) {
    const positions = flavours
      .map((f) => ({ f, index: parts.search(guideFlavours[f]) }))
      .sort((a, b) => a.index - b.index);
    let start = 0;
    for (const { f, index } of positions) {
      const qty = Number(parts.slice(start, index).match(/\d+/g)?.at(-1) ?? 1);
      if (qty > count || qty < 1) return { tool: "clarify" };
      for (let i = 0; i < qty; i++) guests.push([f]);
      start = index;
    }
    if (guests.length !== count) return { tool: "clarify" };
  } else for (let i = 0; i < count; i++) guests.push(flavours);
  return { tool: "group", guests, budget: ceiling, statedBudget: budget, format: formats[0] };
}

function runSalesTool(request, products, preferences = [], now = Date.now()) {
  const { tool, budget, format, items = [] } = request;
  const available = products.filter(
    (p) =>
      p.status !== "sold_out" &&
      (!request.allowed || request.allowed.includes(p.id)) &&
      (!p.pack || request.allowed) &&
      (p.variant !== "extra" || request.allowed),
  );
  const cost = (p) => p.shopPrice ?? p.zomatoPrice;
  const eligible = available.filter((p) => fixedPrice(p, now));
  const score = (p) =>
    preferences.includes(p.id) ? 5 - preferences.indexOf(p.id) : 0;
  const ids = (rows) => rows.map((p) => p.id);
  if (tool === "noMatch") return { tool };
  if (tool === "browse")
    return {
      tool,
      ids: ids(
        eligible
          .sort((a, b) => score(b) - score(a) || cost(a) - cost(b))
          .slice(0, 3),
      ),
    };
  if (tool === "compare" || tool === "price") {
    if (items.length < (tool === "compare" ? 2 : 1) || items.length > 3)
      return { tool: "clarify" };
    return { tool, ids: ids(items) };
  }
  if (tool === "missing") {
    const options = available.filter(
      (p) =>
        saleMatches(p, request.flavours, null) && guideCombinations.has(p.name),
    );
    return { tool, ids: ids(options.slice(0, 3)) };
  }
  if (tool === "alternative") {
    if (!items.length) return { tool: "clarify" };
    const base = items[0],
      flavours = salesFlavours(base);
    const similarity = (p) =>
      Number(p.category === base.category) * 2 +
      salesFlavours(p).filter((f) => flavours.includes(f)).length * 3;
    const choices = available
      .filter(
        (p) => p.id !== base.id && similarity(p) > 0 && !p.name.includes("·"),
      )
      .sort(
        (a, b) =>
          similarity(b) - similarity(a) ||
          score(b) - score(a) ||
          (fixedPrice(base, now) && fixedPrice(a, now) && fixedPrice(b, now)
            ? Math.abs(cost(a) - cost(base)) - Math.abs(cost(b) - cost(base))
            : 0),
      );
    return { tool, ids: ids(choices.slice(0, 3)), base: base.id };
  }
  if (!budget || budget < 1) return { tool: "clarify" };
  if (tool === "budget") {
    const choices = eligible
      .filter(
        (p) =>
          cost(p) <= budget &&
          (request.specific
            ? request.specific === p.id
            : saleMatches(p, request.flavours, format)),
      )
      .sort((a, b) => score(b) - score(a) || cost(a) - cost(b));
    return { tool, ids: ids(choices.slice(0, 3)), budget };
  }
  if (tool !== "group") return { tool: "clarify" };
  // Reserve the cheapest feasible serving for every remaining guest.
  const options = request.guests.map((f) =>
    eligible
      .filter(
        (p) =>
          !p.name.includes("·") &&
          (request.specific
            ? request.specific === p.id
            : saleMatches(p, f, format)),
      )
      .sort((a, b) => cost(a) - cost(b)),
  );
  if (options.some((list) => !list.length)) return { tool: "noMatch" };
  let reserved = options.reduce((sum, list) => sum + cost(list[0]), 0);
  if (reserved > budget) return { tool: "over", minimum: reserved };
  const plan = [];
  let total = 0;
  for (const list of options) {
    reserved -= cost(list[0]);
    const choice = list
      .filter((p) => cost(p) <= budget - total - reserved)
      .sort(
        (a, b) =>
          score(b) - score(a) ||
          Number(plan.includes(a)) - Number(plan.includes(b)),
      )[0];
    total += cost(choice);
    plan.push(choice);
  }
  return { tool, ids: ids(plan), total, budget: request.statedBudget ?? budget };
}
