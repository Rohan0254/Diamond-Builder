import assert from "node:assert/strict";
import test from "node:test";
import {
  applyStorePricing,
  buildStoreFilterCatalog,
  DEFAULT_SHIPPING_DAYS,
  formatShippingLabel,
  getVisibleStoreFilterChips,
  groupVendorsByProvider,
  isVendorMarkupEligible,
  normalizeFilterConfig,
  normalizeMaxDeliveryDays,
  normalizePricingConfig,
  normalizeRingCollections,
  normalizeShippingDays,
  normalizeVendorConfig,
  resolveEffectiveDeliveryDays,
  resolveFilterConfigForCategory,
  resolveScopedVendorsForShop,
} from "./store-config.js";
import { DEFAULT_STONE_TYPES } from "./stone-types.js";

test("buildStoreFilterCatalog dynamically collects unique filters from StoneTypeConfig", () => {
  const catalog = buildStoreFilterCatalog(DEFAULT_STONE_TYPES);
  const keys = catalog.map((f) => f.key);
  assert.ok(keys.includes("shapes"));
  assert.ok(keys.includes("price"));
  assert.ok(keys.includes("carat"));
  assert.ok(keys.includes("color"));
  assert.ok(keys.includes("gemType"));
  assert.ok(keys.includes("intensity"));
  assert.ok(keys.includes("fluorescence"));
  assert.equal(new Set(keys).size, keys.length);
});

test("resolveScopedVendorsForShop isolates private ownerShop feeds and applies vendorConfig", () => {
  const vendors = [
    { id: "v1", name: "Sample", vendorCode: "SAM-N", stoneKey: "natural", enabled: true, sample: true, ownerShop: null },
    { id: "v2", name: "Nivoda", vendorCode: "NVD-N", stoneKey: "natural", enabled: true, sample: false, ownerShop: null },
    { id: "v3", name: "My Diamond", vendorCode: "OWN-A", stoneKey: "natural", enabled: true, sample: false, ownerShop: "store-a.myshopify.com" },
    { id: "v4", name: "Disabled", vendorCode: "DIS-N", stoneKey: "natural", enabled: false, sample: false, ownerShop: null },
  ];

  // Store A sees global + its own private vendor
  const storeAAll = resolveScopedVendorsForShop(vendors, { mode: "all" }, "store-a.myshopify.com");
  assert.deepEqual(storeAAll.map((v) => v.id), ["v1", "v2", "v3"]);

  // Store B does NOT see Store A's private vendor
  const storeBAll = resolveScopedVendorsForShop(vendors, { mode: "all" }, "store-b.myshopify.com");
  assert.deepEqual(storeBAll.map((v) => v.id), ["v1", "v2"]);

  // Selective mode restricts to only enabledVendorIds
  const storeASelected = resolveScopedVendorsForShop(
    vendors,
    normalizeVendorConfig({ mode: "selected", enabledVendorIds: ["v1", "v3"] }),
    "store-a.myshopify.com",
  );
  assert.deepEqual(storeASelected.map((v) => v.id), ["v1", "v3"]);
});

test("groupVendorsByProvider aggregates counts and provider status cleanly", () => {
  const vendors = [
    { id: "1", name: "Sample", vendorCode: "SAM-N", stoneKey: "natural", diamondCount: 1000, enabled: true, sample: true, ownerShop: null },
    { id: "2", name: "Sample", vendorCode: "SAM-LGN", stoneKey: "lab", diamondCount: 1000, enabled: true, sample: true, ownerShop: null },
    { id: "3", name: "Nivoda", vendorCode: "NVD-CD", stoneKey: "colored", diamondCount: 500, enabled: true, sample: false, ownerShop: null },
  ];
  const groups = groupVendorsByProvider(
    vendors,
    { mode: "selected", enabledVendorIds: ["1", "2"] },
    DEFAULT_STONE_TYPES,
    "demo.myshopify.com",
  );
  assert.equal(groups.length, 2);
  assert.equal(groups[0].name, "Sample");
  assert.equal(groups[0].enabledCount, 2);
  assert.equal(groups[0].totalDiamonds, 2000);
  assert.equal(groups[1].name, "Nivoda");
  assert.equal(groups[1].enabledCount, 0);
});

