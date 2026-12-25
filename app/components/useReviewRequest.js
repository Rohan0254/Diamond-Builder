import { useEffect } from "react";
import {
  getReviewDeclinedNotice,
  isReviewPromptDue,
  scheduleReviewPrompt,
} from "../lib/review-prompt.js";

const AUTO_PROMPT_DELAY_MS = 5000;

async function requestReview(shopify, shop) {
  let result;
  try {
    result = await shopify.reviews.request();
  } catch (error) {
    console.error("Failed to request a review", error);
    result = { success: false, code: "error" };
  }
  try {
    scheduleReviewPrompt(
      window.localStorage,
      shop,
      Date.now(),
      result.code === "already-reviewed",
    );
  } catch {
    // Without storage the automatic prompt never runs, so there is nothing to delay.
  }
  return result;
}

async function fetchAppStoreUrl() {
  try {
    const response = await fetch("/app/review-link");
    return response.ok ? (await response.json()).url : null;
  } catch {
    return null;
  }
}

/**
 * Opens Shopify's own review window. While `canPrompt` is true it also opens by
 * itself every few days; Shopify decides whether each request is shown.
 * Returns the click handler for a Rate Us button.
 */
export function useReviewRequest(shopify, shop, canPrompt) {
  useEffect(() => {
    if (!shop || !canPrompt) return undefined;
    const timer = setTimeout(() => {
      let due = false;
      try {
        due = isReviewPromptDue(window.localStorage, shop);
      } catch {
        // Browsers that block storage throw on access.
      }
      if (due) requestReview(shopify, shop);
    }, AUTO_PROMPT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [shopify, shop, canPrompt]);

  return async () => {
    const result = await requestReview(shopify, shop);
    if (result.success) return;
    const notice = getReviewDeclinedNotice(result.code);
    if (!notice) return;
    const url = notice.offerLink ? await fetchAppStoreUrl() : null;
    shopify.toast.show(
      notice.message,
      url ? { action: "Open App Store", onAction: () => window.open(url, "_blank") } : {},
    );
  };
}
