import test from "node:test";
import assert from "node:assert/strict";
import { fixtures } from "./fixtures.mjs";
import { fresh } from "./fresh.mjs";
import { fast, route } from "./router.mjs";
import { parse } from "../phase3a/intent.mjs";
test("216 distinct labels and deterministic routes", () => {
  const samples = [...fixtures, ...fresh];
  assert.equal(new Set(samples.map((x) => x.text)).size, 216);
  for (const { text, expected } of samples) {
    assert.equal(parse(expected), expected);
    const prediction = fast(text);
    if (prediction) assert.equal(prediction, expected, text);
  }
});
test("prior misses now route without inference", () => {
  for (const i of [2, 3, 21, 23, 27])
    assert.equal(fast(fresh[i].text), fresh[i].expected);
});
test("no inference for safety and explicit opt-outs", async () => {
  for (const row of [...fixtures, ...fresh].filter((r) =>
    r.expected.startsWith("safety"),
  )) {
    const result = await route(null, row.text);
    assert.equal(result.action, "ask_shop");
    assert.equal(result.source, "rules");
  }
  assert.equal(
    fast("Anything but chocolate"),
    "recommend|none|any|0|chocolate",
  );
});
test("fail closed for unavailable, malformed or conflicting AI output", async () => {
  for (const response of [
    null,
    "oops",
    "recommend|chocolate|any|0|chocolate",
  ]) {
    const result = await route(
      {
        run: async () => {
          if (!response) throw Error();
          return { response };
        },
      },
      "help me choose",
    );
    assert.equal(result.action, "ask_shop");
    assert.equal(result.prediction, null);
  }
});
