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

// Finds the name when someone introduces themselves: "I'm Ravi", "naan Priya", "என் பெயர் ரவி".
// The Worker uses it to keep names out of saved chats. The page uses it to know the name
// during this chat. "sure" means they said it was their name, or wrote it with a capital.
const notNames = new Set(
  ("a an the not no so very really just too still also always never now here there back near at in on of for from to with into by about " +
    "your my our his her their all any some one two three four five six more less only like what who where when how why if and or but " +
    "hungry thirsty bored sad happy tired good fine great ok okay sure sorry nice cool cheap expensive tasty yummy delicious sweet hot cold warm " +
    "confused excited interested stressed married single alone lost sick unwell full done ready busy free new old late early broke curious torn " +
    "vegetarian vegan veg allergic diabetic pregnant lactose student kid boy girl mom dad fan big small bit little kinda " +
    "going doing using trying coming craving dying " +
    "later back when perfect awesome amazing best better bad worst wrong right true correct enough closed open available " +
    "varen vandhen poren irukken iruken romba oru konjam inga anga enna ippo innaiku nalla ice cream something nothing anything everyone anyone someone " +
    "right over out up down off feeling").split(" "),
);
function spokenNames(text) {
  const word = "[\\p{L}\\p{M}]{2,20}",
    name = "((?:\\p{L}\\.\\s*)?" + word + ")(?:\\s+(" + word + "))?";
  const names = [],
    isCapital = (s) => /^\p{Lu}/u.test(s);
  const look = (lead, kind) => {
    for (const match of text.matchAll(new RegExp(lead + name, "giu"))) {
      const [all, first, second] = match,
        bare = first.replace(/^\p{L}\.\s*/u, ""),
        capital = isCapital(bare),
        plain = bare.toLowerCase(),
        ends = /^\s*(?:[^\p{L}\p{M}\d\s]|$)/u.test(text.slice(match.index + all.length));
      if (notNames.has(plain) || (plain.length > 5 && plain.endsWith("ing"))) continue;
      if (kind !== "said" && (guideKeys(guideFlavours, plain).length || guideKeys(guideFormats, plain).length)) continue;
      if (kind === "loose" && !capital && (second || !ends)) continue;
      if (kind === "other") {
        if (capital) names.push({ name: first, sure: false });
        continue;
      }
      // A second word is part of the name if it has a capital, or finishes "my name is ravi kumar".
      const both = second && !notNames.has(second.toLowerCase()) && (isCapital(second) || (kind === "said" && ends));
      names.push({ name: both ? first + " " + second : first, sure: kind === "said" || capital });
    }
  };
  look("(?:\\bmy name(?:['’]?s| is)|\\bcall me|\\ben (?:peru|per|peyar)|என் (?:பெயர்|பேரு|பேர்))\\s+", "said");
  look("\\b(?:i['’]?m|i am|myself)\\s+", "likely");
  // Someone they brought up: "my friend Arun", "my son's name is Arun". Never used as the customer's own name.
  const family = "(?:friend|son|daughter|wife|husband|brother|sister|mom|mum|mother|dad|father|cousin|uncle|aunty?|boss|girlfriend|boyfriend|paiyan|ponnu|magan|magal|thambi|thangachi|akka|anna)";
  look("\\b(?:my|en) " + family + "(?:['’]?s)? name(?:['’]?s| is)\\s+", "other");
  look("\\b(?:my|en) " + family + "\\s+", "other");
  look("(?:\\b(?:this is|it['’]?s|naan)|நான்)\\s+", "loose");
  const here = text.match(/^(?:(?:hi+|hello|hey|vanakkam)[\s,!]+)?([\p{L}\p{M}]{2,20}) here\b/iu)?.[1];
  if (here && !notNames.has(here.toLowerCase())) names.push({ name: here, sure: /^\p{Lu}/u.test(here) });
  return names;
}

// "How do I order several things?" The Worker and the page (when offline) give the same answer.
function orderHelp(message) {
  const t = guideText(message);
  if (/party|birthday|bulk|celebration|பிறந்தநாள்/.test(t)) return null;
  const asks =
    /\bhow (?:do i|do we|can i|can we|to|should i)\b.*\b(?:order|buy)\b/.test(t) ||
    /\b(?:epdi|eppadi|yepdi)\b.*\border\b|\border\b.*\b(?:epdi|eppadi|yepdi)\b/.test(t) ||
    /எப்படி.*ஆர்டர்|ஆர்டர்.*எப்படி/.test(t);
  if (!asks) return null;
  if (/[\u0b80-\u0bff]/.test(t))
    return "பிடிச்ச ஒவ்வொரு இனிப்புக்கும் பக்கத்துல + அழுத்துங்க. எல்லாம் My order பட்டியலில் சேரும். அதைத் திறந்து Order on Zomato அழுத்தி, அதே ஐட்டங்களை Zomatoவில் சேருங்க. கடைக்கு வந்து வாங்கணும்னா, Pickup தேர்வு செய்து கடைக்கு கூப்பிடுங்க.";
  if (/\b(?:epdi|eppadi|yepdi)\b/.test(t))
    return "Pidicha dessert pakkathula + tap pannunga. Ellam My order list la serum. Adha open panni Order on Zomato tap pannunga, apram adhe items ah Zomato la add pannunga. Shop la vaanganum na, Pickup select panni call pannunga.";
  return "Tap + beside each dessert you want, and they all go into My order with an estimated total. Open My order, tap Order on Zomato, and add the same items there. Picking up instead? Choose Pickup and call the shop.";
}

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
