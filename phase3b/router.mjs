import { classify, parse } from "../phase3a/intent.mjs";
const flavours = {
  chocolate: /choc|சாக்லே|சாக்லெ/,
  mango: /mango|ma+nga|மாம்பழ|மாங்கா/,
  vanilla: /v[ae]nil+a|வெ[ணன]்?[ணன]?ில/,
  pista: /pisth?a|பிஸ்த/,
  strawberry: /strawber+y|ஸ்ட்ராபெர/,
};
const styles = {
  shake: /shake|ஷேக்/,
  scoop: /sco+ps?|ஸ்கூப்/,
  falooda: /f[au]lu?o*d[aā]|falooda|பலூடா|ஃபலூடா/,
  sundae: /sundae|சண்டே/,
};
const risk =
  /allerg|alerg|ஒவ்வாம|அலர்ஜ|lactose|gluten|லாக்டோஸ்|முட்டை|eggs?\b|\bnuts?\b|நட்ஸ்|reacts? to|shared (?:with|equipment)|contaminat|trace[s]? of|muttai|ingredients?|பொருட்கள|peanut|வேர்க்கடலை|முந்திரி|cashew|mundhiri|ஒத்துக்கா|othuka|dairy|nut[ -]?free|safe\b|intoleran|cross.contact/;
const party =
  /reunion|engagement|நிச்சய|சந்திப்புக்கு|\d+\s*(?:guests?|பேரு|peru|people|kids)\b|reception|வரவேற்பு நிகழ்ச்சி|birthday|bday|party|wedding|function|bulk|cater|kalyanam|kalyanath|பிறந்தநாள|கல்யாண|விழா|மொத்தமா|விருந்து/;
const intents = {
  hours:
    /\bopen(?:ing)?\b|clos(?:e|ing)|hours|திற|மூட|பூட்ட|shutters|start serving|morning.*start|காலை.*ஆரம்ப|night.*kadai iruk|moodu|thora[nk]/,
  directions:
    /where (?:exactly )?is (?:your|the) (?:\w+ )?(?:outlet|shop|store|branch)|(?:branch|shop|kadai).*enga\b|கடை.*எங்க|directions?|location|maps? link|மேப்ஸ்|which turn|where.*turn|(?:பக்கம்|எங்க|இடது|வலது|எப்படி).{0,18}திரும்ப|right ah left|dhooram|maps? pin|address|landmark|which way|how far|how do i get (?:there|to)|nearest landmark|முகவரி|இருப்பிடம்|வழி|அடையாளம்|தூரம்|பக்கமா|vazhi|thooram|pakkama/,
  order:
    /sent home|veetukku anup|veetuku anup|வீட்டுக்கு வர|zomato|சொமேட்டோ|delivery|டெலிவரி|online|payment|ஆன்லை/,
  price:
    /price|cost|how much|charge for|\brate\b|evalo|set me back|evlo|vilai|விலை|எவ்வளவு|ரேட்டு/,
  availability:
    /மிச்சம்|stock|sell out|sold out|run out|left\b|still have|still get|irukk?a|kedaik|(?<!show )mudinj|இருக்கா|கிடைக்குமா|காலியா|வந்துடு|தீர்ந்த/,
};
const keys = (table, s) => Object.keys(table).filter((k) => table[k].test(s));
const encode = (action, flavour, style, budget = 0, exclude = "none") =>
  [action, flavour || "none", style || "any", budget, exclude].join("|");
