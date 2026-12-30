import test from "node:test";
import assert from "node:assert/strict";
import {
  chainFrom,
  enforceMarkupPlanLimits,
  handleDeleteTier,
  handleTierBlur,
  rechainTiers,
  simulateStonePrice,
} from "./markup-tiers.js";
import { getMarkupLimitsForPlan } from "./plans.js";

test("chainFrom uses integer-cent rounding without floating-point drift", () => {
  assert.equal(chainFrom(259.99), 260);
  assert.equal(chainFrom(649.99), 650);
  assert.equal(chainFrom(1.99), 2);
  assert.equal(chainFrom(0), 0.01);
});

test("rechainTiers locks row 0 at 0 and chains subsequent rows cleanly", () => {
  const rows = rechainTiers([
    { from: 50, to: 259.99, marginPercent: 35 },
    { from: 999, to: 649.99, marginPercent: 30 },
    { from: 0, to: 1299.99, marginPercent: 25 },
  ]);
  assert.equal(rows[0].from, 0);
  assert.equal(rows[1].from, 260);
  assert.equal(rows[2].from, 650);
});

test("handleTierBlur rejects to <= from and cascades valid changes", () => {
  const initial = [
    { from: 0, to: 259.99, marginPercent: 35 },
    { from: 260, to: 649.99, marginPercent: 30 },
    { from: 650, to: 1299.99, marginPercent: 25 },
  ];
  const bad = handleTierBlur(initial, 1, 200);
  assert.equal(bad.error, "From amount is greater than To amount");

  const ok = handleTierBlur(initial, 0, 499.99);
  assert.equal(ok.error, null);
  assert.equal(ok.rows[0].to, 499.99);
  assert.equal(ok.rows[1].from, 500);
});

test("handleDeleteTier fixes V2 Bug #5 when deleting row index 1 (previousIndex === 0)", () => {
  const rows = [
    { from: 0, to: 259.99, marginPercent: 35 },
    { from: 260, to: 649.99, marginPercent: 30 },
    { from: 650, to: 1299.99, marginPercent: 25 },
  ];
  const afterDelete1 = handleDeleteTier(rows, 1);
  assert.equal(afterDelete1.length, 2);
  assert.equal(afterDelete1[0].from, 0);
  assert.equal(afterDelete1[0].to, 259.99);
  assert.equal(afterDelete1[1].from, 260);

  const afterDelete0 = handleDeleteTier(rows, 0);
  assert.equal(afterDelete0[0].from, 0);
  assert.equal(afterDelete0[0].to, 649.99);
  assert.equal(afterDelete0[1].from, 650);
});

test("simulateStonePrice handles overflow seamlessly (V2 Bug #3) and marginStatus=false (V2 Bug #4)", () => {
  const rule = {
    marginStatus: true,
    bracketMode: "price",
    brackets: [
      { from: 0, to: 500, marginPercent: 30 },
      { from: 500.01, to: 1000, marginPercent: 20 },
    ],
    roundoff: "nearest_10",
    compareAtMode: "percentage",
    compareAtValue: 20,
  };

  // Overflow just 0.01 above highestTo (no 0.01-0.09 unpriced gap)
  const overflow = simulateStonePrice({ cost: 1000.01, carat: 1.2, categoryRule: rule });
  assert.equal(overflow.matchedTierIndex, 1);
  assert.equal(overflow.retailPrice, 1200);
  assert.equal(overflow.compareAtPrice, 1440);

  // V2 Bug #4: Round-Off and Strikethrough still run when marginStatus === false
  const offRule = { ...rule, marginStatus: false, roundoff: "nearest_50" };
  const offRes = simulateStonePrice({ cost: 1976, carat: 1.2, categoryRule: offRule });
  assert.equal(offRes.retailPrice, 2000);
  assert.equal(offRes.compareAtPrice, 2400);
  assert.equal(offRes.profit, 24);
});

test("simulateStonePrice supports Carat Weight mode and nearest_100 rounding", () => {
  const res = simulateStonePrice({
    cost: 1000,
    carat: 2.5,
    categoryRule: {
      marginStatus: true,
      bracketMode: "carat",
      brackets: [
        { from: 0, to: 1.99, marginPercent: 35 },
        { from: 2, to: 3.99, marginPercent: 25 },
      ],
      roundoff: "nearest_100",
      compareAtMode: "flat",
      compareAtValue: 100,
    },
  });
  assert.equal(res.matchedTierIndex, 1);
  assert.equal(res.retailPrice, 1300);
  assert.equal(res.compareAtPrice, 1400);
});

test("enforceMarkupPlanLimits enforces free, basic, and advance limits", () => {
  const raw = {
    byCategory: {
      natural: {
        marginStatus: true,
        bracketMode: "carat",
        brackets: [
          { from: 0, to: 1, marginPercent: 30 },
          { from: 1.01, to: 2, marginPercent: 25 },
          { from: 2.01, to: 3, marginPercent: 20 },
        ],
        roundoff: "nearest_50",
        compareAtMode: "flat",
        compareAtValue: 200,
      },
    },
  };

  const freeOut = enforceMarkupPlanLimits(raw, getMarkupLimitsForPlan("free"));
  assert.equal(freeOut.byCategory.natural.bracketMode, "price");
  assert.equal(freeOut.byCategory.natural.brackets.length, 2);
  assert.equal(freeOut.byCategory.natural.roundoff, "none");
  assert.equal(freeOut.byCategory.natural.compareAtMode, "none");

  const basicOut = enforceMarkupPlanLimits(raw, getMarkupLimitsForPlan("basic"));
  assert.equal(basicOut.byCategory.natural.bracketMode, "carat");
  assert.equal(basicOut.byCategory.natural.brackets.length, 3);
  assert.equal(basicOut.byCategory.natural.roundoff, "nearest_50");
  assert.equal(basicOut.byCategory.natural.compareAtMode, "flat");
  assert.equal(basicOut.byCategory.natural.compareAtValue, 200);

  const advOut = enforceMarkupPlanLimits(raw, getMarkupLimitsForPlan("advance"));
  assert.equal(advOut.byCategory.natural.compareAtMode, "flat");
  assert.equal(advOut.byCategory.natural.compareAtValue, 200);

  const legacyPpc = enforceMarkupPlanLimits(
    {
      byCategory: {
        natural: {
          bracketMode: "ppc",
          roundoff: "dot99",
          brackets: [{ from: 0, to: 1000, marginPercent: 25 }],
        },
      },
    },
    getMarkupLimitsForPlan("advance"),
  );
  assert.equal(legacyPpc.byCategory.natural.bracketMode, "price");
  assert.equal(legacyPpc.byCategory.natural.roundoff, "none");
});

test("simulateStonePrice falls back legacy ppc to price and always inherits last tier", () => {
  const base = {
    marginStatus: true,
    bracketMode: "ppc",
    brackets: [
      { from: 0, to: 259.99, marginPercent: 40 },
      { from: 260, to: 5000, marginPercent: 20 },
    ],
    roundoff: "none",
    compareAtMode: "none",
    compareAtValue: 0,
  };
  assert.equal(simulateStonePrice({ cost: 259.99, categoryRule: base }).matchedTierIndex, 0);
  assert.equal(simulateStonePrice({ cost: 260, categoryRule: base }).matchedTierIndex, 1);
  assert.equal(simulateStonePrice({ cost: 5000.01, categoryRule: base }).retailPrice, 6000.01);
  assert.equal(simulateStonePrice({ cost: 5000.05, categoryRule: base }).retailPrice, 6000.06);
});
