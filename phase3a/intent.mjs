export const model = "@cf/google/gemma-4-26b-a4b-it";
const options = [
  "recommend availability price hours directions order celebration safety unknown",
  "none chocolate mango vanilla pista strawberry",
  "any shake falooda scoop sundae",
  null,
  "none chocolate shake falooda scoop sundae",
];
export const system = `Classify an ice cream shop request in English, Tamil or romanised Tamil. Return ONLY one line: intent|flavour|format|budget|exclude
intent: recommend (wants a product), availability (stock), price (asks cost), hours, directions, order (online ordering), celebration (party or bulk), safety (allergy or ingredients), unknown.
flavour: none/chocolate/mango/vanilla/pista/strawberry. format: any/shake/falooda/scoop/sundae. Generic ice cream means any.
budget: maximum rupees as digits, 0 if absent. Never use guest count. exclude: none/chocolate/shake/falooda/scoop/sundae. A negated choice goes ONLY in exclude. No explanations.`;
export function parse(text) {
  const value = String(text)
    .replace(/<think>[\s\S]*?<\/think>/g, "")
    .trim()
    .toLowerCase();
  const fields = value.split("|").map((s) => s.trim());
  return fields.length === 5 &&
    fields.every((f, i) =>
      options[i]
        ? options[i].split(" ").includes(f)
        : /^(0|[1-9]\d{0,4})$/.test(f),
    )
    ? fields.join("|")
    : null;
}
export async function classify(ai, text) {
  const out = await ai.run(model, {
    messages: [
      { role: "system", content: system },
      { role: "user", content: text },
    ],
    chat_template_kwargs: { enable_thinking: false },
    temperature: 0,
    max_tokens: 80,
  });
  return {
    prediction: parse(out.choices?.[0]?.message?.content ?? out.response),
    usage: out.usage,
  };
}
