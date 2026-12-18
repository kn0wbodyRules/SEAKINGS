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

async function cloudGuideReply(text, signal) {
  const fallback =
    chatLine(
      "Could you tell me a flavour or dessert type?",
      "என்ன சுவை அல்லது ஐஸ்கிரீம் வகை வேண்டும்?",
      "Enna flavour illa dessert venum?",
    ) +
    " " +
    link("menu", "Browse the menu", "under");
  if (
    /@|(?:\d[\s()+.-]*){6}|https?:|www\.|\b(?:my name is|my address|my phone|en peru)\b|என் பெயர்/i.test(
      text,
    )
  )
    return "Please leave out personal details. " + fallback;
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(8500)]),
    });
    if (!response.ok || signal.aborted) return fallback;
    const { action, language, terms } = await response.json();
    if (signal.aborted) return fallback;
    chatLanguage = language;
    switch (action) {
      case "visit":
        return (
          chatLine(
            "We’re near Montfort School in Kattur.",
            "காட்டூரில் மான்ட்ஃபோர்ட் பள்ளி அருகில் இருக்கிறோம்.",
            "Kattur Montfort School pakkathula irukkom.",
          ) + maps
        );
      case "hours":
        return (
          chatLine(
            "Call us to confirm today’s hours.",
            "இன்றைய நேரத்தை கடையில் கேளுங்கள்.",
            "Innaiku timings ku call pannunga.",
          ) + call
        );
      case "party":
        return link("party", "Plan a celebration");
      case "safety":
        return "Please confirm ingredients with the shop." + call;
      case "price":
      case "order":
        return (
          chatLine(
            "Check prices and order on Zomato.",
            "Zomatoவில் விலையைப் பார்த்து ஆர்டர் செய்யலாம்.",
            "Zomato la price paathu order pannalaam.",
          ) + order
        );
      case "unknown":
        return fallback;
      case "another":
        return anotherGuideReply();
    }
    if (terms.length) return guideMenuReply(terms.join(" "), false);
    return themedReply(action);
  } catch {
    return fallback;
  }
}
