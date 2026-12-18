// Scoop flavours from published descriptions for the Kattur outlet.
// https://indiarestros.com/r/seakings-ice-creams-kattur-dtsg3tmz3e/menu
// Sauces and toppings do not count as scoop flavours.
const guideCombinations = new Map([
  ["Falooda Fiesta", ["rocky road", "butterscotch"]],
  ["Nut Corner", ["vanilla", "chocolate"]],
  ["Cloud 9", ["vanilla", "chocolate", "raspberry"]],
  ["Colour Plus", ["vanilla", "pista", "chocolate", "mango"]],
  ["Big Ben", ["caramel", "vanilla"]],
  ["Peach Cardinal", ["kesar", "vanilla", "chocolate"]],
  ["Lychee Wonder", ["lychee", "vanilla"]],
  ["Coffee Carnival", ["coffee", "vanilla"]],
  ["Butterscotch Nutties", ["butterscotch", "rocky road"]],
  ["Blackcurrant Nutties", ["blackcurrant", "raisin nut"]],
  ["Golden Galaxy", ["rocky road", "caramel"]],
  ["Chococino", ["coffee", "chocolate"]],
]);

const guideFlavours = {
  chocolate: /chocolat(?:e|t?u)?|choco|சாக்லேட்|சாக்லெட்/u,
  vanilla: /v[ae]n[ni]*il+a|வெண்ணிலா|வெனிலா/u,
  mango: /mango|maanga|மாங்கா|மாம்பழ/u,
  strawberry: /strawber+y|ஸ்ட்ராபெர/u,
  raspberry: /raspb?erry|ராஸ்பெர/u,
  blueberry: /blueber+y|ப்ளூபெர/u,
  blackcurrant: /black\s*currant|பிளாக்\s*கரண்ட்/u,
  butterscotch: /butter\s*scotch|பட்டர்\s*ஸ்காட்/u,
  caramel: /caramel|கா?ரமல்|கேரமல்/u,
  pista: /pisth?a|pistachio|பிஸ்த/u,
  lychee: /lychee|litchi|லிச்சி/u,
  "rocky road": /rocky road|ரா(?:க்)?கி ரோட/u,
  "raisin nut": /raisin nut|ரெய்சின் நட்/u,
  coffee: /coffee|kaapi|kapi|காபி/u,
  kesar: /kesar|கேசர்/u,
  oreo: /oreo|ஓரியோ/u,
  pineapple: /pineapple|அன்னாசி/u,
  orange: /orange|ஆரஞ்சு/u,
  coconut: /coconut|தேங்காய்/u,
  banana: /banana|வாழைப்பழ/u,
  rose: /\brose\b|ரோஸ்/u,
  mint: /\bmint\b|புதினா/u,
  peach: /peach|பீச்/u,
  brownie: /brownie|பிரவுனி/u,
};
const guideFormats = {
  0: /fal[ou]+da|ஃ?பலூடா|பாலூடா/u,
  1: /\bspecials?\b|ஸ்பெஷல்/u,
  2: /sundae|சண்டே/u,
  3: /scoops?|ஸ்கூப்/u,
  6: /shake|ஷேக்/u,
};

const guideText = (value) => value.normalize("NFC").toLowerCase().trim();
const guideKeys = (patterns, value) =>
  Object.keys(patterns).filter((key) => patterns[key].test(value));

function matchGuideMenu(query, products) {
  const text = guideText(query);
  const flavours = guideKeys(guideFlavours, text);
  const formats = guideKeys(guideFormats, text);
  const named = products.find((product) => guideText(product.name) === text);

  if (!flavours.length && !formats.length && !named) {
    return { kind: "unknown", items: [] };
  }
  // Ask for clarification when the query could be excluding an ingredient or
  // requesting a choice between products. Never treat an exclusion as a match.
  if (
    formats.length > 1 ||
    /\b(?:without|except|avoid|skip|no|or|venam|vendam|illama|thavira|illaama)\b|\bdon.t (?:like|want)\b|\bnot a fan\b|\bpidik(?:ka|ala|kala)\w*|பிடிக்காது|பிடிக்கல|வேண்டாம்|இல்லாமல்|தவிர/.test(
      text,
    )
  ) {
    return { kind: "clarify", items: [] };
  }

  const combinationRequested =
    /\b(?:combined|together|mixed|combination|blend|both|sentha|serntha|serndha|serndhu|sendha|setha|kalandhu)\b|கலந்து|சேர்ந்த/.test(
      text,
    );
  const joined = text.split(/\s+(?:and|plus|மற்றும்)\s+|\s*\+\s*/);
  if (
    (combinationRequested && flavours.length < 2) ||
    (joined.length > 1 &&
      joined.some((part) => !guideKeys(guideFlavours, part).length))
  ) {
    return { kind: "clarify", items: [] };
  }

  const matches = named
    ? [named]
    : products.filter((product) => {
        if (formats.length && String(product.c.id) !== formats[0]) return false;
        const confirmed = guideCombinations.get(product.name);
        if (flavours.length > 1 && !confirmed) return false;
        const listedFlavours =
          confirmed ?? guideKeys(guideFlavours, guideText(product.name));
        return flavours.every((flavour) => listedFlavours.includes(flavour));
      });
  const inStock = matches.filter((product) => product.status !== "sold_out");
  return {
    kind: inStock.length ? "match" : matches.length ? "soldOut" : "noMatch",
    items: inStock.slice(0, 3),
  };
}
