import assert from "node:assert/strict";
import test from "node:test";
import {
  REVIEW_PROMPT_INTERVAL_MS,
  getReviewDeclinedNotice,
  isReviewPromptDue,
  scheduleReviewPrompt,
} from "./review-prompt.js";

function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
}

test("asks three days after the first visit, then every three days", () => {
  const storage = memoryStorage();
  assert.equal(REVIEW_PROMPT_INTERVAL_MS, 259_200_000);
  assert.equal(isReviewPromptDue(storage, "a", 0), false);
  assert.equal(isReviewPromptDue(storage, "a", REVIEW_PROMPT_INTERVAL_MS - 1), false);
  assert.equal(isReviewPromptDue(storage, "a", REVIEW_PROMPT_INTERVAL_MS), true);
  scheduleReviewPrompt(storage, "a", REVIEW_PROMPT_INTERVAL_MS);
  assert.equal(isReviewPromptDue(storage, "a", REVIEW_PROMPT_INTERVAL_MS + 1), false);
  assert.equal(isReviewPromptDue(storage, "a", 2 * REVIEW_PROMPT_INTERVAL_MS), true);
});

test("stops asking a store that reviewed, without affecting other stores", () => {
  const storage = memoryStorage();
  isReviewPromptDue(storage, "b", 0);
  scheduleReviewPrompt(storage, "a", 0, true);
  assert.equal(isReviewPromptDue(storage, "a", 100 * REVIEW_PROMPT_INTERVAL_MS), false);
  assert.equal(isReviewPromptDue(storage, "b", REVIEW_PROMPT_INTERVAL_MS), true);
});

test("never asks when storage is blocked", () => {
  const blocked = { getItem() { throw new Error("blocked"); } };
  assert.equal(isReviewPromptDue(blocked, "a", 0), false);
});

test("offers the App Store link only when Shopify limits its own window", () => {
  assert.equal(getReviewDeclinedNotice("cooldown-period").offerLink, true);
  assert.equal(getReviewDeclinedNotice("annual-limit-reached").offerLink, true);
  assert.equal(getReviewDeclinedNotice("already-reviewed").offerLink, false);
  assert.equal(getReviewDeclinedNotice("already-open"), null);
});