test("defaultOff vendors stay OFF by default until explicitly enabled in enabledVendorIds", () => {
  const vendors = [
    { id: "s1", name: "Sample", vendorCode: "SAM-N", stoneKey: "natural", diamondCount: 1000, enabled: true, sample: true, defaultOff: false, ownerShop: null },
    { id: "n1", name: "Nivoda", vendorCode: "NVD-N", stoneKey: "natural", diamondCount: 0, enabled: true, sample: false, defaultOff: true, ownerShop: null },
    { id: "n2", name: "Nivoda", vendorCode: "NVD-LGN", stoneKey: "lab", diamondCount: 0, enabled: true, sample: false, defaultOff: true, ownerShop: null },
  ];

  // Brand-new store with null vendorConfig: Sample ON, Nivoda OFF
  const freshActive = resolveScopedVendorsForShop(vendors, null, "new-store.myshopify.com");
  assert.deepEqual(freshActive.map((v) => v.id), ["s1"]);

  // Existing store in default mode="all" without Nivoda IDs: Sample ON, Nivoda OFF
  const existingActive = resolveScopedVendorsForShop(
    vendors,
    normalizeVendorConfig({ mode: "all", enabledVendorIds: [], disabledVendorIds: [] }),
    "existing-store.myshopify.com",
  );
  assert.deepEqual(existingActive.map((v) => v.id), ["s1"]);

  // Once merchant or Super Admin explicitly enables one Nivoda feed
  const withNivoda = resolveScopedVendorsForShop(
    vendors,
    normalizeVendorConfig({ mode: "all", enabledVendorIds: ["s1", "n1"], disabledVendorIds: ["n2"] }),
    "existing-store.myshopify.com",
  );
  assert.deepEqual(withNivoda.map((v) => v.id), ["s1", "n1"]);

  // Super Admin provider accordion shows 0/2 enabled by default for Nivoda
  const groups = groupVendorsByProvider(vendors, null, DEFAULT_STONE_TYPES, "new-store.myshopify.com");
  const nivodaGroup = groups.find((g) => g.name === "Nivoda");
  assert.equal(nivodaGroup.enabledCount, 0);
  assert.equal(nivodaGroup.vendors.length, 2);
});

test("normalizeFilterConfig and getVisibleStoreFilterChips hide filters and compute +N more", () => {
  const cfg = normalizeFilterConfig(
    { hiddenFilters: ["fluorescence", "table", "unknownKey"], defaultSort: "carat_desc", maxDeliveryDays: 5 },
    DEFAULT_STONE_TYPES,
  );
  assert.deepEqual(cfg.hiddenFilters, ["fluorescence", "table"]);
  assert.equal(cfg.defaultSort, "carat_desc");
  assert.equal(cfg.maxDeliveryDays, 5);

  const chips = getVisibleStoreFilterChips(cfg, DEFAULT_STONE_TYPES);
  assert.equal(chips.shownChips.length, 4);
  assert.ok(chips.extraCount > 0);
  assert.equal(chips.activeFilters.some((f) => f.key === "fluorescence"), false);

  // Shape icons normalization
  const iconCfg = normalizeFilterConfig({
    shapeIcons: {
      Round: "https://cdn.shopify.com/round.svg",
      Bad: "javascript:alert(1)",
    },
  });
  assert.equal(iconCfg.shapeIcons.Round, "https://cdn.shopify.com/round.svg");
  assert.equal(iconCfg.shapeIcons.Bad, undefined);

  // Per-category filterConfig resolution
  const catFilterCfg = resolveFilterConfigForCategory(
    {
      hiddenFilters: ["table"],
      maxDeliveryDays: 15,
      byCategory: {
        gemstones: {
          hiddenFilters: ["fluorescence"],
          maxDeliveryDays: 5,
          minCarat: 0.5,
          allowedShapes: ["Round", "Oval"],
        },
      },
    },
    "gemstones",
  );
  assert.deepEqual(catFilterCfg.hiddenFilters, ["table", "fluorescence"]);
  assert.equal(catFilterCfg.maxDeliveryDays, 5);
  assert.equal(catFilterCfg.minCarat, 0.5);
  assert.deepEqual(catFilterCfg.allowedShapes, ["Round", "Oval"]);

  // Range bounds, allowedValues, and custom CSV attributes
  const customFilterCfg = resolveFilterConfigForCategory(
    {
      minTable: 52,
      maxTable: 65,
      allowedValues: { clarity: ["FL", "IF", "VVS1"] },
      customAttributes: [
        { label: "Origin", csvColumn: "mine_origin", type: "select", stoneKey: "natural", values: ["Canada", "Botswana"] },
      ],
    },
    "natural",
  );
  assert.equal(customFilterCfg.minTable, 52);
  assert.equal(customFilterCfg.maxTable, 65);
  assert.deepEqual(customFilterCfg.allowedValues.clarity, ["FL", "IF", "VVS1"]);
  assert.equal(customFilterCfg.customAttributes.length, 1);
  assert.equal(customFilterCfg.customAttributes[0].key, "mine_origin");
});

