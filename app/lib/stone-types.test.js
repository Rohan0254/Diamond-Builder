import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_STONE_TYPES,
  detectCsvColumnMapping,
  formatDynamicStoneTitle,
  generateSampleCsvForStoneType,
  normalizeStoneRowWithConfig,
  resolveStoneKeyFromVendor,
  resolveStoneType,
  splitFancyColorAndIntensity,
} from "./stone-types.js";
import { diamondTitle } from "../features/diamonds/diamond-title.js";
import { analyzeAndNormalizeCsv, parseCsv } from "../vendor-import.server.js";

test("resolveStoneType maps legacy vendor categories and storefront keys to canonical stoneKey", () => {
  assert.equal(resolveStoneType("natural").stoneKey, "natural");
  assert.equal(resolveStoneType("Lab Grown Natural").stoneKey, "lab");
  assert.equal(resolveStoneType("Lab Grown Colored").stoneKey, "colored");
  assert.equal(resolveStoneType("Lab Grown").stoneKey, "lab");
  assert.equal(resolveStoneType("colored").stoneKey, "colored");
  assert.equal(resolveStoneType("naturalColored").stoneKey, "natural_colored");
  assert.equal(resolveStoneType("Natural Colored Diamonds").stoneKey, "natural_colored");
  assert.equal(resolveStoneType("gemstones").stoneKey, "gemstones");
  assert.equal(resolveStoneKeyFromVendor({ category: "Gemstones" }), "gemstones");
  assert.equal(resolveStoneKeyFromVendor({ stoneKey: "natural_colored", category: "Natural" }), "natural_colored");
});

test("splitFancyColorAndIntensity extracts intensity and overtone shade from combined color strings", () => {
  assert.deepEqual(splitFancyColorAndIntensity("Fancy Intense Yellow", null, null), {
    color: "Yellow",
    intensity: "Fancy Intense",
    colorShade: null,
  });
  assert.deepEqual(splitFancyColorAndIntensity("Fancy Vivid Purplish Pink", null, null), {
    color: "Pink",
    intensity: "Fancy Vivid",
    colorShade: "Purplish Pink",
  });
  assert.deepEqual(splitFancyColorAndIntensity("d", null, null), {
    color: "D",
    intensity: null,
    colorShade: null,
  });
  assert.deepEqual(splitFancyColorAndIntensity("Royal Blue", null, null), {
    color: "Blue",
    intensity: null,
    colorShade: "Royal Blue",
  });
});

test("detectCsvColumnMapping resolves legacy keys, supplier aliases, and Vendor.columnMap overrides", () => {
  const coloredCfg = resolveStoneType("colored");
  const { mappedHeaders, unmappedHeaders } = detectCsvColumnMapping(
    ["Stock#", "colore", "pol", "symm", "flo", "ReportNo", "CustomHue", "Weight", "ExtraCol"],
    coloredCfg,
    { CustomHue: "colorShade" },
  );

  assert.equal(mappedHeaders["Stock#"], "stockId");
  assert.equal(mappedHeaders.colore, "color");
  assert.equal(mappedHeaders.pol, "polish");
  assert.equal(mappedHeaders.symm, "symmetry");
  assert.equal(mappedHeaders.flo, "fluorescence");
  assert.equal(mappedHeaders.ReportNo, "reportNo");
  assert.equal(mappedHeaders.CustomHue, "colorShade");
  assert.equal(mappedHeaders.Weight, "carats");
  assert.deepEqual(unmappedHeaders, ["ExtraCol"]);
});

test("normalizeStoneRowWithConfig cleans stone-specific fields and computes dimensions and pricePerCarat", () => {
  const naturalCfg = resolveStoneType("natural");
  const natRes = normalizeStoneRowWithConfig(
    {
      stockNo: "NAT-001",
      shape: "RD",
      carats: "1.50",
      colore: "e",
      clarity: "vvs2",
      cut: "ID",
      pol: "EX",
      symm: "VG",
      flo: "N",
      measurement: "7.30 * 7.34 * 4.52",
      price: "9000",
      gemType: "ShouldBeClearedForDiamond",
    },
    { stoneConfig: naturalCfg, vendorId: "v1" },
  );

  assert.equal(natRes.ok, true);
  assert.equal(natRes.data.stoneKey, "natural");
  assert.equal(natRes.data.shape, "Round");
  assert.equal(natRes.data.color, "E");
  assert.equal(natRes.data.clarity, "VVS2");
  assert.equal(natRes.data.cut, "Ideal");
  assert.equal(natRes.data.polish, "Excellent");
  assert.equal(natRes.data.symmetry, "Very Good");
  assert.equal(natRes.data.fluorescence, "None");
  assert.equal(natRes.data.length, 7.3);
  assert.equal(natRes.data.width, 7.34);
  assert.equal(natRes.data.height, 4.52);
  assert.equal(natRes.data.pricePerCarat, 6000);
  assert.equal(natRes.data.gemType, null);

  const gemCfg = resolveStoneType("gemstones");
  const gemRes = normalizeStoneRowWithConfig(
    {
      stockId: "GEM-001",
      shape: "OV",
      carats: "2.00",
      color: "Royal Blue",
      variety: "Blue Sapphire",
      treatment: "H",
      pricePerCarat: "800",
      intensity: "ShouldBeClearedForGemstone",
    },
    { stoneConfig: gemCfg, vendorId: "v2" },
  );

  assert.equal(gemRes.ok, true);
  assert.equal(gemRes.data.stoneKey, "gemstones");
  assert.equal(gemRes.data.shape, "Oval");
  assert.equal(gemRes.data.color, "Blue");
  assert.equal(gemRes.data.colorShade, "Royal Blue");
  assert.equal(gemRes.data.gemType, "Sapphire");
  assert.equal(gemRes.data.treatment, "Heated");
  assert.equal(gemRes.data.price, 1600);
  assert.equal(gemRes.data.intensity, null);
});