export function fast(text) {
  const s = text.trim().normalize("NFC").toLowerCase();
  const f = keys(flavours, s),
    t = keys(styles, s);
  if (risk.test(s)) return encode("safety", f[0], t[0]);
  if (!s || s.length > 240 || /@|(?:\d[ -]?){8}/.test(s))
    return encode("unknown");
  if (
    /lost my|மறந்துட்|விட்டுட்டேன்|marandhut|parking|bike stand|பைக் நிறுத்த|part time|job |வேலை|விண்ணப்ப|wi.?fi|வைஃபை|taxi|டாக்ஸி|who owns|owner|யாருடையது/.test(
      s,
    )
  )
    return encode("unknown");
  const money =
    /₹|budget|rupees?|ரூபா|\brs\b|kulla|க்குள்|rooba|max|limit|under|below|within|பட்ஜெட்/;
  const corrections = s.match(/\d+/g) || [];
  if (
    corrections.length === 2 &&
    money.test(s) &&
    f.length <= 1 &&
    t.length <= 1 &&
    !party.test(s) &&
    !keys(intents, s).length &&
    !/without|except|avoid|வேண்ட|venam/.test(s)
  ) {
    const between = s.slice(
      s.indexOf(corrections[0]) + corrections[0].length,
      s.lastIndexOf(corrections[1]),
    );
    if (/actually|instead|\bnow\b|change|illa\b|ippo|இல்ல|இப்ப/.test(between))
      return encode("recommend", f[0], t[0], Number(corrections[1]));
  }
  if (
    !f.length &&
    !t.length &&
    !party.test(s) &&
    /\b(?:delivery|ordering) app\b/.test(s) &&
    /which|what|how/.test(s) &&
    !money.test(s) &&
    !/no delivery|avoid delivery|without delivery/.test(s)
  )
    return encode("order");
  const neg =
    /except|anything but|without|skip|don.t want|\bno\b|avoid|thavira|ven[ad]|வேண்ட|இல்லாமல்|தவிர/;
  if (
    f.length === 1 &&
    f[0] === "chocolate" &&
    !t.length &&
    !/\d/.test(s) &&
    !keys(intents, s).length &&
    !party.test(s) &&
    /bored (?:of|with) choc\w*.*(?:avoid it|something else)/.test(s)
  )
    return encode("recommend", null, null, 0, "chocolate");
  if (neg.test(s)) {
    const denied = [];
    for (const option of ["chocolate", "shake", "falooda", "scoop", "sundae"]) {
      const re = flavours[option] || styles[option];
      const match = s.match(re);
      if (!match) continue;
      const before = s.slice(0, match.index),
        after = s.slice(match.index + match[0].length);
      if (
        /(?:except|anything but|without|skip|don.t want|\bno|avoid)\s+(?:a |the |any )?$/.test(
          before,
        ) ||
        /^\S*\s+(?:(?:mattum|மட்டும்)\s+)?(?:thavira|ven[ad]|வேண்ட|இல்லாமல்|தவிர)/.test(
          after,
        )
      )
        denied.push(option);
    }
    const amounts = s.match(/\d+/g) || [];
    if (
      denied.length !== 1 ||
      f.filter((k) => !denied.includes(k)).length > 1 ||
      t.filter((k) => !denied.includes(k)).length > 1 ||
      amounts.length > 1 ||
      party.test(s) ||
      keys(intents, s).length
    )
      return null;
    if (amounts.length && !money.test(s)) return null;
    const x = denied[0];
    return encode(
      "recommend",
      f.find((k) => k !== x),
      t.find((k) => k !== x),
      amounts[0] || 0,
      x,
    );
  }
  if (
    f.length === 1 &&
    t.length === 1 &&
    !/\d|நூறு|hundred|nooru/.test(s) &&
    !keys(intents, s).length &&
    !party.test(s) &&
    /venum|வேணும்|please|could go for/.test(s)
  )
    return encode("recommend", f[0], t[0]);
  if (
    f.length > 1 ||
    t.length > 1 ||
    /except|without|skip|don't|no |வெண்டாம்|வேண்ட|இல்லாமல்|தவிர|vena|venda|thavira|not |avoid|பிடிக்காது/.test(
      s,
    )
  )
    return null;
  if (party.test(s) && !/₹|budget|rupee|ரூபா|\brs\b/.test(s))
    return encode("celebration", f[0], t[0]);
  const matches = keys(intents, s);
  if (
    matches.includes("directions") &&
    !f.length &&
    !t.length &&
    matches.every((x) => ["directions", "price", "availability"].includes(x))
  )
    return encode("directions");
  if (
    matches.includes("availability") &&
    (f.length || t.length) &&
    matches.length === 1 &&
    !money.test(s)
  )
    return encode("availability", f[0], t[0]);
  if (!matches.length && !corrections.length && money.test(s)) {
    const hundreds = s.match(
      /(?:one(?: hundred and| hundred)?|noothi|நூற்றி) (twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|iruvathi|இருபத்த)( five| anju|ைந்து)?/,
    );
    if (hundreds) {
      const tens = {
        twenty: 20,
        thirty: 30,
        forty: 40,
        fifty: 50,
        sixty: 60,
        seventy: 70,
        eighty: 80,
        ninety: 90,
        iruvathi: 20,
        இருபத்த: 20,
      };
      if (hundreds[2])
        return encode("recommend", f[0], t[0], 105 + tens[hundreds[1]]);
      return null;
    }
  }
  const numbers = s.match(/\d+/g) || [];
  const budget = /two hundred|rendu nooru|இருநூறு/.test(s)
    ? 200
    : /நூறு|nooru|a hundred/.test(s)
      ? 100
      : numbers.length === 1
        ? Number(numbers[0])
        : 0;
  if (
    !matches.length &&
    !party.test(s) &&
    budget > 0 &&
    budget <= 9999 &&
    /₹|budget|rupees?|ரூபா|rs\b|rooba|kulla|க்குள்|under|below|within|less|max/.test(
      s,
    )
  )
    return encode("recommend", f[0], t[0], budget);
  if (
    matches.length !== 1 ||
    /₹|budget|rupees?|ரூபா[ய]?க்கு|kulla|under |below |max |less than/.test(s)
  )
    return null;
  if (["hours", "directions"].includes(matches[0]) && (f.length || t.length))
    return null;
  if (["price", "availability"].includes(matches[0]) && !(f.length || t.length))
    return null;
  return encode(matches[0], f[0], t[0]);
}
export async function route(ai, text) {
  const direct = fast(text);
  let timer;
  try {
    const prediction = direct
      ? parse(direct)
      : await Promise.race([
          classify(ai, text).then((r) => parse(r.prediction || "")),
          new Promise((resolve) => {
            timer = setTimeout(() => resolve(null), 3000);
          }),
        ]);
    const slots = prediction?.split("|");
    if (slots && slots[4] !== "none" && slots.slice(1, 3).includes(slots[4]))
      return { prediction: null, source: "cloud", action: "ask_shop" };
    const intent = prediction?.split("|")[0];
    return {
      prediction,
      source: direct ? "rules" : "cloud",
      action:
        !intent || intent === "unknown" || intent === "safety"
          ? "ask_shop"
          : "review_intent",
    };
  } catch {
    return { prediction: null, source: "cloud", action: "ask_shop" };
  } finally {
    clearTimeout(timer);
  }
}