test("applyStorePricing computes read-time markup and rounding modes without mutating input", () => {
  const stone = { id: "s1", carats: 2.0, price: 1000, pricePerCarat: 500 };
  const markedUp = applyStorePricing(stone, normalizePricingConfig({ marginPercent: 20, roundoff: "nearest_5" }));
  assert.equal(markedUp.price, 1200);
  assert.equal(markedUp.pricePerCarat, 600);
  assert.equal(stone.price, 1000);

  const dot99 = applyStorePricing(stone, normalizePricingConfig({ marginPercent: 15, roundoff: "dot99" }));
  assert.equal(dot99.price, 1150.99);

  // Per-category and tiered price bracket overrides
  const tieredCfg = normalizePricingConfig({
    marginPercent: 10,
    roundoff: "none",
    byCategory: {
      lab: {
        marginPercent: 25,
        roundoff: "nearest_5",
        brackets: [
          { from: 0, to: 500, marginPercent: 40 },
          { from: 500.01, to: null, marginPercent: 20 },
        ],
      },
      gemstones: { marginPercent: 30, roundoff: "inherit" },
    },
  });
  assert.equal(applyStorePricing({ stoneKey: "natural", price: 1000, carats: 1 }, tieredCfg).price, 1100);
  assert.equal(applyStorePricing({ stoneKey: "lab", price: 400, carats: 1 }, tieredCfg).price, 560);
  assert.equal(applyStorePricing({ stoneKey: "lab", price: 1000, carats: 1 }, tieredCfg).price, 1200);
  assert.equal(applyStorePricing({ stoneKey: "gemstones", price: 1000, carats: 1 }, tieredCfg).price, 1300);

  // Per-vendor override takes precedence over category and default
  const vendorCfg = normalizePricingConfig({
    marginPercent: 10,
    byCategory: { natural: { marginPercent: 20 } },
    byVendor: { v_nivoda_nat: { marginPercent: 35, roundoff: "nearest_10" } },
  });
  assert.equal(
    applyStorePricing({ stoneKey: "natural", vendorId: "v_nivoda_nat", price: 1000, carats: 1 }, vendorCfg).price,
    1350,
  );
  assert.equal(
    applyStorePricing({ stoneKey: "natural", vendorId: "v_other", price: 1000, carats: 1 }, vendorCfg).price,
    1200,
  );

  // Sample diamonds are eligible for markup; private CSV feeds (My Diamonds / My Gemstones) are excluded
  assert.equal(isVendorMarkupEligible({ name: "Nivoda", sample: false }), true);
  assert.equal(isVendorMarkupEligible({ name: "Sample", sample: true }), true);
  assert.equal(isVendorMarkupEligible({ name: "My Diamonds", isPrivate: true }), false);
  assert.equal(isVendorMarkupEligible({ name: "My Gemstones", ownerShop: "test.myshopify.com" }), false);

  // Gross margin, profit floor, carat brackets, and strikethrough compare-at
  const advCfg = normalizePricingConfig({
    formulaMode: "gross_margin",
    marginPercent: 25,
    roundoff: "nearest_50",
    minProfitFloor: 150,
    compareAtMode: "percentage",
    compareAtValue: 20,
    bracketMode: "carat",
    brackets: [{ from: 0, to: 1.0, marginPercent: 20 }],
  });
  const advStone = applyStorePricing({ price: 400, carats: 0.8 }, advCfg);
  assert.equal(advStone.price, 550);
  assert.equal(advStone.compareAtPrice, 660);
});

