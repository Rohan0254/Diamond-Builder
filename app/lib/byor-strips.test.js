import assert from "node:assert/strict";
import test from "node:test";
import {
  BYOR_STRIP_STYLES,
  normalizeStripStyle,
  resolveStripStyleInput,
} from "./byor-strips.js";

test("BYOR_STRIP_STYLES defines 5 unique strip designs", () => {
  assert.equal(BYOR_STRIP_STYLES.length, 5);
  assert.deepEqual(
    BYOR_STRIP_STYLES.map((s) => s.id),
    ["1", "2", "3", "4", "5"],
  );
});

test("normalizeStripStyle keeps valid IDs and defaults invalid inputs to '1'", () => {
  assert.equal(normalizeStripStyle("3"), "3");
  assert.equal(normalizeStripStyle(5), "5");
  assert.equal(normalizeStripStyle(" 2 "), "2");
  assert.equal(normalizeStripStyle("99"), "1");
  assert.equal(normalizeStripStyle(null), "1");
  assert.equal(normalizeStripStyle(undefined), "1");
});

test("resolveStripStyleInput matches IDs and Sidekick style keywords", () => {
  assert.equal(resolveStripStyleInput("4"), "4");
  assert.equal(resolveStripStyleInput("pill"), "2");
  assert.equal(resolveStripStyleInput("Mini-Cart"), "3");
  assert.equal(resolveStripStyleInput("Editorial"), "4");
  assert.equal(resolveStripStyleInput("Switchable"), "5");
  assert.equal(resolveStripStyleInput("Style 2"), "2");
  assert.equal(resolveStripStyleInput("unknown style"), null);
});
