// Words people type that aren't on the menu, and the menu word they mean. Add more on their own line.
// Tamil, Tanglish and short forms. The left side is what they type, in small letters.
const menuWordsFor = {
  mango: "mangai manga maanga maambalam mambalam mampazham maampazham மாம்பழம் மாங்கா மாம்பழ",
  chocolate: "choc choco chocolat chaklet choclate chocolateum சாக்லேட் சாக்லெட்",
  strawberry: "straw strawbery ஸ்ட்ராபெர்ரி",
  butterscotch: "bscotch butterscoch butterskotch பட்டர்ஸ்காட்ச்",
  vanilla: "vanila venila vennila வெண்ணிலா வெனிலா",
  pista: "pistha pistachio பிஸ்தா",
  badam: "almond baadam பாதாம்",
  kesar: "saffron kungumapoo குங்குமப்பூ",
  lychee: "litchi lichi லிச்சி",
  pineapple: "annasi anasi அன்னாசி",
  coffee: "kaapi kapi காபி",
  fruit: "pazham palam பழம்",
  falooda: "faluda phalooda falude paluda பலூடா ஃபலூடா",
  milkshake: "shake shakes milk-shake மில்க்ஷேக்",
  "ice cream": "icecream icecreams ice-cream ஐஸ்கிரீம்",
  "family pack": "familypack fampack tub parcel",
  "no sugar added": "sugarless sugarfree sugar-free diabetic",
  brownie: "browny பிரவுனி",
  sundae: "sunday sundaes",
};
const menuWordMap = new Map(Object.entries(menuWordsFor).flatMap(([word, typed]) => typed.split(" ").map((t) => [t, word])));
const inMenuWords = (query) =>
  query
    .toLowerCase()
    .replace(/ice cream/g, "icecream")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => menuWordMap.get(w) ?? w)
    .join(" ");
// Nothing matched at all: the three names closest to what they typed, never an empty page.
function closestDesserts(query, most = 3) {
  const words = inMenuWords(query).split(" ").filter((w) => w.length > 1);
  const far = (m) => {
    const names = menuWords(m).split(/[^\p{L}]+/u).filter(Boolean);
    // Also as one word, for "mangofalooda".
    const typed = words.join(""), whole = m.name.toLowerCase().replace(/[^\p{L}]/gu, "");
    const joined = (lettersApart(typed, whole) / typed.length) * words.length;
    return Math.min(joined, words.reduce((n, w) => n + Math.min(...names.map((x) => lettersApart(w, x.slice(0, w.length + 1)) / w.length)), 0));
  };
  return menu
    .filter((m) => m.status !== "sold_out")
    .map((m) => [far(m), m])
    .sort((a, b) => a[0] - b[0])
    .slice(0, most)
    .map(([, m]) => m);
}
