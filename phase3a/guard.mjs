import { classify } from "./intent.mjs";
// For the private prototype only. The raw benchmark intentionally bypasses this gate.
export async function route(ai, message) {
  const text = message.normalize("NFC").trim();
  const handoff = { action: "ask_shop" };
  if (
    !text ||
    text.length > 240 ||
    /allerg|alerg|அலர்ஜ|ஒவ்வாம|nut[- ]?free|gluten|lactose|ingredient|பொருட்கள்|சாப்பிடலாமா|safe\b|intoleran/i.test(
      text,
    )
  )
    return handoff;
  if (/@|(?:\d[ -]?){8}/.test(text)) return handoff;
  try {
    const { prediction } = await Promise.race([
      classify(ai, text),
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("timeout")), 3000),
      ),
    ]);
    if (!prediction || /^(safety|unknown)\|/.test(prediction)) return handoff;
    return { action: "review_intent", prediction };
  } catch {
    return handoff;
  }
}
