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
    items.map((m) => chatPick(m.id, itemRow(m))).join("") +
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

// Names are fine (they're only used in the current chat). Contact details stay out.
const contactDetails =
  /@|(?:\d[\s()+.-]*){6}|https?:|www\.|\b(?:my address|my phone)\b/i;
const personalDetails =
  /@|(?:\d[\s()+.-]*){6}|https?:|www\.|\b(?:my name is|my address|my phone|en peru)\b|என் பெயர்/i;

async function cloudGuideReply(text, signal, offline, picks, channel, catalog) {
  if (
    /allerg|alerg|intoleran|peanut|cashew|nut[ -]?free|diabet|அலர்ஜ|முந்திரி|வேர்க்கடலை|nuts? free|gluten|ingredient|egg|dairy|\bveg\b|\bsafe\b|sugar|lactose|ஒவ்வாம|முட்டை|muttai|othuk/i.test(
      text,
    )
  )
    return "Please confirm ingredients with the shop." + call;
  // The Worker is the one brain. This simple guide only answers when the shop can't be reached.
  const fallback = () =>
    signal.aborted
      ? ""
      : "<small>No connection right now · simple guide</small><br>" + offline();
  if (contactDetails.test(text))
    return "Please leave out phone numbers, email addresses and links. " + chatChoices();
  try {
    const preferences = rankGuideProducts(readGuideMemory(), menu, null).map(
      (p) => p.id,
    );
    noteNickname(text);
    // The Worker keeps the conversation, so only the visitor token is sent, never history.
    const payload = { message: text, picks, preferences, channel, visitor: readVisitor() };
    if (chatNickname) payload.nickname = chatNickname;
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
    });
    if (response.status === 429 && !signal.aborted)
      return chatLine(
        "You're typing faster than I can scoop. Give me a few seconds and send that again.",
        "கொஞ்சம் பொறுங்க, சில வினாடிகளில் மீண்டும் அனுப்புங்க.",
        "Konjam wait pannunga, few seconds la thirumba anuppunga.",
      );
    if (!response.ok || signal.aborted) return fallback();
    const answer = await response.json();
    if (signal.aborted) return fallback();
    if (answer.visitor) writeVisitor(answer.visitor);
    chatTouched = true;

    if (answer.action === "safety")
      return "Please confirm ingredients with the shop." + call;
    if (answer.action === "soldOut")
      return "The matching items are marked sold out.";
    const items = (answer.ids || []).map((id) =>
      catalog.find((item) => item.id === id && item.status !== "sold_out"),
    );
    if (items.some((item) => !item)) return fallback();
    const prose = (answer.text || "").replace(
      /\[(\d+-\d+|shop-[a-z0-9-]{1,80})\]/g,
      (_, id, offset, source) => {
        const item = items.find((item) => item.id === id);
        const before = guideText(source.slice(0, offset))
          .split(/[.!?,;\n]/)
          .at(-1)
          .trim()
          .split(/\s+/)
          .slice(-3)
          .join(" ");
        const flavours = salesFlavours(item);
        const kind = item.kind ?? id.split("-")[0];
        if (
          before.endsWith(guideText(item.name)) ||
          (flavours.length === 1 &&
            guideKeys(guideFlavours, before).includes(flavours[0]) &&
            guideKeys(guideFormats, before).includes(kind))
        )
          return "";
        return item.name;
      },
    );
    const node = document.createElement("span");
    node.textContent = prose
      .replace(/ +([.,?!])/g, "$1")
      .replace(/ {2,}/g, " ")
      .trim();
    if (items.length) {
      recentGuideItems = items;
      const wanted = guideKeys(guideFlavours, guideText(text));
      if (
        wanted.length &&
        wanted.every((f) => salesFlavours(items[0]).includes(f))
      )
        recommendWithGuideMemory(text, menu);
    }
    if (answer.sales) {
      if (["budget", "group"].includes(answer.sales.tool))
        lastSalesQuestion = salesQuestion(guideText(text));
      return (
        (node.innerHTML ? "<p>" + node.innerHTML + "</p>" : "") +
        salesDisplay(answer.sales, answer.rows, text) +
        rememberedNote(answer.remembered)
      );
    }
    const action = {
      map: () => maps,
      order: () => order,
      call: () => call,
      party: () => link("party", "Plan a celebration"),
    }[answer.action];
    return node.innerHTML + chatPicks(items) + (action ? action() : "") + rememberedNote(answer.remembered);
  } catch {
    return fallback();
  }
}

