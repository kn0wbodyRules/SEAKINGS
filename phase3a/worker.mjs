import { cases } from "./cases.mjs";
import { classify } from "./intent.mjs";
// Standalone localhost-only fixture runner. No arbitrary messages, no customer route.
const used = new Set();
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const id = Number(url.pathname.slice(1));
    if (
      url.hostname !== "127.0.0.1" ||
      req.method !== "POST" ||
      req.headers.get("X-Test") !== "synthetic" ||
      req.headers.has("Origin") ||
      !Number.isInteger(id) ||
      id < 0 ||
      id >= cases.length * 3 ||
      used.has(id)
    )
      return new Response("Blocked", { status: 403 });
    used.add(id);
    try {
      return Response.json(
        await classify(env.AI, cases[Math.floor(id / 3)][1 + (id % 3)]),
      );
    } catch (e) {
      return Response.json({ error: e.message.slice(0, 220) }, { status: 502 });
    }
  },
};
