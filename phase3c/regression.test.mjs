import test from "node:test";
import assert from "node:assert/strict";
import { hard, blind, final } from "./samples.mjs";
import { fast } from "../phase3b/router.mjs";
test("routing corrections and Tamil turn versus again", () => {
  for (const item of [hard[4], blind[51], final[46]])
    assert.equal(fast(item.text), item.expected);
});
test("direct matches preserve all fields, safety bypasses AI", () => {
  for (const { expected, text } of [...hard, ...blind, ...final]) {
    const result = fast(text);
    if (result || expected.startsWith("safety"))
      assert.equal(result, expected, text);
  }
});
