export const REVIEW_PROMPT_INTERVAL_MS = 3 * 24 * 60 * 60 * 1000;

const storageKey = (shop) => `wsc-review-prompt:${shop}`;

/**
 * Whether to ask for a review now. The first call only starts the wait, so a
 * merchant is never asked the first time they open the app. Without working
 * storage it stays false, because there is no way to avoid asking on every visit.
 */
export function isReviewPromptDue(storage, shop, now = Date.now()) {
  try {
    const saved = JSON.parse(storage.getItem(storageKey(shop)) || "null");
    if (saved?.reviewed) return false;
    if (!Number.isFinite(saved?.nextAt)) {
      scheduleReviewPrompt(storage, shop, now);
      return false;
    }
    return now >= saved.nextAt;
  } catch {
    return false;
  }
}

/** Waits another interval before asking again, or stops for good once reviewed. */
export function scheduleReviewPrompt(storage, shop, now = Date.now(), reviewed = false) {
  storage.setItem(
    storageKey(shop),
    JSON.stringify(reviewed ? { reviewed: true } : { nextAt: now + REVIEW_PROMPT_INTERVAL_MS }),
  );
}

/** What to tell a merchant who clicked Rate Us when Shopify didn't open its review window. */
export function getReviewDeclinedNotice(code) {
  switch (code) {
    case "already-open":
    case "open-in-progress":
    case "cancelled":
      return null;
    case "already-reviewed":
      return { message: "You've already reviewed this app. Thank you!", offerLink: false };
    case "recently-installed":
      return { message: "You can rate the app 24 hours after installing it.", offerLink: false };
    case "merchant-ineligible":
      return { message: "Shopify doesn't allow reviews from this account.", offerLink: false };
    default:
      return { message: "Shopify can't open the review window right now.", offerLink: true };
  }
}
