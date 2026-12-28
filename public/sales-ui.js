let lastSalesQuestion = "";
function salesQuestion(text) {
  const revised = text.match(
    /^(?:instead |now |ippo |இப்ப |make it |what about )?₹?(\d{2,5})(?: rs| rupees|க்கு| kulla)?[?!. ]*$/,
  );
  if (revised && lastSalesQuestion) {
    return lastSalesQuestion.replace(
      /₹\s*\d{2,5}|\d{2,5}(?=\s*(?:rs|rupees|kulla|ரூபா|க்குள்|budget))|(?<=under |below |within |budget )\d{2,5}/i,
      (value) => value.replace(/\d+/, revised[1]),
    );
  }
  return text;
}

function salesDisplay(result, products, text) {
  const language = /[\u0b80-\u0bff]/.test(text)
    ? 1
    : /\b(?:venum|pannunga|evlo|evalo|kulla|naanga|rendu|vera|sollunga|iruka|peruku|la|ah)\b/.test(
          text,
        )
      ? 2
      : 0;
  const say = (...lines) => lines[language];
  const { tool, ids = [], total, minimum } = result;
  const choices = [...new Set(ids)]
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean);
  if (result.channel === "shop" || result.channel === "both") {
    const both = result.channel === "both";
    const label = say("Printed shop menu", "கடை மெனு", "Kadai menu");
    const note = say(
      "Estimated prices. Confirm price and availability at the shop.",
      "தோராய விலை. கடையில் விலையும் இருப்பும் உறுதி செய்யவும்.",
      "Estimate mattum. Kadai la price, stock confirm pannunga.",
    );
    const route = maps + (both ? order : "");
    if (tool === "clarify")
      return say(
        "Which item or budget should I check?",
        "என்ன வேண்டும்? பட்ஜெட் எவ்வளவு?",
        "Enna venum? Budget evlo?",
      );
    if (tool === "over")
      return (
        label +
        " · " +
        say("Minimum", "குறைந்தபட்சம்", "Minimum") +
        " ₹" +
        minimum +
        ". " +
        note +
        route
      );
    if (!choices.length)
      return (
        say(
          "No matching printed price found. Please check with the shop.",
          "கடை மெனுவில் பொருத்தமான விலை கிடைக்கவில்லை.",
          "Kadai menu la matching price kidaikala.",
        ) + call
      );
    recentGuideItems = choices.map((p) => menu.find((m) => m.id === p.id) || p);
    const money = (p) => "₹" + p.shopPrice;
    let intro = label;
    if (tool === "group") intro += " · ₹" + total + " / ₹" + result.budget;
    if (tool === "compare" && choices.length === 2)
      intro +=
        " · " +
        say("Difference", "வித்தியாசம்", "Difference") +
        " ₹" +
        Math.abs(choices[0].shopPrice - choices[1].shopPrice);
    if (tool === "alternative" || tool === "missing")
      intro += " · " + say("Other options", "மாற்றுத் தேர்வுகள்", "Vera options");
    const escape = (value) =>
      value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
    let html = "",
      lines = [];
    for (const p of choices) {
      const n = ids.filter((id) => id === p.id).length;
      const name =
        (n > 1 ? n + " × " : "") +
        p.name +
        (p.variant === "extra" ? " (extra)" : "");
      const price =
        money(p) +
        (n > 1 ? " = ₹" + p.shopPrice * n : "") +
        (p.status === "sold_out" ? " · Sold out" : "") +
        (both ? " · Zomato " + (p.delivery ? "₹" + p.delivery * n : "—") : "");
      html += chatPick(
        p.id,
        '<div class="counter-item"><strong>' +
          escape(name) +
          "</strong>" +
          escape(price) +
          "</div>",
      );
      lines.push(name + " — " + price);
    }
    if (both && tool === "group" && choices.every((p) => p.delivery))
      intro +=
        " · Zomato ₹" +
        ids.reduce(
          (sum, id) => sum + choices.find((p) => p.id === id).delivery,
          0,
        );
    const copy = choices.some((p) => p.status === "sold_out")
      ? ""
      : '<button class="under" data-sales-copy="' +
        encodeURIComponent([intro, ...lines, note].join("\n")) +
        '">Copy shortlist</button>';
    if (both && choices.length === 1 && choices[0].delivery && copy && !["alternative","missing"].includes(tool)) {
      const product = choices[0];
      const quantity = ids.length;
      const subtotal = product.shopPrice * quantity;
      const balance = tool === "group" ? result.budget - subtotal : 0;
      const photoPath = product.id === "0-0" ? "falooda" : "products/" + product.id;
      const title = escape(product.name) + (quantity > 1 ? " × " + quantity : "");
      const savings = balance > 0 ? say("₹"+balance+" under budget at the shop.", "கடையில் ₹"+balance+" மீதம்.", "Kadai la ₹"+balance+" balance.") : "";
      return `<div class="comparison">
        <h3>${title}</h3>
        <div class="food"><img src="assets/${photoPath}.webp" alt=""></div>
        <div class="amounts"><div>${say("Shop","கடை","Kadai")}<strong>₹${subtotal}</strong></div><div>Zomato<strong>₹${quantity * product.delivery}</strong></div></div>
        <b>${savings}</b>
        ${chatPick(product.id, "Add to my order")}
        <small>${say("Estimated prices before fees.", "கட்டணங்களுக்கு முன் தோராய விலை.", "Fees ku munnaadi estimate.")}</small>
        ${maps.replace("Open in Maps " + icon("out"),"Get directions")}
        <div class="more-actions">${copy}${order}</div>
      </div>`;
    }
    return (
      "<p>" +
      intro +
      "</p>" +
      html +
      "<p>" +
      note +
      (both
        ? " Zomato excludes fees, tax and discounts. — = no verified match."
        : "") +
      "</p>" +
      copy +
      route
    );
  }
  if (tool === "clarify")
    return say(
      "Which items should I check? For a group, share the number of people, flavours and total budget.",
      "எத்தனை பேர், என்ன சுவை, மொத்த பட்ஜெட் எவ்வளவு?",
      "Ethana per, enna flavours, total budget evlo?",
    );
  if (tool === "over")
    return (
      say(
        "The lowest estimated Zomato subtotal I found is ₹",
        "குறைந்தபட்ச Zomato மதிப்பீடு ₹",
        "Minimum Zomato estimate ₹",
      ) +
      minimum +
      ". " +
      order
    );
  if (!choices.length && tool === "missing")
    return say(
      "I couldn’t find a listed match for that combination.",
      "அந்தக் கலவை மெனுவில் இல்லை.",
      "Andha combo menu la illa.",
    );
  if (!choices.length)
    return (
      say(
        "I couldn’t verify a match at these prices. Check the latest menu on Zomato.",
        "பொருத்தமான விலையை உறுதி செய்ய முடியவில்லை. Zomatoவில் பாருங்கள்.",
        "Indha price la match confirm panna mudiyala. Zomato la check pannunga.",
      ) + order
    );
  recentGuideItems = choices.map((p) => menu.find((m) => m.id === p.id));
  const lines = [];
  let html = "";
  for (const item of choices) {
    const qty = ids.filter((id) => id === item.id).length;
    const quantity = qty > 1 ? qty + " × " : "";
    const amount = fixedPrice(item)
      ? "₹" +
        item.zomatoPrice +
        (qty > 1 ? " = ₹" + qty * item.zomatoPrice : "")
      : item.hasOptions
        ? "Check options on Zomato"
        : "Check current price";
    const flavourNote =
      tool === "compare" ? salesFlavours(item).join(" + ") : "";
    const status = item.status === "sold_out" ? " · Sold out in shop" : "";
    html +=
      chatPick(item.id, itemRow(menu.find((m) => m.id === item.id))) +
      "<small>" +
      quantity +
      amount +
      status +
      (flavourNote ? " · " + flavourNote : "") +
      "</small>";
    lines.push(quantity + item.name + " — " + amount);
  }
  let intro =
    tool === "missing"
      ? say(
          "I couldn’t find that combination in the requested style. Other desserts with those flavours",
          "அந்த வகையில் இந்தக் கலவை இல்லை. இதே சுவைகளில் மற்ற இனிப்புகள்",
          "Indha style la combination illa. Adhe flavours la vera options",
        )
      : tool === "alternative"
        ? say("Closest alternatives", "மாற்றுத் தேர்வுகள்", "Vera options")
        : tool === "budget"
          ? say(
              "Each fits your budget",
              "ஒவ்வொன்றும் உங்கள் பட்ஜெட்டுக்குள்",
              "Ovvoru item um budget kulla",
            )
          : say("Zomato menu", "Zomato மெனு", "Zomato menu");
  if (
    tool === "alternative" &&
    products.find((p) => p.id === result.base)?.status === "sold_out"
  )
    intro = say(
      "Sold out in shop. Other options",
      "கடையில் தீர்ந்துவிட்டது. வேறு தேர்வுகள்",
      "Shop la sold out. Vera options",
    );
  if (tool === "group")
    intro =
      say("Estimated Zomato subtotal", "Zomato மதிப்பீடு", "Zomato estimate") +
      " · ₹" +
      total +
      " / ₹" +
      result.budget;
  if (
    tool === "compare" &&
    choices.length === 2 &&
    choices.every((item) => fixedPrice(item))
  ) {
    intro +=
      " · " +
      say("Difference", "வித்தியாசம்", "Difference") +
      " ₹" +
      Math.abs(choices[0].zomatoPrice - choices[1].zomatoPrice);
  }
  const note = say(
    "Estimates before taxes, fees and discounts. Confirm availability at checkout.",
    "வரி, கட்டணம், தள்ளுபடிக்கு முன் மதிப்பீடு. Zomatoவில் உறுதி செய்யவும்.",
    "Tax, fees, discount ku munnaadi estimate. Zomato la confirm pannunga.",
  );
  const copy = choices.some((item) => item.status === "sold_out")
    ? ""
    : '<button class="under" data-sales-copy="' +
      encodeURIComponent([intro, ...lines, note].join("\n")) +
      '">Copy shortlist</button>';
  return "<p>" + intro + "</p>" + html + "<p>" + note + "</p>" + copy + order;
}
document.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-sales-copy]");
  if (!button) return;
  const value = decodeURIComponent(button.dataset.salesCopy);
  try {
    await navigator.clipboard.writeText(value);
    button.textContent = "Copied";
  } catch {
    button.replaceWith(document.createTextNode(value));
  }
});
