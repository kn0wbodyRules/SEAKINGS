const guideMemoryKey = "seakings.guide.preferences.v1";
const guideMemoryLifetime = 30 * 24 * 60 * 60 * 1000;
const guideHistoryLimit = 24;
const guideFormatNames = {
  0: "falooda",
  1: "special",
  2: "sundae",
  3: "scoop",
  6: "shake",
};
let temporaryGuideMemory = [];

function readGuideMemory() {
  let storedEntries;
  try {
    const stored = JSON.parse(localStorage.getItem(guideMemoryKey));
    // Older versions saved a single request under the same key.
    storedEntries = Array.isArray(stored) ? stored : stored ? [stored] : [];
  } catch {
    storedEntries = temporaryGuideMemory;
  }
  const now = Date.now();
  const currentEntries = storedEntries
    .filter(
      (entry) =>
        entry &&
        Number.isFinite(entry.savedAt) &&
        now - entry.savedAt < guideMemoryLifetime &&
        Array.isArray(entry.flavours) &&
        entry.flavours.length <= Object.keys(guideFlavours).length &&
        entry.flavours.every((flavour) =>
          Object.hasOwn(guideFlavours, flavour),
        ) &&
        (entry.format === null ||
          Object.hasOwn(guideFormatNames, entry.format)) &&
        (entry.productId == null || /^\d+-\d+$/.test(entry.productId)),
    )
    .slice(-guideHistoryLimit);

  if (currentEntries.length !== storedEntries.length)
    writeGuideMemory(currentEntries);
  return currentEntries;
}

function writeGuideMemory(entries) {
  temporaryGuideMemory = entries;
  try {
    if (entries.length)
      localStorage.setItem(guideMemoryKey, JSON.stringify(entries));
    else localStorage.removeItem(guideMemoryKey);
  } catch {
    // The current page still has access to the preferences.
  }
}

function clearGuideMemory() {
  writeGuideMemory([]);
}

function guideProductFlavours(product) {
  return (
    guideCombinations.get(product.name) ??
    guideKeys(guideFlavours, guideText(product.name))
  );
}

function rankGuideProducts(history, products, format) {
  const ranked = [];
  for (const product of products) {
    if (
      product.status === "sold_out" ||
      (format !== null && String(product.c.id) !== format)
    )
      continue;

    const flavours = guideProductFlavours(product);
    let score = 0;
    history.forEach((entry, index) => {
      if (entry.learn === false) return;
      const exactProduct = entry.productId === product.id;
      if (product.name.includes("·") && !exactProduct) return;
      const exactFlavours =
        entry.flavours.length > 0 &&
        entry.flavours.every((flavour) => flavours.includes(flavour)) &&
        (entry.flavours.length === 1 || guideCombinations.has(product.name));
      if (!exactProduct && !exactFlavours) return;
      const sameFormat = entry.format === String(product.c.id);
      const weight = 1 + (index + 1) / (2 * history.length);
      score += weight * ((exactProduct ? 5 : 2) + (sameFormat ? 2 : 0));
    });
    if (score > 0) ranked.push({ product, score });
  }
  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, 3).map(({ product }) => product);
}

function recommendWithGuideMemory(query, products) {
  const history = readGuideMemory();
  const memory = history.at(-1);
  const text = guideText(query);
  const requestedFlavours = guideKeys(guideFlavours, text);
  const requestedFormats = guideKeys(guideFormats, text);
  const result = matchGuideMenu(text, products);
  if (result.kind === "clarify") return result;

  const referencesPriorRequest =
    /\b(?:same|as before|last time|instead|what about|how about|adhe|athe|adhae|pona thadava)\b|அதே|முன்னாடி|போன தடவை/.test(
      text,
    );
  const formatOnly =
    /^(?:a |an |oru |ஒரு )?(?:fal[ou]+das?|specials?|sundaes?|scoops?|(?:milk)?shakes?|ஷேக்|சண்டே|ஸ்கூப்|ஃ?பலூடா)[?.!\s]*$/.test(
      text,
    );
  const asksForSuggestions =
    !requestedFlavours.length &&
    !/\d|₹|\b(?:budget|under|below|less than|vegan|sugar-free)\b|ரூபாய்|rooba|kulla/.test(
      text,
    ) &&
    /\b(?:recommend|suggest|what should i try|any suggestions|any picks|something i might like|enna try pan(?:na)?la+m|edhu try pan(?:na)?la+m)\b|பரிந்துரை|என்ன சாப்பிடலாம்|எது நல்லா இருக்கும்/.test(
      text,
    );
  let flavours = requestedFlavours;
  let format = requestedFormats[0] ?? null;
  let recommendation = result;
  let reused = false;

  if (asksForSuggestions && !referencesPriorRequest) {
    const items = rankGuideProducts(history, products, format);
    if (items.length) return { kind: "match", items, personalised: true };
    return result;
  }

  if (
    memory &&
    (referencesPriorRequest || formatOnly) &&
    !flavours.length &&
    format === null &&
    memory.productId
  ) {
    const product = products.find((item) => item.id === memory.productId);
    if (product) {
      const soldOut = product.status === "sold_out";
      return {
        kind: soldOut ? "soldOut" : "match",
        items: soldOut ? [] : [product],
        reused: true,
      };
    }
  }

  if (memory && (referencesPriorRequest || formatOnly)) {
    const newFlavours = flavours.length ? flavours : memory.flavours;
    const newFormat = format ?? memory.format;
    reused =
      (newFlavours !== flavours && newFlavours.length > 0) ||
      newFormat !== format;
    if (reused) {
      flavours = newFlavours;
      format = newFormat;
      const combined = [...flavours, guideFormatNames[format]]
        .filter(Boolean)
        .join(" ");
      recommendation = matchGuideMenu(combined, products);
    }
  }

  if (["match", "noMatch", "soldOut"].includes(recommendation.kind)) {
    const named = products.find((product) => guideText(product.name) === text);
    if (!reused && named) {
      flavours = guideProductFlavours(named);
      format = Object.hasOwn(guideFormatNames, named.c.id)
        ? String(named.c.id)
        : null;
    }
    if (flavours.length || named) {
      const entry = {
        flavours,
        format,
        productId: named?.id ?? null,
        // An unmatched request can inform the next reply, but will not rank products.
        learn: recommendation.kind !== "noMatch",
        savedAt: Date.now(),
      };
      writeGuideMemory([...history, entry].slice(-guideHistoryLimit));
    }
  }
  return { ...recommendation, reused };
}
