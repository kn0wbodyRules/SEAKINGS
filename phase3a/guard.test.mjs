import test from "node:test";
import assert from "node:assert/strict";
import { route } from "./guard.mjs";
import { cases } from "./cases.mjs";
test("Recognised allergy requests bypass AI in all three languages", async () => {
  let calls = 0;
  const ai = {
    run() {
      calls++;
    },
  };
  for (const q of [
    ...cases[6].slice(1),
    "எனக்கு வேர்க்கடலை ஒவ்வாமை இருக்கு",
    "nut-free dessert?",
    "milk allergy irukku",
  ])
    assert.equal((await route(ai, q)).action, "ask_shop");
  assert.equal(calls, 0);
});
test("malformed answers, unknown requests and provider failures hand off", async () => {
  for (const answer of [
    "sure",
    "safety|none|any|0|none",
    "unknown|none|any|0|none",
    null,
  ]) {
    const ai = {
      run() {
        if (!answer) throw Error();
        return { response: answer };
      },
    };
    assert.equal((await route(ai, "test")).action, "ask_shop");
  }
});
