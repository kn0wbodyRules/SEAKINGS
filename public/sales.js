// All Zomato amounts are integer rupees. Only verified fixed prices enter totals.
function fixedPrice(item, now = Date.now()) {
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
  if (format && item.id.split("-")[0] !== format) return false;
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
  if (
    /in[- ]?shop|in[- ]?store|walk[- ]?in|கடையில் விலை/.test(text) &&
    (budget || price)
  )
    return { tool: "shop" };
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
  return { tool: "group", guests, budget: ceiling, format: formats[0] };
}

function runSalesTool(request, products, preferences = [], now = Date.now()) {
  const { tool, budget, format, items = [] } = request;
  const available = products.filter((p) => p.status !== "sold_out");
  const eligible = available.filter((p) => fixedPrice(p, now));
  const score = (p) =>
    preferences.includes(p.id) ? 5 - preferences.indexOf(p.id) : 0;
  const ids = (rows) => rows.map((p) => p.id);
  if (tool === "shop") return { tool };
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
            ? Math.abs(a.zomatoPrice - base.zomatoPrice) -
              Math.abs(b.zomatoPrice - base.zomatoPrice)
            : 0),
      );
    return { tool, ids: ids(choices.slice(0, 3)), base: base.id };
  }
  if (!budget || budget < 1) return { tool: "clarify" };
  if (tool === "budget") {
    const choices = eligible
      .filter(
        (p) =>
          p.zomatoPrice <= budget &&
          (!request.specific || request.specific === p.id) &&
          saleMatches(p, request.flavours, format),
      )
      .sort((a, b) => score(b) - score(a) || a.zomatoPrice - b.zomatoPrice);
    return { tool, ids: ids(choices.slice(0, 3)), budget };
  }
  if (tool !== "group") return { tool: "clarify" };
  // Reserve the cheapest feasible serving for every remaining guest.
  const options = request.guests.map((f) =>
    eligible
      .filter((p) => !p.name.includes("·") && saleMatches(p, f, format))
      .sort((a, b) => a.zomatoPrice - b.zomatoPrice),
  );
  if (options.some((list) => !list.length)) return { tool: "noMatch" };
  let reserved = options.reduce((sum, list) => sum + list[0].zomatoPrice, 0);
  if (reserved > budget) return { tool: "over", minimum: reserved };
  const plan = [];
  let total = 0;
  for (const list of options) {
    reserved -= list[0].zomatoPrice;
    const choice = list
      .filter((p) => p.zomatoPrice <= budget - total - reserved)
      .sort(
        (a, b) =>
          score(b) - score(a) ||
          Number(plan.includes(a)) - Number(plan.includes(b)),
      )[0];
    total += choice.zomatoPrice;
    plan.push(choice);
  }
  return { tool, ids: ids(plan), total, budget };
}
