// Shared BYOR catalog. Prices are server-controlled USD amounts.
export const CURRENCY_CODE = "USD";
export const BILLING_INTERVAL = "EVERY_30_DAYS";
/** Default free trial on paid plans; 0 means no trial. The live value is on each `Plan` row. */
export const TRIAL_DAYS = 0;
export const PLAN_KEYS = ["free", "basic", "advance"];
const UPLOAD_LIMIT_MB = null;

/** e.g. "10%", "up to 1,000" or "100%"; what a plan shows of a store's own diamonds. */
function ownDiamondsShown({ ownInventoryPercent = 100, ownInventoryMax = null }) {
  return ownInventoryMax
    ? "up to " + ownInventoryMax.toLocaleString("en-US")
    : ownInventoryPercent + "%";
}

const MARKUP_LIMITS_BY_PLAN = Object.freeze({
  free: {
    maxTiers: 2,
    allowCaratMode: false,
    allowRoundOff: false,
    allowStrikethrough: false,
    allowFlatStrikethrough: false,
  },
  basic: {
    maxTiers: 5,
    allowCaratMode: true,
    allowRoundOff: true,
    allowStrikethrough: true,
    allowFlatStrikethrough: true,
  },
  advance: {
    maxTiers: null,
    allowCaratMode: true,
    allowRoundOff: true,
    allowStrikethrough: true,
    allowFlatStrikethrough: true,
  },
});

export function getMarkupLimitsForPlan(entitlementsOrKey) {
  if (typeof entitlementsOrKey === "string") {
    const k = entitlementsOrKey.trim().toLowerCase();
    return { ...(MARKUP_LIMITS_BY_PLAN[k] || MARKUP_LIMITS_BY_PLAN.free) };
  }
  const ml = entitlementsOrKey?.markupLimits;
  if (ml && typeof ml === "object") {
    return {
      maxTiers: ml.maxTiers == null ? null : Math.max(1, Math.floor(Number(ml.maxTiers) || 1)),
      allowCaratMode: Boolean(ml.allowCaratMode),
      allowRoundOff: Boolean(ml.allowRoundOff),
      allowStrikethrough: Boolean(ml.allowStrikethrough),
      allowFlatStrikethrough: Boolean(ml.allowFlatStrikethrough),
    };
  }
  return { ...MARKUP_LIMITS_BY_PLAN.advance };
}

// Only list what the app does. `ownInventoryPercent`, `ownInventoryMax` and
// `uploadLimitMb` are enforced by app/data/own-diamond-limits.js.
export const PLANS = [
  { key:"free", name:"Free", price:0, annualPrice:0, ownPercent:10, ownMax:null },
  { key:"basic", name:"Basic", price:39, annualPrice:390, ownPercent:100, ownMax:1000 },
  { key:"advance", name:"Advance", price:110, annualPrice:1100, ownPercent:100, ownMax:null },
].map(({ ownPercent, ownMax, ...plan }) => {
  const entitlements = {
    builders:true, appearanceManager:true,
    ownInventoryPercent:ownPercent, ownInventoryMax:ownMax, uploadLimitMb:UPLOAD_LIMIT_MB,
    markupLimits: { ...(MARKUP_LIMITS_BY_PLAN[plan.key] || MARKUP_LIMITS_BY_PLAN.free) },
  };
  return {
    ...plan, currency:CURRENCY_CODE, interval:BILLING_INTERVAL,
    trialDays:plan.price === 0 ? 0 : TRIAL_DAYS,
    description:plan.price === 0 ? "Explore with sample diamonds" : "Build your jewelry shopping experience",
    popular:plan.key === "advance",
    features:["Ring Builder", "Appearance Manager",
      UPLOAD_LIMIT_MB
        ? "Own diamonds (" + UPLOAD_LIMIT_MB + "MB upload): " + ownDiamondsShown(entitlements) + " shown"
        : "Own diamonds: " + ownDiamondsShown(entitlements) + " shown"],
    entitlements,
  };
});
/** Rows with `value` show text; the others show a tick when the plan includes them. */
export const COMPARISON_ROWS = [
  {key:"builders",label:"Ring Builder"},
  {key:"appearanceManager",label:"Appearance Manager"},
  {key:"ownInventoryPercent",label:"Own diamonds shown",value:ownDiamondsShown},
  {key:"uploadLimitMb",label:"CSV upload size",value:(e) => (e.uploadLimitMb ? e.uploadLimitMb + " MB" : "Unlimited")},
];
export const TRIAL_ROW_LABEL = "Trial duration";

