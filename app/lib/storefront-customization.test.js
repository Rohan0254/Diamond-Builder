import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  STOREFRONT_CATEGORY_OPTIONS,
  DEFAULT_ENABLED_CATEGORIES,
  normalizeEnabledCategories,
} from "./storefront-categories.js";
import {
  ACCENT_COLOR_PRESETS,
  DEFAULT_CUSTOMIZATION,
  THEME_PRESETS,
  countCustomizationChanges,
  getContrastRatio,
  getContrastTextColor,
  getThemeContrastColors,
  normalizeCertificateLogos,
  normalizeCustomization,
  normalizeDiamond2dStyle,
  normalizeDiamond3dStyle,
  normalizeDiamondStructureView,
  normalizeFilterLayout,
  normalizePageWidth,
  resolvePageWidthCss,
  normalizeHexColor,
  normalizeRadiusPx,
} from "./storefront-customization.js";
import {
  STONE_FILTER_SCHEMAS,
  buildCategoryFacetsFromRaw,
  getStoneFilterSchema,
} from "./stone-filter-config.js";

test("normalizeHexColor validates 6-digit hex, expands shorthand, and falls back cleanly", () => {
  assert.equal(normalizeHexColor("#0f172a"), "#0F172A");
  assert.equal(normalizeHexColor("#abc"), "#AABBCC");
  assert.equal(normalizeHexColor("invalid", "#1A1A1A"), "#1A1A1A");
  assert.equal(normalizeHexColor(null, "#F5F5F5"), "#F5F5F5");
});

test("getContrastTextColor automatically picks readable dark/light text for any background", () => {
  assert.equal(getContrastTextColor("#1A1A1A"), "#FFFFFF");
  assert.equal(getContrastTextColor("#0F172A"), "#FFFFFF");
  assert.equal(getContrastTextColor("#14532D"), "#FFFFFF");
  assert.equal(getContrastTextColor("#B45309"), "#FFFFFF");
  assert.equal(getContrastTextColor("#F5F5F5"), "#111827");
  assert.equal(getContrastTextColor("#FAF7F2"), "#111827");
  assert.equal(getContrastTextColor("#FDE047"), "#111827");
  assert.ok(getContrastRatio("#1A1A1A", getContrastTextColor("#1A1A1A")) >= 7);
});

test("getThemeContrastColors adapts muted/text tokens for dark secondary backgrounds", () => {
  const darkSecondary = getThemeContrastColors({
    primaryColor: "#F8FAFC",
    secondaryColor: "#1E293B",
    accentColor: "#B45309",
  });
  assert.equal(darkSecondary.primaryTextColor, "#111827");
  assert.equal(darkSecondary.secondaryTextColor, "#FFFFFF");
  assert.equal(darkSecondary.secondaryMutedColor, "#CBD5E1");
  assert.equal(darkSecondary.accentTextColor, "#FFFFFF");
});

test("normalizeRadiusPx snaps values to supported Sharp(4), Rounded(10), or Soft(16)", () => {
  assert.equal(normalizeRadiusPx(4), 4);
  assert.equal(normalizeRadiusPx("16"), 16);
  assert.equal(normalizeRadiusPx(6), 4);
  assert.equal(normalizeRadiusPx(14), 16);
  assert.equal(normalizeRadiusPx(null), 10);
  assert.equal(normalizeRadiusPx(""), 10);
  assert.equal(normalizeRadiusPx(undefined), 10);
});

test("normalizeFilterLayout validates upper vs side modes", () => {
  assert.equal(normalizeFilterLayout("side"), "side");
  assert.equal(normalizeFilterLayout("SIDEBAR"), "side");
  assert.equal(normalizeFilterLayout("upper"), "upper");
  assert.equal(normalizeFilterLayout("other"), DEFAULT_CUSTOMIZATION.filterLayout);
});

