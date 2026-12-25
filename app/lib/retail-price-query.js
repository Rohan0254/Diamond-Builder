import { evaluatePricingBreakdown, normalizePricingConfig } from "./store-config.js";

const own = (value) => (value && value !== "inherit" ? value : null);
const firstSet = (values) => values.find((v) => v != null);
// Matches JS `Math.round`; MongoDB's `$round` rounds halves to even instead.
const roundHalfUp = (expr) => ({ $floor: { $add: [expr, 0.5] } });
const roundToStep = (expr, step) => ({
  $max: [step, { $multiply: [roundHalfUp({ $divide: [expr, step] }), step] }],
});

function marginExpr([rule, ...rest]) {
  const fallback = rule.marginPercent ?? (rest.length ? marginExpr(rest) : 0);
  if (!rule.brackets?.length) return fallback;
  const hasCarats = { $gt: ["$carats", 0] };
  const measured =
    rule.bracketMode === "carat"
      ? { $cond: [hasCarats, "$carats", "$price"] }
      : rule.bracketMode === "ppc"
        ? { $cond: [hasCarats, { $divide: ["$price", "$carats"] }, "$price"] }
        : "$price";
  return {
    $switch: {
      branches: rule.brackets.map((b) => ({
        case: {
          $and: [
            { $gte: [measured, b.from] },
            ...(b.to == null ? [] : [{ $lte: [measured, b.to] }]),
          ],
        },
        then: b.marginPercent,
      })),
      default: fallback,
    },
  };
}

function roundoffExpr(amount, roundoff) {
  const step = /^nearest_(\d+)$/.exec(roundoff);
  if (step) return Number(step[1]) === 1 ? roundHalfUp(amount) : roundToStep(amount, Number(step[1]));
  if (roundoff === "dot99") return { $max: [0.99, { $add: [{ $floor: amount }, 0.99] }] };
  if (roundoff === "ceil") return { $ceil: amount };
  return { $divide: [roundHalfUp({ $multiply: [amount, 100] }), 100] };
}

function rulesPriceExpr(rules) {
  const margin = marginExpr(rules);
  const formula = firstSet(rules.map((r) => own(r.formulaMode)));
  const floor = firstSet(rules.map((r) => r.minProfitFloor)) || 0;

  let amount;
  if (formula === "flat") {
    amount = { $add: ["$price", margin] };
  } else if (formula === "gross_margin") {
    amount = {
      $divide: [
        "$price",
        { $subtract: [1, { $divide: [{ $min: [95, { $max: [0, margin] }] }, 100] }] },
      ],
    };
  } else {
    amount = { $multiply: ["$price", { $add: [1, { $divide: [margin, 100] }] }] };
  }
  if (floor > 0) amount = { $max: [amount, { $add: ["$price", floor] }] };
  return roundoffExpr(amount, firstSet(rules.map((r) => own(r.roundoff))));
}

function switchOn(field, rulesByKey, toCase, build, fallback) {
  const entries = Object.entries(rulesByKey);
  if (!entries.length) return fallback;
  return {
    $switch: {
      branches: entries.map(([key, rule]) => ({
        case: { $eq: [field, toCase(key)] },
        then: build(rule),
      })),
      default: fallback,
    },
  };
}

/** Smallest supplier price, in cents, whose retail price passes `test`. */
function firstCentsWhere(pricingConfig, target, test) {
  let low = 1;
  // Rounding can lower a price by at most half a step ($50), so this always passes.
  let high = Math.ceil((target + 200) * 100);
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (test(evaluatePricingBreakdown({ price: mid / 100 }, pricingConfig).finalPrice)) high = mid;
    else low = mid + 1;
  }
  return low;
}

/**
 * How to filter and sort supplier stones by the store's retail price, following
 * the same rules as `evaluatePricingBreakdown`:
 * - `expr`: MongoDB expression for a stone's retail price.
 * - `supplierRange(min, max)`: the equivalent supplier price range, or `null` when
 *   one markup doesn't cover every stone. Supplier and retail order also match when
 *   it is set, so the `price` index can be used.
 */
export function buildRetailPriceQuery(pricingConfig, { vendorIds = [], defaultStoneKey = "" } = {}) {
  const cfg = normalizePricingConfig(pricingConfig);
  const vendorSet = new Set(vendorIds);
  const vendorRules = Object.fromEntries(
    Object.entries(cfg.byVendor).filter(([id]) => vendorSet.has(id)),
  );
  const byCategory = (leading) =>
    switchOn(
      { $ifNull: ["$stoneKey", defaultStoneKey] },
      cfg.byCategory,
      (key) => ({ $literal: key }),
      (rule) => rulesPriceExpr([...leading, rule, cfg]),
      rulesPriceExpr([...leading, cfg]),
    );
  const expr = {
    $cond: [
      { $gt: ["$price", 0] },
      switchOn(
        "$vendorId",
        vendorRules,
        (id) => ({ $oid: id }),
        (rule) => byCategory([rule]),
        byCategory([]),
      ),
      "$price",
    ],
  };

  const oneMarkup =
    !cfg.brackets.length &&
    !Object.keys(vendorRules).length &&
    !Object.keys(cfg.byCategory).length;
  const supplierRange = (min, max) => {
    const range = {};
    if (min > 0) range.gte = firstCentsWhere(cfg, min, (p) => p >= min) / 100;
    if (max > 0) range.lt = firstCentsWhere(cfg, max, (p) => p > max) / 100;
    return range;
  };
  return { expr, supplierRange: oneMarkup ? supplierRange : null };
}

const RAW_OPERATORS = { in: "$in", notIn: "$nin", gte: "$gte", lte: "$lte", lt: "$lt", not: "$ne" };

function toRawCondition(field, condition) {
  const wrap = (v) => (field === "vendorId" || field === "id" ? { $oid: v } : v);
  if (condition === null || typeof condition !== "object") return wrap(condition);
  if ("contains" in condition) {
    return {
      $regex: condition.contains.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      ...(condition.mode === "insensitive" ? { $options: "i" } : {}),
    };
  }
  return Object.fromEntries(
    Object.entries(condition).map(([op, value]) => {
      if (!RAW_OPERATORS[op]) throw new Error(`Unsupported diamond filter: ${field}.${op}`);
      return [RAW_OPERATORS[op], Array.isArray(value) ? value.map(wrap) : wrap(value)];
    }),
  );
}

/** Converts the Prisma `where` built by `queryDiamonds` into a MongoDB `$match`. */
export function toRawMatch(where) {
  return Object.fromEntries(
    Object.entries(where).map(([key, value]) => {
      if (key === "AND" || key === "OR") return [`$${key.toLowerCase()}`, value.map(toRawMatch)];
      if (key === "NOT") return ["$nor", [toRawMatch(value)]];
      return [key === "id" ? "_id" : key, toRawCondition(key, value)];
    }),
  );
}
