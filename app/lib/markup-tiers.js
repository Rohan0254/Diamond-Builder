/**
 * Pure tier chaining, decimal-safe math, live price simulation, and plan-limit
 * enforcement helpers for the Markup & Retail Pricing modal and server action.
 */

export function round2(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

/** Integer-cent chaining: avoids floating-point drift like 260.00000000000006. */
export function chainFrom(prevTo) {
  const num = Number(prevTo);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round((num + 0.01) * 100) / 100;
}

export const STARTER_BRACKETS = Object.freeze({
  price: Object.freeze([
    { from: 0, to: 259.99, marginPercent: 35 },
    { from: 260, to: 649.99, marginPercent: 30 },
    { from: 650, to: 1299.99, marginPercent: 25 },
    { from: 1300, to: 2599.99, marginPercent: 20 },
  ]),
  carat: Object.freeze([
    { from: 0, to: 1.99, marginPercent: 35 },
    { from: 2, to: 3.99, marginPercent: 30 },
    { from: 4, to: 5.99, marginPercent: 25 },
    { from: 6, to: 7.99, marginPercent: 20 },
  ]),
});

export const ROUNDING_OPTIONS = Object.freeze([
  { value: "nearest_10", label: "Nearest $10", example: "Rounds $1,995 → $2,000" },
  { value: "nearest_50", label: "Nearest $50", example: "Rounds $1,976 → $2,000" },
  { value: "nearest_100", label: "Nearest $100", example: "Rounds $1,960 → $2,000" },
]);

export function cloneStarterBrackets(mode = "price", maxTiers = null) {
  const base = mode === "carat" ? STARTER_BRACKETS.carat : STARTER_BRACKETS.price;
  const rows = base.map((r) => ({ ...r }));
  return maxTiers != null ? rows.slice(0, maxTiers) : rows;
}

export function getRoundingHelperText(roundoff) {
  const hit = ROUNDING_OPTIONS.find((opt) => opt.value === roundoff);
  return hit ? hit.example : "Exact retail cents (no rounding)";
}

export function formatMultiplier(marginPercent) {
  const num = Number(marginPercent);
  if (!Number.isFinite(num)) return "1.00x";
  return `${(num / 100 + 1).toFixed(2)}x`;
}

/**
 * Re-chains every row so row 0 starts at 0 and every subsequent row's `from`
 * equals `prev.to + 0.01` (using integer-cent rounding).
 */
export function rechainTiers(rows = []) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const next = [];
  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i] || {};
    const from =
      i === 0
        ? 0
        : next[i - 1].to !== "" && next[i - 1].to != null && Number.isFinite(Number(next[i - 1].to))
          ? chainFrom(next[i - 1].to)
          : next[i - 1].from;
    next.push({
      ...row,
      from,
    });
  }
  return next;
}

/**
 * Validates `to > from` on blur and cascades `from = prev.to + 0.01` down all
 * subsequent rows.
 */
export function handleTierBlur(rows = [], index, rawTo) {
  const list = rows.map((r) => ({ ...r }));
  if (index < 0 || index >= list.length) return { rows: list, error: null };

  const cur = list[index];
  if (rawTo === "" || rawTo == null) {
    cur.to = "";
    return { rows: rechainTiers(list), error: null };
  }

  const parsedTo = Number(rawTo);
  if (!Number.isFinite(parsedTo)) {
    return { rows: list, error: "Enter a valid number for To" };
  }
  const roundedTo = round2(parsedTo);
  if (roundedTo <= Number(cur.from)) {
    return { rows: list, error: "From amount is greater than To amount" };
  }

  cur.to = roundedTo;
  const cascaded = rechainTiers(list);
  return { rows: cascaded, error: null };
}

/**
 * Deletes the row at `index` and cleanly re-chains subsequent rows.
 * Fixes V2 Bug #5: uses explicit `!== null` checks instead of truthy
 * `if (previousIndex)` so deleting row 1 (where previousIndex === 0) works.
 */
