import { hard, blind, final } from "./samples.mjs";
import { route } from "../phase3b/router.mjs";
const used = new Set();
export default {
  async fetch(req, env) {
    const url = new URL(req.url),
      match = url.pathname.match(/^\/(hard|blind|final)\/(0|[1-9]\d?)$/);
    const sample = match && { hard, blind, final }[match[1]][match[2]];
    if (
      !sample ||
      url.hostname !== "127.0.0.1" ||
      req.method !== "POST" ||
      req.headers.get("X-Test") !== "synthetic" ||
      req.headers.has("Origin") ||
      used.has(url.pathname)
    )
      return new Response("Blocked", { status: 403 });
    used.add(url.pathname);
    return Response.json(await route(env.AI, sample.text));
  },
};