test("normalizePageWidth & resolvePageWidthCss validate presets and CSS values", () => {
  assert.equal(normalizePageWidth("1140px"), "1140");
  assert.equal(normalizePageWidth("compact"), "1140");
  assert.equal(normalizePageWidth("wide"), "1440");
  assert.equal(normalizePageWidth("100%"), "full");
  assert.equal(normalizePageWidth("unknown"), DEFAULT_CUSTOMIZATION.pageWidth);
  assert.equal(resolvePageWidthCss("1140"), "1140px");
  assert.equal(resolvePageWidthCss("1280"), "1280px");
  assert.equal(resolvePageWidthCss("1440"), "1440px");
  assert.equal(resolvePageWidthCss("full"), "100%");
});

test("normalizeCustomization preserves fallback stripStyle, accentColor, and auto text contrast", () => {
  const result = normalizeCustomization(
    {
      primaryColor: "#14532d",
      secondaryColor: "#faf7f2",
      accentColor: "#1d4ed8",
    },
    "3",
  );
  assert.equal(result.primaryColor, "#14532D");
  assert.equal(result.secondaryColor, "#FAF7F2");
  assert.equal(result.accentColor, "#1D4ED8");
  assert.equal(result.primaryTextColor, "#FFFFFF");
  assert.equal(result.secondaryTextColor, "#111827");
  assert.equal(result.accentTextColor, "#FFFFFF");
  assert.equal(result.stripStyle, "3");
  assert.equal(THEME_PRESETS.length, 4);
});

test("countCustomizationChanges counts exact number of modified editable fields", () => {
  const base = normalizeCustomization(DEFAULT_CUSTOMIZATION);
  assert.equal(countCustomizationChanges(base, base), 0);
  const edited = normalizeCustomization({
    ...base,
    primaryColor: "#0F172A",
    accentColor: "#047857",
    filterLayout: "side",
  });
  assert.equal(countCustomizationChanges(edited, base), 3);
});

test("normalizeCertificateLogos keeps valid https lab logos and drops the rest", () => {
  const logos = normalizeCertificateLogos({
    " gia ": "https://cdn.shopify.com/s/files/gia.png",
    IGI: "http://insecure.example/igi.png",
    GCAL: "not a url",
    "": "https://cdn.shopify.com/blank.png",
  });
  assert.deepEqual(logos, { GIA: "https://cdn.shopify.com/s/files/gia.png" });
  assert.deepEqual(
    normalizeCertificateLogos([{ lab: "igi", url: "https://cdn.shopify.com/igi.svg" }]),
    { IGI: "https://cdn.shopify.com/igi.svg" },
  );
  assert.deepEqual(normalizeCertificateLogos(null), {});

  const base = normalizeCustomization(DEFAULT_CUSTOMIZATION);
  const withLogo = normalizeCustomization({ ...base, certificateLogos: logos });
  assert.equal(countCustomizationChanges(withLogo, base), 1);
  assert.equal(countCustomizationChanges(withLogo, normalizeCustomization(withLogo)), 0);
});

test("storefront categories include Natural Colored Diamonds and normalize cleanly", () => {
  const keys = STOREFRONT_CATEGORY_OPTIONS.map((c) => c.key);
  assert.ok(keys.includes("naturalColored"));
  assert.equal(DEFAULT_ENABLED_CATEGORIES.naturalColored, true);
  assert.equal(normalizeEnabledCategories({}).naturalColored, true);
  assert.equal(normalizeEnabledCategories({ naturalColored: false }).naturalColored, false);
});