export function handleDeleteTier(rows = [], index) {
  if (!Array.isArray(rows) || index < 0 || index >= rows.length) return [];
  const next = rows.filter((_, i) => i !== index).map((r) => ({ ...r }));
  const previousIndex = index - 1 >= 0 ? index - 1 : null;
  const nextIndex = index < next.length ? index : null;

  if (previousIndex !== null && nextIndex !== null) {
    const prevTo = Number(next[previousIndex].to);
    next[nextIndex].from = Number.isFinite(prevTo) ? chainFrom(prevTo) : 0;
  } else if (nextIndex === 0 && next.length > 0) {
    next[0].from = 0;
  }

  return rechainTiers(next);
}

export function applyRoundingStep(amount, roundoff) {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  switch (roundoff) {
    case "nearest_10":
      return Math.max(10, Math.round(amount / 10) * 10);
    case "nearest_50":
      return Math.max(50, Math.round(amount / 50) * 50);
    case "nearest_100":
      return Math.max(100, Math.round(amount / 100) * 100);
    case "dot99":
      return Math.max(0.99, Math.floor(amount) + 0.99);
    case "nearest_1":
      return Math.round(amount);
    case "nearest_5":
      return Math.max(5, Math.round(amount / 5) * 5);
    case "ceil":
      return Math.ceil(amount);
    default:
      return round2(amount);
  }
}

/**
 * Simulates a single stone's retail price, compare-at strikethrough price,
 * profit, and matched tier.
 * - Fixes V2 Bug #3: overflow above highest `to` uses `chainFrom(highestTo)`
 *   (`+ 0.01`) with zero unpriced gap.
 * - Fixes V2 Bug #4: Round-Off and Strikethrough Compare-At still apply when
 *   `marginStatus === false`.
 */
export function simulateStonePrice({ cost = 1000, carat = 1.2, categoryRule = null } = {}) {
  const baseCost = Math.max(0, Number(cost) || 0);
  const weight = Math.max(0, Number(carat) || 0);
  if (baseCost <= 0) {
    return {
      cost: 0,
      retailPrice: 0,
      compareAtPrice: null,
      profit: 0,
      marginPct: 0,
      multiplier: "1.00x",
      matchedTierIndex: -1,
    };
  }

  const rule = categoryRule || {};
  const marginEnabled = rule.marginStatus !== false;
  const bracketMode = rule.bracketMode === "carat" ? "carat" : "price";
  const rows = rechainTiers(Array.isArray(rule.brackets) ? rule.brackets : []);
  const dim = bracketMode === "carat" ? weight : baseCost;

  let matchedTierIndex = -1;
  let effectiveMargin = 0;

  if (marginEnabled) {
    if (rows.length > 0) {
      for (let i = 0; i < rows.length; i += 1) {
        const b = rows[i];
        const from = Number(b.from) || 0;
        const hasTo = b.to !== "" && b.to != null && Number.isFinite(Number(b.to));
        const to = hasTo ? Number(b.to) : Infinity;
        if (dim >= from && dim <= to) {
          matchedTierIndex = i;
          effectiveMargin = Number(b.marginPercent) || 0;
          break;
        }
      }
      // Always inherit the last tier's markup % above highestTo (gap-free +0.01, null-safe).
      if (matchedTierIndex === -1) {
        const lastIdx = rows.length - 1;
        const rawLastTo = rows[lastIdx].to;
        if (
          rawLastTo != null &&
          rawLastTo !== "" &&
          Number.isFinite(Number(rawLastTo)) &&
          dim >= chainFrom(rawLastTo)
        ) {
          matchedTierIndex = lastIdx;
          effectiveMargin = Number(rows[lastIdx].marginPercent) || 0;
        }
      }
    } else if (rule.marginPercent !== "" && rule.marginPercent != null) {
      effectiveMargin = Number(rule.marginPercent) || 0;
    }
  }

  const rawRetail = baseCost * (1 + effectiveMargin / 100);
  const roundoff =
    rule.roundoff && rule.roundoff !== "inherit" && rule.roundoff !== "none"
      ? rule.roundoff
      : "none";
  const retailPrice = applyRoundingStep(rawRetail, roundoff);

  const compareAtMode =
    rule.compareAtMode && rule.compareAtMode !== "inherit" ? rule.compareAtMode : "none";
  const compareAtValue = Math.max(0, Number(rule.compareAtValue) || 0);
  let compareAtPrice = null;
  if (compareAtMode === "percentage" && compareAtValue > 0) {
    const capped = Math.min(99, compareAtValue);
    compareAtPrice = round2(retailPrice * (1 + capped / 100));
  } else if (compareAtMode === "flat" && compareAtValue > 0) {
    compareAtPrice = round2(retailPrice + compareAtValue);
  }

  const profit = round2(retailPrice - baseCost);
  const marginPct = retailPrice > 0 ? Math.round(((retailPrice - baseCost) / retailPrice) * 1000) / 10 : 0;

  return {
    cost: round2(baseCost),
    retailPrice,
    compareAtPrice,
    profit,
    marginPct,
    multiplier: formatMultiplier(effectiveMargin),
    matchedTierIndex,
  };
}

