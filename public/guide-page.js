// The chat window on the page: sending, Forget me and taste codes. Loaded after app.js.
const guide = $("#guide");
$("#messages").innerHTML = guideIntro;
initAssistant();
function resetGuide() {
  lastSalesQuestion = "";
  choosePrices("shop");
  chatTaste = freshTaste();
  chatRequest?.abort();
  chatRequest = null;
  setSending(false);
  recentGuideItems = [];
  chatLanguage = "en";
  clearGuideMemory();
  $("#messages").innerHTML = guideIntro;
}
function guideNotice(text) {
  const status = document.createElement("p");
  status.className = "notice";
  status.textContent = text;
  $("#messages").append(status);
  $("#messages").scrollTop = $("#messages").scrollHeight;
  return status;
}
// Forget me: deletes the taste note, the taste code and the chat on the server, then starts fresh.
$("#clearGuide").onclick = async () => {
  const ok = await forgetMe();
  resetGuide();
  guideNotice(
    ok
      ? "Done. I've forgotten your tastes, your taste code and our chats."
      : "I couldn't reach the shop's server, so nothing was deleted yet. Please try Forget me again in a moment.",
  );
  $("#query input").focus();
};
// Taste code: carry the taste note to another phone, or back after clearing the browser.
$("#tasteCode").onclick = async () => {
  if (!readVisitor()) {
    guideNotice("Chat with me first so there's something to remember, then ask for your taste code.");
    return;
  }
  let code = readTasteCode();
  if (!code) {
    const { status, body } = await memoryCall("code").catch(() => ({ status: 0 }));
    if (status !== 200) {
      guideNotice(status === 429 ? "Give it a minute and try again." : "I couldn't make a taste code right now. Please try again.");
      return;
    }
    code = body.code;
    writeTasteCode(code);
  }
  const box = document.createElement("div");
  box.className = "reply tasteCard";
  box.innerHTML = `<p>Your taste code is <strong></strong>. On another phone, open Ask Seakings, tap ••• and choose “I have a taste code”, or scan this.</p>${qrSvg(tasteLink(code))}<p class="small">It holds only your ice cream tastes. Anyone with the code can see them, so share it only with yourself.</p><button type="button" class="under" data-copy>Copy the link</button>`;
  box.querySelector("strong").textContent = code;
  box.querySelector("[data-copy]").onclick = async (e) => {
    try {
      await navigator.clipboard.writeText(tasteLink(code));
      e.target.textContent = "Link copied";
    } catch {
      e.target.textContent = "Copy didn't work. Type the code instead.";
    }
  };
  $("#messages").querySelector(".welcome")?.remove();
  $("#messages").append(box);
  box.scrollIntoView({ block: "nearest" });
};
function askForTasteCode(prefill = "") {
  const box = document.createElement("form");
  box.className = "reply tasteCard";
  box.innerHTML = `<p>Type your taste code to bring your tastes to this phone.</p><input aria-label="Taste code" placeholder="SEA-XXXXXX" maxlength="12" autocomplete="off" autocapitalize="characters"><button class="btn dark">Bring back my tastes</button><p class="small" aria-live="polite"></p>`;
  const input = box.querySelector("input"),
    note = box.querySelector(".small");
  input.value = prefill;
  box.onsubmit = async (e) => {
    e.preventDefault();
    const { status, body } = await memoryCall("restore", { code: input.value }).catch(() => ({ status: 0 }));
    if (status === 200) {
      if (body.visitor) writeVisitor(body.visitor);
      writeTasteCode(null);
      box.innerHTML = "";
      const done = document.createElement("p");
      done.textContent = body.likes?.length
        ? "Welcome back! I remember you like " + body.likes.join(", ") + "."
        : "Welcome back! Your taste note is linked to this phone now.";
      box.append(done);
      return;
    }
    note.textContent =
      status === 404 ? "I couldn't find that code. Check the letters and try again."
      : status === 400 ? "Taste codes look like SEA- and 6 letters or numbers."
      : status === 429 ? "Too many tries. Wait a minute, then try again."
      : "I couldn't reach the shop's server. Please try again.";
  };
  $("#messages").querySelector(".welcome")?.remove();
  $("#messages").append(box);
  input.focus();
}
$("#useCode").onclick = () => askForTasteCode();
if (pendingTasteCode) {
  // Opened from a taste code link or QR: offer to bring the tastes back, never do it silently.
  addEventListener("load", () => {
    $("#ask").click();
    askForTasteCode(pendingTasteCode);
  }, { once: true });
}
$("#closeGuide").addEventListener("click", endConversation);

