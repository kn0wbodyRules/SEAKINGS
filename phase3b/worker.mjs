import { fixtures } from "./fixtures.mjs";
import { route } from "./router.mjs";
import { classify } from "../phase3a/intent.mjs";
import { fresh } from "./fresh.mjs";
const used = new Set();
export default {
  async fetch(req, env) {
    const url = new URL(req.url),
      id = Number(url.pathname.slice(1));
    if (
      url.hostname !== "127.0.0.1" ||
      req.method !== "POST" ||
      req.headers.get("X-Test") !== "synthetic" ||
      req.headers.has("Origin") ||
      !(fixtures[id] || fresh[id - 180]) ||
      used.has(id) ||
      used.size >= 216
    )
      return new Response("Blocked", { status: 403 });
    used.add(id);
    try {
      if (url.search === "?hybrid") {
        let usage;
        const ai = {
          run: async (...args) => {
            const result = await env.AI.run(...args);
            usage = result.usage;
            return result;
          },
        };
        const result = await route(ai, (fixtures[id] || fresh[id - 180]).text);
        return Response.json({ ...result, usage });
      }
      return Response.json(
        await classify(env.AI, (fixtures[id] || fresh[id - 180]).text),
      );
    } catch (e) {
      return Response.json({ error: e.message.slice(0, 150) }, { status: 502 });
    }
  },
};
