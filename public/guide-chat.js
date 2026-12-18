let chatRequest;
let recentGuideItems = [];
let chatLanguage = "en";

function chatLine(en, ta, mix) {
  return chatLanguage === "ta" ? ta : chatLanguage === "mix" ? mix : en;
}
function chatChoices() {
  return chatLine(
    "What sounds good today? Something fruity, chocolatey or a drink?",
    "இன்னைக்கு என்ன சாப்பிடலாம்? பழச் சுவையா, சாக்லேட்டா, இல்ல ஷேக்கா?",
    "Innaiku enna mood? Fruity ah, chocolate ah, illa shake ah?",
  );
}
function showGuideItems(items, intro) {
  recentGuideItems = items;
  const note = items.some((item) => item.status !== "available")
    ? chatLine(
        "Check today’s availability on Zomato or with the shop.",
        "இன்று கிடைக்குமா என்று கடையில் அல்லது Zomatoவில் பாருங்கள்.",
        "Innaiku irukkaa nu Zomato la illa shop la check pannunga.",
      )
    : "";
  return (
    "<p>" +
    intro +
    "</p>" +
    items.map(itemRow).join("") +
    (note ? "<p>" + note + "</p>" : "") +
    order
  );
}

function themedReply(action) {
  const styles = {
    fruity: ["Mango Falooda", "Strawberry", "Lychee Wonder", "Raspberry"],
    rich: [
      "Chocolate Factory",
      "Chocolate Sundae",
      "Chococino",
      "Brownie Monster",
    ],
    classic: ["Vanilla", "Butterscotch", "Pista", "Mango"],
    drink: [
      "Mango Milkshake",
      "Cold Coffee",
      "Chocolate Milkshake",
      "Strawberry Milkshake",
    ],
  };
  const names = styles[action];
  if (!names) return chatChoices();
  const items = names
    .map((name) => menu.find((item) => item.name === name))
    .filter((item) => item && item.status !== "sold_out")
    .slice(0, 3);
  if (!items.length) return chatChoices();
  return showGuideItems(
    items,
    chatLine(
      "I’d start with " + items[0].name + ". Want to try a different flavour?",
      "முதலில் " + items[0].name + " முயற்சி பண்ணலாம். வேற சுவை வேண்டுமா?",
      items[0].name + " try pannalama? Vera flavour venuma?",
    ),
  );
}

function chatFollowUp(text) {
  chatLanguage = "en";
  if (/[\u0b80-\u0bff]/.test(text)) chatLanguage = "ta";
  else if (
    /\b(vanum|venum|iruka|epdi|enna|enaku|edhachu|vera|pannunga|vanakkam|romba|saapdanum)\b/.test(
      text,
    )
  )
    chatLanguage = "mix";
  if (/^(hi+|hey+|hello|vanakkam|வணக்கம்)[!. ]*$/.test(text))
    return chatLine("Hi! ", "வணக்கம்! ", "Vanakkam! ") + chatChoices();
  if (/^(thanks|thank you|nandri|நன்றி)[!. ]*$/.test(text))
    return chatLine(
      "You’re welcome! Enjoy your ice cream.",
      "மகிழ்ச்சி! மீண்டும் சந்திப்போம்.",
      "Happy ah enjoy pannunga!",
    );
  if (/^(fruity|chocolatey|classic|a drink|drink)[!. ]*$/.test(text))
    return themedReply(
      text.startsWith("fruit")
        ? "fruity"
        : text.startsWith("choco")
          ? "rich"
          : text.startsWith("classic")
            ? "classic"
            : "drink",
    );
  const pick = text.match(
    /^(?:the )?(first|second|third|1|2|3)(?: one| option)?[!. ]*$/,
  );
  if (pick) {
    const index = { first: 1, second: 2, third: 3 }[pick[1]] || Number(pick[1]);
    const item = recentGuideItems[index - 1];
    return item ? guideMenuReply(item.name) : chatChoices();
  }
  if (
    /^(something else|another one|any others|vera edhachu|வேற ஏதாவது)[?.! ]*$/.test(
      text,
    )
  )
    return anotherGuideReply();
  return null;
}

function anotherGuideReply() {
  const previous = new Set(recentGuideItems.map((item) => item.id));
  const remaining = menu.filter((item) => !previous.has(item.id));
  const items = rankGuideProducts(readGuideMemory(), remaining, null);
  return items.length
    ? showGuideItems(
        items,
        chatLine(
          "Here are some other picks.",
          "வேறு சில தேர்வுகள்.",
          "Vera options inga irukku.",
        ),
      )
    : chatChoices();
}

const conversation = [];
const personalDetails =
  /@|(?:\d[\s()+.-]*){6}|https?:|www\.|\b(?:my name is|my address|my phone|en peru)\b|என் பெயர்/i;

function rememberExchange(question, answer) {
  if (personalDetails.test(question) || personalDetails.test(answer)) return;
  conversation.push([question, answer.replace(/\s+/g, " ").slice(0, 300)]);
  if (conversation.length > 3) conversation.shift();
}

async function cloudGuideReply(text, signal, localReply, picks, sales, channel, catalog) {
  const preferences = sales && ["budget","group","alternative"].includes(sales.tool) ? rankGuideProducts(readGuideMemory(),menu,null).map(item=>item.id) : [];
  const fallback = () => sales ? salesDisplay({...runSalesTool(sales,catalog,preferences),channel},catalog,text) : localReply || (picks.length
    ? chatLine("Which of those picks would you like to hear more about?", "எதைப் பற்றி இன்னும் தெரிஞ்சுக்கணும்?", "Edha pathi innum therinjukanum?")
    : chatChoices());
  if (personalDetails.test(text))
    return "Please leave out personal details. " + chatChoices();
  try {
    const history = conversation.slice();
    const payload = { message: text, history, picks, preferences, channel };
    while (
      history.length &&
      new TextEncoder().encode(JSON.stringify(payload)).length > 1950
    )
      history.shift();
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.any([signal, AbortSignal.timeout(16000)]),
    });
    if (!response.ok || signal.aborted) return fallback();
    const answer = await response.json();
    if (signal.aborted) return fallback();
    if (answer.sales) return salesDisplay(answer.sales, answer.rows, text);
    if (answer.action === "safety")
      return "Please confirm ingredients with the shop." + call;
    if (answer.action === "soldOut")
      return "The matching items are marked sold out.";
    const items = answer.ids.map((id) =>
      menu.find((item) => item.id === id && item.status !== "sold_out"),
    );
    if (items.some((item) => !item)) return fallback();
    const prose = answer.text.replace(
      /\[(\d+-\d+)\]/g,
      (_, id) => items.find((item) => item.id === id).name,
    );
    const node = document.createElement("span");
    node.textContent = prose;
    if (items.length) return showGuideItems(items, node.innerHTML);
    return node.innerHTML;
  } catch {
    return fallback();
  }
}