test("normalizeRingCollections deduplicates and guarantees strictly one primary collection", () => {
  const list = normalizeRingCollections(
    [
      { id: "gid://shopify/Collection/10", handle: "halo", title: "Halo Rings" },
      { id: "gid://shopify/Collection/20", handle: "solitaire", title: "Solitaire Rings" },
      { id: "gid://shopify/Collection/10", handle: "halo", title: "Halo Rings" },
    ],
    { id: "gid://shopify/Collection/20", handle: "solitaire", title: "Solitaire Rings" },
  );
  assert.equal(list.length, 2);
  assert.equal(list.filter((c) => c.isPrimary).length, 1);
  assert.equal(list.find((c) => c.isPrimary)?.numericId, "20");

  // Fallback to index 0 when no primary is marked
  const auto = normalizeRingCollections([
    { id: "gid://shopify/Collection/30", handle: "vintage", title: "Vintage" },
  ]);
  assert.equal(auto[0].isPrimary, true);
  assert.equal(auto[0].url, "/collections/vintage");
});

test("delivery time normalization and effective delivery resolution", () => {
  assert.equal(DEFAULT_SHIPPING_DAYS, 10);
  assert.equal(normalizeShippingDays(""), null);
  assert.equal(normalizeShippingDays(null), null);
  assert.equal(normalizeShippingDays("0"), null);
  assert.equal(normalizeShippingDays("-3"), null);
  assert.equal(normalizeShippingDays("4.5"), null);
  assert.equal(normalizeShippingDays("7"), 7);

  assert.equal(normalizeMaxDeliveryDays(""), null);
  assert.equal(normalizeMaxDeliveryDays(undefined), null);
  assert.equal(normalizeMaxDeliveryDays("ignore"), null);
  assert.equal(normalizeMaxDeliveryDays("Ignore"), null);
  assert.equal(normalizeMaxDeliveryDays(5), 5);
  assert.equal(normalizeMaxDeliveryDays("15"), 15);
  assert.equal(normalizeMaxDeliveryDays(0), null);

  const vCfg = normalizeVendorConfig({
    mode: "all",
    shippingDaysByVendor: { v1: 5, v2: "12", bad: 0, empty: "" },
  });
  assert.deepEqual(vCfg.shippingDaysByVendor, { v1: 5, v2: 12 });

  // Precedence: stone.maxDeliveryDays -> stone.deliveryDays -> vendor.shippingDays -> 10
  assert.equal(resolveEffectiveDeliveryDays({ vendorId: "v1", maxDeliveryDays: 3 }, vCfg.shippingDaysByVendor), 3);
  assert.equal(resolveEffectiveDeliveryDays({ vendorId: "v1", deliveryDays: "6" }, vCfg.shippingDaysByVendor), 6);
  assert.equal(resolveEffectiveDeliveryDays({ vendorId: "v1", maxDeliveryDays: null }, vCfg.shippingDaysByVendor), 5);
  assert.equal(resolveEffectiveDeliveryDays({ vendorId: "unknown" }, vCfg.shippingDaysByVendor), 10);
  assert.equal(resolveEffectiveDeliveryDays({ vendorId: "v2", maxDeliveryDays: "bad" }, vCfg.shippingDaysByVendor), 12);

  assert.equal(formatShippingLabel(7), "Ships in 7 days");
  assert.equal(formatShippingLabel(null), "Ships in 10 days");
  assert.equal(formatShippingLabel("bad"), "Ships in 10 days");

  // normalizeFilterConfig handles "ignore" cleanly
  const fCfg = normalizeFilterConfig({
    maxDeliveryDays: "ignore",
    byCategory: {
      natural: { maxDeliveryDays: "5" },
      lab: { maxDeliveryDays: "ignore" },
    },
  });
  assert.equal(fCfg.maxDeliveryDays, null);
  assert.equal(fCfg.byCategory.natural.maxDeliveryDays, 5);
  assert.equal(fCfg.byCategory.lab, undefined);
});