function guideMenuReply(query) {
  const { kind, items, reused, personalised } = recommendWithGuideMemory(query, menu);
  if (kind === "match") {
    const intro = personalised
      ? chatLine("Based on your earlier picks, I’d try these.", "முன்பு கேட்ட சுவைகளில் சில தேர்வுகள்.", "Neenga ketta flavours la idha try pannunga.")
      : reused ? chatLine("Keeping your earlier choice in mind, I found these.", "நீங்கள் முன்பு சொன்னதை வைத்து இவை பொருந்தும்.", "Neenga munnadi ketta maari idhu match aagum.")
      : chatLine("I found " + items[0].name + " for you.", items[0].name + " முயற்சி பண்ணலாமா?", items[0].name + " try pannalama?");
    return showGuideItems(items, intro);
  }
  if (kind !== "unknown") recentGuideItems = [];
  if (kind === "soldOut") return "The matching items are marked sold out.";
  if (kind === "noMatch") {
    return chatLine("I couldn’t find a menu item with that combination. ", "அந்தக் கலவை மெனுவில் கிடைக்கவில்லை. ", "Indha combination menu la illa. ") +
      link("menu", "Browse the menu", "under");
  }
  if (kind === "clarify") {
    return "Tell me which flavours you want together and whether you prefer a falooda, shake, sundae or scoop.";
  }
  return null;
}
$("#query").onsubmit = async (e) => {
  if (chatRequest) {
    e.preventDefault();
    return;
  }
  e.preventDefault();
  const input = $("#query input"),
    raw = input.value.trim(), q = raw.toLowerCase();
  if (!q) return;
  const messages = $("#messages"),
    p = document.createElement("p");
  p.textContent = input.value;
  p.className = "mine";
  messages.querySelector(".welcome")?.remove();
  messages.append(p);
  input.value = "";

  const question = salesQuestion(q);
  const channel = purchaseChannel(q, $("#purchase").value);
  choosePrices(channel);
  const controller = new AbortController();
  chatRequest = controller;
  const pending = document.createElement("div");
  const finish = waitForReply(pending, controller.signal, null, channel);
  messages.append(pending);
  messages.scrollTop = messages.scrollHeight;
  let reply;
  try {
    if (channel !== "zomato" && !printedRows.length && initialCatalogue)
      await initialCatalogue;
    if (controller.signal.aborted) return;
    const catalog = channel === "zomato" ? menu : shopCatalogue(menu, printedRows);
    const previous = recentGuideItems.filter(Boolean)
      .map(p => catalog.find(row => row.id === p.id))
      .filter(p => p && p.status !== "sold_out").slice(0, 3);
    const offline = () => {
      const line = orderHelp(raw) ?? tasteReply(q, catalog, previous);
      if (line) {
        const bubble = document.createElement("span");
        bubble.textContent = line;
        return bubble.innerHTML + chatPicks(recentGuideItems.filter((p) => line.includes(p.name)));
      }
      if (/party|birthday|bulk/.test(q)) return link("party", "Plan a celebration");
      if (/\b(where|location|directions?|address|enga|near)\b/.test(q)) return maps;
      if (/\b(hours?|open|closing)\b/.test(q)) return call;
      const sales = channelRequest(question, catalog, previous, channel);
      if (sales) {
        if (["budget","group"].includes(sales.tool)) lastSalesQuestion = question;
        return salesDisplay({...runSalesTool(sales,catalog,rankGuideProducts(readGuideMemory(),menu,null).map(p=>p.id)),channel},catalog,q);
      }
      return chatFollowUp(q) ?? guideMenuReply(q) ?? chatChoices();
    };
    reply = await cloudGuideReply(raw,controller.signal,offline,previous.map(p=>p.id),channel,catalog);
  } catch {
    reply = "I couldn’t load your picks. Please try again.";
  } finally {
    finish();
    pending.remove();
    if (chatRequest === controller) {
      chatRequest = null;
      setSending(false);
    }
  }
  if (controller.signal.aborted) return;
  messages.insertAdjacentHTML("beforeend", `<div class="reply">${reply}</div>`);
  messages.scrollTop = Math.min(messages.scrollHeight, messages.lastElementChild.offsetTop - 8);
};