// A quiet line that says what Ask Seakings will remember. Flavour words only.
function rememberedNote(saved) {
  if (!saved) return "";
  const parts = [];
  if (saved.likes?.length) parts.push("you like " + saved.likes.join(", "));
  if (saved.avoid?.length) parts.push("you skip " + saved.avoid.join(", "));
  if (saved.group) parts.push("you usually come as " + saved.group);
  if (saved.budget) parts.push("budget around ₹" + saved.budget);
  if (!parts.length) return "";
  const line = document.createElement("small");
  line.className = "remembered";
  line.textContent = "Saved to your taste note: " + parts.join(" · ");
  return line.outerHTML;
}

function freshTaste() {
  return { format: null, likes: [], avoid: [], seen: new Set(), asked: false };
}
let chatTaste = freshTaste();

// Only retain recognised constraints for this open chat. Raw turns stay bounded.
function tasteReply(q, catalog, previous) {
  const t = guideText(q)
    .replace(/[.!?\\]+$/g, "")
    .trim();
  if (
    personalDetails.test(q) ||
    /allerg|alerg|intoleran|peanut|cashew|(?<![a-z])(?:pea|wal|hazel|chest|ground)?nuts?\b|diabet|அலர்ஜ|முந்திரி|வேர்க்கடலை|gluten|ingredient|egg|dairy|\bveg\b|safe\b|sugar|lactose|ஒவ்வாம|முட்டை|muttai|othuk|pregnan|party|birthday|bulk/.test(
      q,
    )
  )
    return null;
  if (/[\u0b80-\u0bff]/.test(t)) chatLanguage = "ta";
  else if (
    /\b(?:venum|venda\w*|pidik\w*|pudik\w*|enak\w*|enna|edha\w*|soll\w*|pann\w*|vera|illai|illa|iruk\w*|yen|aama|seri|ah|la|vanakkam|maari|mattum|konjam|theriyala)\b/.test(
      t,
    )
  )
    chatLanguage = "mix";
  else if (
    /\b(?:i|want|like|what|please|hey|hello|suggest|recommend|why|instead|anything)\b/.test(
      t,
    )
  )
    chatLanguage = "en";
  const ask = () => {
    chatTaste.asked = true;
    return chatTaste.format
      ? chatLine(
          "Which flavour would you like — chocolate, something fruity, or another favourite?",
          "எந்தச் சுவை பிடிக்கும்? சாக்லேட்டா, பழச் சுவையா, வேற ஏதாவதா?",
          "Endha flavour pidikkum? Chocolate ah, fruity ah, illa vera edhavatha?",
        )
      : chatChoices();
  };
  if (/^(start over|reset|new chat|முதலில் இருந்து|thirumba start)$/.test(t)) {
    chatTaste = freshTaste();
    recentGuideItems = [];
    return ask();
  }
  if (
    /why.*ask|didn.?t.*ask|don.?t.*(?:repeat|reply|menu|again)|stop.*(?:menu|repeat)|same menu|sam emenu|கேட்கல|திரும்ப.*மெனு|kekkal|kekkala|same.*vendam/.test(
      t,
    )
  ) {
    recentGuideItems = [];
    chatTaste.likes = [];
    return (
      chatLine(
        "Sorry, I jumped ahead. ",
        "மன்னிக்கவும், அவசரப்பட்டுட்டேன். ",
        "Sorry, naan avasarapattuten. ",
      ) + ask()
    );
  }
  if (/^(?:hi+|hello+|hey+|vanakkam|வணக்கம்|ஹாய்|ஹலோ|hi buddy)$/.test(t)) {
    chatTaste.likes = [];
    recentGuideItems = [];
    return chatLine("Hey! ", "வணக்கம்! ", "Vanakkam! ") + ask();
  }
  if (/^(?:thanks|thank you|நன்றி|nandri)$/.test(t))
    return chatLine("Anytime!", "மகிழ்ச்சி!", "Sandhosham!");
  if (/^(?:s|yes|yeah|ok|okay|aama|seri|ஆம்|ஆமா|சரி)?$/.test(t)) {
    if (previous.length && !chatTaste.asked)
      return chatLine(
        "Would you like the price, or should we try another flavour?",
        "விலை தெரியணுமா, வேற சுவை பார்க்கலாமா?",
        "Price venuma, illa vera flavour paakalaama?",
      );
    return chatTaste.asked
      ? chatLine(
          "Even one flavour is enough. What do you usually go for?",
          "ஒரு சுவை சொன்னாலே போதும். வழக்கமா என்ன விரும்புவீங்க?",
          "Oru flavour sonna podhum. Usually enna pidikkum?",
        )
      : ask();
  }
  let flavours = guideKeys(guideFlavours, t);
  const formats = guideKeys(guideFormats, t);
  const format =
    formats[0] ?? (/ice[ -]?creams?|ஐஸ்\s*கிரீம்/.test(t) ? "3" : null);
  const fruity = /fruit[y]?|பழச்|பழம்|pazham/.test(t);
  const more =
    /^(?:more|other options|something else|another one|vera.*|வேற.*|anything else|show more)$/.test(
      t,
    );
  const surprise =
    /surprise me|anything is fine|you (?:choose|pick)|edhuvena|எதுவும் சரி/.test(
      t,
    );
  if (
    /₹|\d|price|cost|rate|budget|compare|difference|sold out|delivery|zomato|order|shop|address|where|hours|open|location|direction|evlo|evalo|kulla|விலை|எவ்வளவு|கடை|ரூபா|எவ்ளோ|which one|second|first|last one|favourite[s]? from|usual|last time/.test(
      t,
    )
  )
    return null;
  if (
    catalog.some(
      (p) =>
        guideText(p.name) === t &&
        (p.status === "sold_out" || !flavours.length),
    )
  )
    return null;
  if (previous.length && /^(why|why that|why this|yen|ஏன்)$/.test(t)) {
    const matches = salesFlavours(previous[0]).filter((f) =>
      chatTaste.likes.includes(f),
    );
    if (!matches.length) return null;
    return (
      chatLine(
        "I picked it because it matches your preference for ",
        "நீங்க விரும்பிய சுவை இதுல இருக்கு — ",
        "Neenga ketta flavour idhula irukku — ",
      ) +
      matches.join(" + ") +
      "."
    );
  }
  // A correction is different from a request for both flavours together.
  if (flavours.length === 2) {
    const parts = t.split(
      /\s*(?:,| but | instead |vendam|venam|வேண்டாம்|பிடிக்கல|வேணாம்)\s*/,
    );
    if (
      parts.length === 2 &&
      /^(?:no |not |i don.?t like )|vendam|venam|வேண்டாம்|பிடிக்கல|வேணாம்/.test(t)
    ) {
      const reject = guideKeys(guideFlavours, parts[0]),
        keep = guideKeys(guideFlavours, parts[1]);
      if (reject.length === 1 && keep.length === 1) {
        chatTaste.avoid = [...new Set([...chatTaste.avoid, ...reject])];
        flavours = keep;
      }
    }
  }
  if (
    formats.length > 1 ||
    flavours.length > 1 ||
    /\b(?:why|how|when|describe|explain|difference|between|what is|tell me about)\b/.test(
      t,
    )
  )
    return null;
  const negative =
    /\b(?:no|not|without|except|hate|dislike|don.?t like|avoid|vendam|venaam|venam|pidikala|pudikala|pidikkathu|pidikadhu)\b|வேண்டாம்|வேணாம்|பிடிக்கல|பிடிக்காது|இல்லாமல்/.test(
      t,
    );
  if (negative && guideKeys(guideFlavours, t).length < 2) {
    if (flavours.length)
      chatTaste.avoid = [...new Set([...chatTaste.avoid, ...flavours])];
    else if (format) chatTaste.format = null;
    else if (previous.length) previous.forEach((p) => chatTaste.seen.add(p.id));
    chatTaste.likes = [];
    recentGuideItems = [];
    return chatLine(
      "Got it. What would you prefer instead?",
      "சரி. அதற்கு பதிலா என்ன பிடிக்கும்?",
      "Seri, adhukku badhila enna pidikkum?",
    );
  }
  if (
    !format &&
    !flavours.length &&
    !fruity &&
    !more &&
    !surprise &&
    !/^drinks?$/.test(t)
  ) {
    if (
      /suggest|recommend|something sweet|dessert|help me choose|what should i|what can i|options|venum|enna try|sollunga|பரிந்துரை|வேணும்|வேண்டும்|என்ன சாப்பிட|என்ன வாங்க/.test(
        t,
      )
    )
      return ask();
    return null;
  }
  if (format) chatTaste.format = format;
  if (!format && /^drinks?$/.test(t)) chatTaste.format = "6";
  if (flavours.length)
    chatTaste.avoid = chatTaste.avoid.filter((f) => !flavours.includes(f));
  if (flavours.length || fruity)
    chatTaste.likes =
      fruity && !flavours.length
        ? ["mango", "strawberry", "lychee", "pineapple"]
        : flavours;
  if (!chatTaste.likes.length && !surprise && !more) return ask();
  if (more && !previous.length && !chatTaste.likes.length) return ask();
  if (more) previous.forEach((p) => chatTaste.seen.add(p.id));
  if (!catalog.length)
    return chatLine(
      "I couldn’t load the shop menu. Please try again in a moment.",
      "கடை மெனுவைத் திறக்க முடியவில்லை. சிறிது நேரத்தில் மீண்டும் முயற்சி செய்யுங்கள்.",
      "Kadai menu load aagala. Konjam neram kazhichu try pannunga.",
    );
  const choices = catalog.filter((p) => {
    if (
      p.pack ||
      p.status === "sold_out" ||
      p.name.includes("·") ||
      (more && chatTaste.seen.has(p.id))
    )
      return false;
    if (chatTaste.format && (p.kind ?? p.id.split("-")[0]) !== chatTaste.format)
      return false;
    const fs = salesFlavours(p);
    return (
      !chatTaste.avoid.some((f) => fs.includes(f)) &&
      (!chatTaste.likes.length || chatTaste.likes.some((f) => fs.includes(f)))
    );
  });
  if (!choices.length) {
    recentGuideItems = [];
    chatTaste.asked = true;
    if (more)
      return chatLine(
        "I couldn’t find another match. Which other flavour would you try?",
        "மேலும் பொருத்தமானது கிடைக்கவில்லை. வேற எந்தச் சுவை பார்க்கலாம்?",
        "Vera match kidaikala. Vera endha flavour try pannalaam?",
      );
    return chatLine(
      "I couldn’t find a match on this menu. Want to change the flavour or dessert type?",
      "இந்த மெனுவில் பொருத்தமானது கிடைக்கவில்லை. சுவையை மாற்றலாமா, வேறு வகை பார்க்கலாமா?",
      "Indha menu la match kidaikala. Flavour maathalama, illa vera type paakalaama?",
    );
  }
  const ranked = rankGuideProducts(
    readGuideMemory(),
    choices.map((p) => (p.c ? p : { ...p, c: { id: p.kind } })),
    null,
  );
  const pick =
    choices.find((p) => guideText(p.name) === t) ??
    ranked[0] ??
    choices.find((p) => chatTaste.likes.includes(guideText(p.name))) ??
    choices[0];
  recentGuideItems = [pick];
  chatTaste.seen.add(pick.id);
  chatTaste.asked = false;
  if (flavours.length) {
    // Never learn the rejected half of "not mango, chocolate".
    recommendWithGuideMemory(
      [flavours[0], guideFormatNames[chatTaste.format]]
        .filter(Boolean)
        .join(" "),
      menu,
    );
  }
  return chatLine(
    "How about " + pick.name + "? Want the price or another option?",
    pick.name + " எப்படி? விலை சொல்லவா, வேறு ஏதாவது பார்க்கலாமா?",
    pick.name + " epdi? Price sollava, illa vera option paakalaama?",
  );
}
