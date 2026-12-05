import assert from "node:assert/strict";
import test from "node:test";
import {
  applyStorePricing,
  buildStoreFilterCatalog,
  getVisibleStoreFilterChips,
  groupVendorsByProvider,
  normalizeFilterConfig,
  normalizePricingConfig,
  normalizeRingCollections,
  normalizeVendorConfig,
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
});

test("applyStorePricing computes read-time markup and rounding modes without mutating input", () => {
  const stone = { id: "s1", carats: 2.0, price: 1000, pricePerCarat: 500 };
  const markedUp = applyStorePricing(stone, normalizePricingConfig({ marginPercent: 20, roundoff: "nearest_5" }));
  assert.equal(markedUp.price, 1200);
  assert.equal(markedUp.pricePerCarat, 600);
  assert.equal(stone.price, 1000);

  const dot99 = applyStorePricing(stone, normalizePricingConfig({ marginPercent: 15, roundoff: "dot99" }));
  assert.equal(dot99.price, 1150.99);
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