test("Sidekick action and data tool inputSchemas stay strictly under 1 KB and include naturalColored", () => {
  const actionTools = JSON.parse(
    fs.readFileSync(path.resolve("extensions/sidekick-actions/tools.json"), "utf8"),
  );
  const dataTools = JSON.parse(
    fs.readFileSync(path.resolve("extensions/sidekick-tools/tools.json"), "utf8"),
  );

  for (const tool of [...actionTools, ...dataTools]) {
    const schemaBytes = Buffer.byteLength(JSON.stringify(tool.inputSchema), "utf8");
    assert.ok(schemaBytes < 1024, `${tool.name} inputSchema too large: ${schemaBytes} bytes`);
  }

  const cfgTool = actionTools.find((t) => t.name === "configure_builder_settings");
  assert.ok(cfgTool?.inputSchema?.properties?.naturalColored);

  const searchTool = dataTools.find((t) => t.name === "search_diamonds");
  assert.ok(searchTool?.inputSchema?.properties?.category?.enum?.includes("naturalColored"));
  assert.ok(searchTool?.inputSchema?.properties?.category?.enum?.includes("gemstones"));
});

test("diamondStructureView and diamond3dStyle normalize valid values and fall back safely", () => {
  assert.equal(normalizeDiamondStructureView("2D"), "2d");
  assert.equal(normalizeDiamondStructureView("3d"), "3d");
  assert.equal(normalizeDiamondStructureView("invalid"), "3d");

  assert.equal(normalizeDiamond3dStyle("dark_polish"), "dark_polish");
  assert.equal(normalizeDiamond3dStyle("glass"), "crystal");
  assert.equal(normalizeDiamond3dStyle("CRYSTAL"), "crystal");
  assert.equal(normalizeDiamond3dStyle("polish"), "polish");
  assert.equal(normalizeDiamond3dStyle("blueprint"), "blueprint");
  assert.equal(normalizeDiamond3dStyle("unknown"), "crystal");

  assert.equal(normalizeDiamond2dStyle("MINIMAL"), "minimal");
  assert.equal(normalizeDiamond2dStyle("crystal"), "crystal");
  assert.equal(normalizeDiamond2dStyle("obsidian"), "obsidian");
  assert.equal(normalizeDiamond2dStyle("blueprint"), "blueprint");
  assert.equal(normalizeDiamond2dStyle("unknown"), "blueprint");

  const base = normalizeCustomization(DEFAULT_CUSTOMIZATION);
  const edited = normalizeCustomization({
    ...base,
    diamondStructureView: "2d",
    diamond3dStyle: "dark_polish",
    diamond2dStyle: "obsidian",
  });
  assert.equal(edited.diamondStructureView, "2d");
  assert.equal(edited.diamond3dStyle, "dark_polish");
  assert.equal(edited.diamond2dStyle, "obsidian");
  assert.equal(countCustomizationChanges(edited, base), 3);
});

test("stone filter schemas configure gemstones distinctly and fall back cleanly when count is 0", () => {
  const gemSchema = getStoneFilterSchema("gemstones");
  assert.equal(gemSchema.defaultColorMode, "fancy");
  assert.equal(gemSchema.moreFilters.includes("fluorescence"), false);
  assert.equal(Object.keys(STONE_FILTER_SCHEMAS).includes("gemstones"), true);

  const emptyGem = buildCategoryFacetsFromRaw({ count: 0 }, "gemstones");
  assert.equal(emptyGem.hasInventory, false);
  assert.equal(emptyGem.colorMode, "fancy");
  assert.deepEqual(emptyGem.whiteColors, []);
  assert.ok(emptyGem.fancyColors.includes("Blue"));
  assert.deepEqual(emptyGem.fluorescences, []);
  assert.equal(emptyGem.tableRange, null);
  assert.equal(emptyGem.depthRange, null);
});