/**
 * Enforces plan-level markup limits on a normalized `pricingConfig` object.
 * Used identically on client preview and server `save_pricing` action.
 */
export function enforceMarkupPlanLimits(pricingConfig, limits = {}) {
  const src = pricingConfig && typeof pricingConfig === "object" ? pricingConfig : {};
  const maxTiers = limits.maxTiers == null ? null : Math.max(1, Math.floor(Number(limits.maxTiers) || 1));
  const allowCaratMode = limits.allowCaratMode !== false;
  const allowRoundOff = limits.allowRoundOff !== false;
  const allowStrikethrough = limits.allowStrikethrough !== false;
  const allowFlatStrikethrough = limits.allowFlatStrikethrough !== false;

  const sanitizeRule = (rule) => {
    if (!rule || typeof rule !== "object") return rule;
    const bracketMode =
      rule.bracketMode === "carat" && allowCaratMode ? "carat" : "price";
    const rawBrackets = Array.isArray(rule.brackets) ? rechainTiers(rule.brackets) : [];
    const brackets = maxTiers != null ? rawBrackets.slice(0, maxTiers) : rawBrackets;
    const roundoff =
      allowRoundOff && rule.roundoff !== "dot99" ? rule.roundoff || "none" : "none";
    let compareAtMode = rule.compareAtMode || "none";
    let compareAtValue = rule.compareAtValue;
    if (!allowStrikethrough) {
      compareAtMode = "none";
      compareAtValue = 0;
    } else if (compareAtMode === "flat" && !allowFlatStrikethrough) {
      compareAtMode = "percentage";
      compareAtValue = Math.min(99, Math.max(0, Number(compareAtValue) || 0));
    }
    return {
      ...rule,
      bracketMode,
      overflowPolicy: "last_tier",
      brackets,
      roundoff,
      compareAtMode,
      compareAtValue,
    };
  };

  const nextByCategory = {};
  if (src.byCategory && typeof src.byCategory === "object") {
    for (const [k, rule] of Object.entries(src.byCategory)) {
      nextByCategory[k] = sanitizeRule(rule);
    }
  }
  const nextByVendor = {};
  if (src.byVendor && typeof src.byVendor === "object") {
    for (const [k, rule] of Object.entries(src.byVendor)) {
      nextByVendor[k] = sanitizeRule(rule);
    }
  }

  return {
    ...sanitizeRule(src),
    byCategory: nextByCategory,
    byVendor: nextByVendor,
  };
}
