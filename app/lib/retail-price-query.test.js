import assert from "node:assert/strict";
import test from "node:test";
import { buildRetailPriceQuery, toRawMatch } from "./retail-price-query.js";
import { evaluatePricingBreakdown } from "./store-config.js";

const VENDORS = ["a".repeat(24), "b".repeat(24)];

/** Runs the few MongoDB operators the price expression uses. */
function run(expr, doc) {
  if (typeof expr === "string") return expr.startsWith("$") ? (doc[expr.slice(1)] ?? null) : expr;
  if (expr === null || typeof expr !== "object") return expr;
  const [[op, arg]] = Object.entries(expr);
  const all = () => arg.map((a) => run(a, doc));
  switch (op) {
    case "$literal":
    case "$oid": return arg;
    case "$add": return all().reduce((x, y) => x + y);
    case "$subtract": { const [x, y] = all(); return x - y; }
    case "$multiply": return all().reduce((x, y) => x * y);
    case "$divide": { const [x, y] = all(); return x / y; }
    case "$max": return Math.max(...all());
    case "$min": return Math.min(...all());
    case "$floor": return Math.floor(run(arg, doc));
    case "$ceil": return Math.ceil(run(arg, doc));
    case "$gt": { const [x, y] = all(); return x !== null && x > y; }
    case "$gte": { const [x, y] = all(); return x >= y; }
    case "$lte": { const [x, y] = all(); return x <= y; }
    case "$eq": { const [x, y] = all(); return x === y; }
    case "$and": return all().every(Boolean);
    case "$ifNull": return run(arg[0], doc) ?? run(arg[1], doc);
    case "$cond": return run(run(arg[0], doc) ? arg[1] : arg[2], doc);
    case "$switch": {
      const hit = arg.branches.find((b) => run(b.case, doc));
      return run(hit ? hit.then : arg.default, doc);
    }
    default: throw new Error(`Unexpected operator ${op}`);
  }
}

// Repeatable pseudo-random numbers, so a failure can be reproduced.
function randomizer(seed) {
  let state = seed;
  const next = () => (state = (state * 48271) % 2147483647) / 2147483647;
  return { next, pick: (list) => list[Math.floor(next() * list.length)] };
}

const ROUNDOFFS = [
  "none", "nearest_1", "nearest_5", "nearest_10", "nearest_50", "nearest_100", "dot99", "ceil",
];

function randomRule({ next, pick }, { inherit, brackets = true }) {
  return {
    marginPercent: inherit && next() < 0.4 ? null : Math.round(next() * 12000) / 100,
    roundoff: pick(inherit ? ["inherit", ...ROUNDOFFS] : ROUNDOFFS),
    formulaMode: pick([...(inherit ? ["inherit"] : []), "cost_markup", "gross_margin", "flat"]),
    bracketMode: pick(["price", "carat", "ppc"]),
    minProfitFloor: pick([null, 0, 75]),
    brackets:
      brackets && next() < 0.5
        ? [{ from: 0, to: 2, marginPercent: 40 }, { from: 500, to: null, marginPercent: 15 }]
        : [],
  };
}

test("database retail price equals the price shown to shoppers", () => {
  const random = randomizer(7);
  for (let i = 0; i < 3000; i++) {
    const config = {
      ...randomRule(random, { inherit: false }),
      byVendor: random.next() < 0.5 ? { [VENDORS[0]]: randomRule(random, { inherit: true }) } : {},
      byCategory: random.next() < 0.5 ? { natural: randomRule(random, { inherit: true }) } : {},
    };
    const stone = {
      price: random.pick([null, 0, Math.round(random.next() * 2000000) / 100]),
      carats: random.pick([null, 0, Math.round(random.next() * 500) / 100]),
      vendorId: random.pick(VENDORS),
      stoneKey: random.pick(["natural", "lab"]),
    };
    const { expr } = buildRetailPriceQuery(config, { vendorIds: VENDORS });
    const expected = evaluatePricingBreakdown(stone, config)?.finalPrice ?? stone.price;
    assert.equal(run(expr, stone), expected, JSON.stringify({ config, stone }));
  }
});

test("supplier price range selects exactly the stones in the retail range", () => {
  const random = randomizer(11);
  for (let i = 0; i < 2000; i++) {
    const config = randomRule(random, { inherit: false, brackets: false });
    const min = random.pick([0, Math.round(random.next() * 5000)]);
    const max = random.pick([0, min + Math.round(random.next() * 5000) + 1]);
    const price = Math.round(random.next() * 800000 + 1) / 100;
    const range = buildRetailPriceQuery(config).supplierRange(min, max);
    const retail = evaluatePricingBreakdown({ price }, config).finalPrice;
    assert.equal(
      (range.gte === undefined || price >= range.gte) && (range.lt === undefined || price < range.lt),
      retail >= min && (!max || retail <= max),
      JSON.stringify({ config, min, max, price, range, retail }),
    );
  }
});

test("supplier range is only offered when one markup covers every stone", () => {
  const rangeFor = (config) => buildRetailPriceQuery(config, { vendorIds: [VENDORS[0]] }).supplierRange;
  assert.ok(rangeFor(null));
  assert.ok(rangeFor({ marginPercent: 20, byVendor: { [VENDORS[1]]: { marginPercent: 50 } } }));
  assert.equal(rangeFor({ byVendor: { [VENDORS[0]]: { marginPercent: 50 } } }), null);
  assert.equal(rangeFor({ byCategory: { natural: { marginPercent: 50 } } }), null);
  assert.equal(rangeFor({ brackets: [{ from: 0, to: 500, marginPercent: 50 }] }), null);
});

test("listing filters convert to a MongoDB match", () => {
  assert.deepEqual(
    toRawMatch({
      vendorId: { in: [VENDORS[0]] },
      status: 1,
      carats: { gte: 1, lte: 2 },
      AND: [
        { video: { not: null } },
        { NOT: { video: "" } },
        { OR: [{ color: { contains: "a.b", mode: "insensitive" } }, { certificate: { notIn: ["GIA"] } }] },
      ],
    }),
    {
      vendorId: { $in: [{ $oid: VENDORS[0] }] },
      status: 1,
      carats: { $gte: 1, $lte: 2 },
      $and: [
        { video: { $ne: null } },
        { $nor: [{ video: "" }] },
        { $or: [{ color: { $regex: "a\\.b", $options: "i" } }, { certificate: { $nin: ["GIA"] } }] },
      ],
    },
  );
  assert.throws(() => toRawMatch({ shape: { startsWith: "R" } }), /Unsupported/);
});