export function withBillingCycle(plan, cycle = "monthly") {
  if (cycle !== "monthly" && cycle !== "yearly") throw new Error("Invalid billing cycle");
  if (cycle === "yearly" && plan.price > 0 && !(plan.annualPrice > 0)) throw new Error("Annual billing is unavailable for this plan");
  return {...plan, price:cycle === "yearly" ? plan.annualPrice ?? 0 : plan.price,
    interval:cycle === "yearly" ? "ANNUAL" : BILLING_INTERVAL};
}

export function getPlan(planKey, plans = PLANS) {
  if (typeof planKey !== "string") return null;
  return plans.find((plan) => plan.key === planKey) ?? null;
}

/** Strict validation for plan keys coming from the client. */
export function isValidPlanKey(planKey, plans = PLANS) {
  return getPlan(planKey, plans) !== null;
}

/**
 * Safely serializable plan data for the browser. Deliberately mirrors exactly
 * the fields the UI needs and nothing else.
 */
export function getPublicPlans(plans = PLANS) {
  return plans.map((plan) => ({
    key: plan.key,
    name: plan.name,
    price: Number(plan.price ?? 0),
    annualPrice: plan.annualPrice == null ? null : Number(plan.annualPrice),
    currency: plan.currency ?? CURRENCY_CODE,
    interval: plan.interval ?? BILLING_INTERVAL,
    trialDays: Number(plan.trialDays ?? TRIAL_DAYS),
    description: plan.description ?? "",
    popular: Boolean(plan.popular),
    features: Array.isArray(plan.features) ? [...plan.features] : [],
    entitlements: { ...(plan.entitlements ?? {}) },
  }));
}

/** Formats a plan's monthly price for display, e.g. `$9.99`. */
export function formatPrice(plan) {
  const amount = Number(plan?.price ?? 0);
  const currency = plan?.currency ?? CURRENCY_CODE;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

/**
 * Finds a local plan matching an authoritative recurring price/currency pair
 * returned by Shopify. Used when reconciling a subscription we did not create
 * locally (for example, created on another device). Pass the live plan list so
 * matching uses database prices.
 */
export function findPlanByPrice(amount, currencyCode, plans = PLANS) {
  const numericAmount = Number(amount);
  const code = (currencyCode ?? CURRENCY_CODE).toUpperCase();
  return (
    plans.find(
      (plan) =>
        (Math.abs(Number(plan.price) - numericAmount) < 0.001 || (plan.annualPrice != null && Math.abs(Number(plan.annualPrice) - numericAmount) < 0.001)) &&
        String(plan.currency ?? CURRENCY_CODE).toUpperCase() === code,
    ) ?? null
  );
}

/**
 * Normalizes a `Plan` database row into the in-app plan shape. Null-safe: any
 * missing/invalid field falls back to a sensible default so a hand-edited row
 * can never crash the pricing page.
 */
export function normalizePlan(row) {
  if (!row || typeof row !== "object") return null;
  return {
    key: String(row.key),
    name: String(row.name ?? row.key ?? ""),
    price: Number.isFinite(Number(row.price)) ? Number(row.price) : 0,
    annualPrice: row.annualPrice == null ? null : Number(row.annualPrice),
    currency: row.currency ?? CURRENCY_CODE,
    interval: row.interval ?? BILLING_INTERVAL,
    trialDays: Number.isFinite(Number(row.trialDays))
      ? Number(row.trialDays)
      : TRIAL_DAYS,
    description: row.description ?? "",
    popular: Boolean(row.popular),
    features: Array.isArray(row.features) ? row.features.map(String) : [],
    entitlements:
      row.entitlements && typeof row.entitlements === "object"
        ? { ...row.entitlements }
        : {},
    position: Number.isFinite(Number(row.position)) ? Number(row.position) : 0,
    active: row.active !== false,
  };
}

/**
 * Converts a default plan into a record for the `Plan` collection. Used only to
 * seed an empty collection; `position` preserves the display order of `PLANS`.
 */
export function planToRecord(plan, position = 0) {
  return {
    key: plan.key,
    name: plan.name,
    price: plan.price,
    annualPrice: plan.annualPrice ?? null,
    currency: plan.currency ?? CURRENCY_CODE,
    interval: plan.interval ?? BILLING_INTERVAL,
    trialDays: plan.trialDays ?? TRIAL_DAYS,
    description: plan.description ?? "",
    popular: Boolean(plan.popular),
    position,
    active: true,
    features: [...(plan.features ?? [])],
    entitlements: { ...(plan.entitlements ?? {}) },
  };
}