test("buildCategoryFacetsFromRaw adapts shapes, colors, certs, and bounds from DB values", () => {
  const dbFacets = buildCategoryFacetsFromRaw(
    {
      count: 728,
      shapes: ["Round"],
      colors: ["G", "D", "F", "E"],
      clarities: ["VS2", "IF", "VVS1", "VVS2", "VS1"],
      cuts: ["Excellent", "Ideal"],
      polishes: ["Excellent"],
      symmetries: ["Excellent"],
      fluorescences: ["None"],
      certificates: ["IGI", "GIA", "CustomLab"],
      minPrice: 135.95,
      maxPrice: 11914.2,
      minCarat: 1,
      maxCarat: 13.02,
      minTable: 54,
      maxTable: 63,
      minDepth: 58.1,
      maxDepth: 63.6,
      minLwRatio: 0.9854,
      maxLwRatio: 0.9987,
    },
    "colored",
  );

  assert.equal(dbFacets.hasInventory, true);
  assert.equal(dbFacets.count, 728);
  assert.deepEqual(dbFacets.shapes, ["Round"]);
  assert.equal(dbFacets.colorMode, "white");
  assert.deepEqual(dbFacets.whiteColors, ["D", "E", "F", "G"]);
  assert.deepEqual(dbFacets.fancyColors, []);
  assert.deepEqual(dbFacets.clarities, ["IF", "VVS1", "VVS2", "VS1", "VS2"]);
  assert.deepEqual(dbFacets.cuts, ["Ideal", "Excellent"]);
  assert.deepEqual(dbFacets.certificates, ["GIA", "IGI", "Other"]);
  assert.equal(dbFacets.priceRange.min, 0);
  assert.equal(dbFacets.priceRange.max, 12000);
  assert.equal(dbFacets.priceRange.unboundedMax, false);
  assert.equal(dbFacets.caratRange.min, 1);
  assert.equal(dbFacets.caratRange.max, 13.25);
  assert.deepEqual(dbFacets.tableRange.min, 54);
  assert.deepEqual(dbFacets.tableRange.max, 63);
});

test("buildCategoryFacetsFromRaw enables both White and Fancy modes when DB contains mixed colors", () => {
  const mixed = buildCategoryFacetsFromRaw(
    {
      count: 42,
      shapes: ["Oval", "Round"],
      colors: ["D", "Yellow", "Pink", "E"],
      clarities: ["VVS1"],
      cuts: ["Ideal"],
      polishes: [],
      symmetries: [],
      fluorescences: [],
      certificates: ["GIA"],
      minPrice: 900,
      maxPrice: 4500,
      minCarat: 0.5,
      maxCarat: 2.1,
    },
    "naturalColored",
  );
  assert.equal(mixed.colorMode, "both");
  assert.deepEqual(mixed.shapes, ["Round", "Oval"]);
  assert.deepEqual(mixed.whiteColors, ["D", "E"]);
  assert.deepEqual(mixed.fancyColors, ["Yellow", "Pink"]);
  assert.equal(mixed.moreFilters.includes("polish"), false);
  assert.equal(mixed.moreFilters.includes("table"), false);
});

test("detailGalleryLayout normalizes side/bottom and falls back to side", async () => {
  const { normalizeDetailGalleryLayout, normalizeCustomization } = await import(
    "./storefront-customization.js"
  );
  assert.equal(normalizeDetailGalleryLayout("side"), "side");
  assert.equal(normalizeDetailGalleryLayout("bottom"), "bottom");
  assert.equal(normalizeDetailGalleryLayout("invalid"), "side");
  assert.equal(normalizeCustomization({ detailGalleryLayout: "bottom" }).detailGalleryLayout, "bottom");
  assert.equal(normalizeCustomization({}).detailGalleryLayout, "side");
});

test("stores without a saved accent color get the black default, which is a preset", () => {
  assert.equal(normalizeCustomization({}).accentColor, "#1A1A1A");
  assert.equal(ACCENT_COLOR_PRESETS[0].hex, DEFAULT_CUSTOMIZATION.accentColor);
  assert.equal(THEME_PRESETS[0].accentColor, DEFAULT_CUSTOMIZATION.accentColor);
  assert.equal(normalizeCustomization({ accentColor: "#B45309" }).accentColor, "#B45309");
});