test("formatDynamicStoneTitle & diamondTitle render distinct accurate titles for all 5 stone types", () => {
  assert.equal(
    diamondTitle({ carats: 1.5, shape: "Round", stoneKey: "natural", color: "D" }),
    "1.5ct Round Natural Diamond",
  );
  assert.equal(
    diamondTitle({ carats: 2.0, shape: "Oval", stoneKey: "lab", color: "E" }),
    "2ct Oval Lab Grown Diamond",
  );
  assert.equal(
    diamondTitle({ carats: 1.25, shape: "Cushion", stoneKey: "colored", intensity: "Fancy Intense", color: "Yellow" }),
    "1.25ct Fancy Intense Yellow Cushion Diamond",
  );
  assert.equal(
    diamondTitle({ carats: 1.0, shape: "Radiant", stoneKey: "natural_colored", intensity: "Fancy Vivid", color: "Pink" }),
    "1ct Fancy Vivid Pink Radiant Natural Diamond",
  );
  assert.equal(
    diamondTitle({ carats: 1.85, shape: "Oval", stoneKey: "gemstones", color: "Blue", gemType: "Sapphire" }),
    "1.85ct Oval Blue Sapphire",
  );
  // White letter stored under colored category gracefully avoids awkward "D Diamond"
  assert.equal(
    formatDynamicStoneTitle({ carats: 2.09, shape: "Round", stoneKey: "colored", color: "D" }, DEFAULT_STONE_TYPES),
    "2.09ct Round Diamond",
  );
});

test("parseCsv and analyzeAndNormalizeCsv support semicolon/CSV feeds and partial merge_update key pairs", () => {
  const semiCsv = "stockId;shape;carats;color;price\nS1;Round;1.2;F;2400\nS1;Round;1.2;E;2500\n";
  const parsed = parseCsv(semiCsv);
  assert.equal(parsed.length, 2);

  const labCfg = resolveStoneType("lab");
  const fullAnalysis = analyzeAndNormalizeCsv({
    csvText: semiCsv,
    vendor: { id: "v-lab", stoneKey: "lab", sample: false },
    stoneConfig: labCfg,
    mode: "full_sync",
  });
  assert.equal(fullAnalysis.entries.length, 1);
  assert.equal(fullAnalysis.entries[0].fullData.color, "E");
  assert.equal(fullAnalysis.entries[0].fullData.price, 2500);

  // Merge update with ONLY stockId + price + color leaves other fields untouched in partialData
  const partialCsv = "stockId,price,color\nS1,2750,D\n";
  const mergeAnalysis = analyzeAndNormalizeCsv({
    csvText: partialCsv,
    vendor: { id: "v-lab", stoneKey: "lab", sample: false },
    stoneConfig: labCfg,
    mode: "merge_update",
  });
  assert.equal(mergeAnalysis.entries.length, 1);
  const partial = mergeAnalysis.entries[0].partialData;
  assert.equal(partial.price, 2750);
  assert.equal(partial.color, "D");
  assert.equal("shape" in partial, false);
  assert.equal("image" in partial, false);
});

test("generateSampleCsvForStoneType produces valid parseable CSV for every stone type", () => {
  for (const cfg of DEFAULT_STONE_TYPES) {
    const csv = generateSampleCsvForStoneType(cfg);
    const analysis = analyzeAndNormalizeCsv({
      csvText: csv,
      vendor: { id: "test-vendor", stoneKey: cfg.stoneKey },
      stoneConfig: cfg,
      mode: "full_sync",
    });
    assert.equal(analysis.skippedCount, 0, `Expected 0 skipped rows for ${cfg.stoneKey}`);
    assert.equal(analysis.entries.length, 1);
    assert.equal(analysis.missingRequiredHeaders.length, 0, `Missing headers for ${cfg.stoneKey}`);
  }
});
