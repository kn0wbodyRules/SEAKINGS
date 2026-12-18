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
  /allerg|alerg|ஒவ்வாம|அலர்ஜ|lactose|gluten|லாக்டோஸ்|முட்டை|egg\b|muttai|ingredients?|பொருட்கள|peanut|வேர்க்கடலை|முந்திரி|cashew|mundhiri|ஒத்துக்கா|othuka|dairy|nut[ -]?free|safe\b|intoleran|cross.contact/;
const party =
  /birthday|bday|party|wedding|function|bulk|cater|kalyanam|kalyanath|பிறந்தநாள|கல்யாண|விழா|மொத்தமா|விருந்து/;
const intents = {
  hours: /\bopen(?:ing)?\b|clos(?:e|ing)|hours|திற|மூட|moodu|thora[nk]/,
  directions:
    /directions?|maps? pin|address|landmark|which way|how far|முகவரி|இருப்பிடம்|வழி|அடையாளம்|தூரம்|பக்கமா|vazhi|thooram|pakkama/,
  order: /zomato|சொமேட்டோ|delivery|டெலிவரி|online|ஆன்லை/,
  price: /price|cost|how much|charge for|\brate\b|evlo|vilai|விலை|எவ்வளவு|ரேட்டு/,
  availability:
    /stock|sell out|sold out|run out|left\b|still have|still get|irukk?a|kedaik|mudinj|இருக்கா|கிடைக்குமா|காலியா|வந்துடு|தீர்ந்த/,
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
    /parking|bike stand|பைக் நிறுத்த|part time|job |வேலை|விண்ணப்ப|wi.?fi|வைஃபை|taxi|டாக்ஸி|who owns|owner|யாருடையது/.test(
      s,
    )
  )
    return encode("unknown");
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
    const prediction =
      direct ||
      (await Promise.race([
        classify(ai, text).then((r) => parse(r.prediction || "")),
        new Promise((resolve) => {
          timer = setTimeout(() => resolve(null), 3000);
        }),
      ]));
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
