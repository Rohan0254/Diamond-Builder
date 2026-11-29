export const COMMON_SHAPES = Object.freeze([
  "Round",
  "Oval",
  "Emerald",
  "Pear",
  "Princess",
  "Cushion",
  "Radiant",
  "Marquise",
  "Heart",
  "Asscher",
]);

export const EXTRA_SHAPES_ORDER = Object.freeze([
  "Baguette",
  "Trilliant",
  "Triangular",
  "European",
  "Square",
  "Other",
]);

export const WHITE_COLOR_GRADES = Object.freeze([
  "D",
  "E",
  "F",
  "G",
  "H",
  "I",
  "J",
  "K",
  "L",
  "M",
]);

export const FANCY_COLOR_HUES = Object.freeze([
  "Yellow",
  "Pink",
  "Blue",
  "Green",
  "Orange",
  "Brown",
  "Champagne",
  "Grey",
  "Violet",
]);

export const GEMSTONE_COLOR_HUES = Object.freeze([
  "Blue",
  "Pink",
  "Green",
  "Red",
  "Yellow",
  "Purple",
  "Peach",
  "Orange",
  "Teal",
]);

export const CLARITY_GRADES = Object.freeze([
  "FL",
  "IF",
  "VVS1",
  "VVS2",
  "VS1",
  "VS2",
  "SI1",
  "SI2",
  "I1",
  "I2",
  "I3",
]);

export const QUALITY_GRADES = Object.freeze([
  "Ideal",
  "Excellent",
  "Very Good",
  "Good",
  "Fair to Good",
  "Fair",
  "Poor",
]);

export const FLUORESCENCE_GRADES = Object.freeze([
  "None",
  "Very Slight",
  "Faint",
  "Faint Medium",
  "Medium",
  "Medium Strong",
  "Strong",
  "Very Strong",
  "Slight",
]);

export const STANDARD_CERTIFICATES = Object.freeze([
  "GIA",
  "IGI",
  "HRD",
  "AGS",
  "GCAL",
]);

/**
 * Per-stone filter configurations. When DB facets have active inventory (`count > 0`),
 * available options and min/max slider bounds adapt directly to DB values; when a category
 * has 0 stones imported, these stone-specific schemas govern which filters display.
 */
export const STONE_FILTER_SCHEMAS = Object.freeze({
  natural: {
    pageType: "natural",
    title: "Natural Diamonds",
    subtitle: "Explore certified earth-mined stones ready for your custom ring.",
    defaultColorMode: "white",
    primaryFilters: ["shape", "price", "carat", "color", "clarity"],
    moreFilters: [
      "cut",
      "polish",
      "symmetry",
      "fluorescence",
      "table",
      "depth",
      "lwRatio",
      "certificate",
    ],
    defaultFancyColors: FANCY_COLOR_HUES,
  },
  lab: {
    pageType: "lab",
    title: "Lab Grown Diamonds",
    subtitle: "Explore our curated selection of certified lab grown diamonds.",
    defaultColorMode: "white",
    primaryFilters: ["shape", "price", "carat", "color", "clarity"],
    moreFilters: [
      "cut",
      "polish",
      "symmetry",
      "fluorescence",
      "table",
      "depth",
      "lwRatio",
      "certificate",
    ],
    defaultFancyColors: FANCY_COLOR_HUES,
  },
  gemstones: {
    pageType: "gemstones",
    title: "Gemstones",
    subtitle: "Sapphire, emerald, ruby, and fine natural colored gemstones.",
    defaultColorMode: "fancy",
    primaryFilters: ["shape", "price", "carat", "color", "clarity"],
    moreFilters: ["cut", "polish", "symmetry", "lwRatio", "certificate"],
    defaultFancyColors: GEMSTONE_COLOR_HUES,
  },
  colored: {
    pageType: "colored",
    title: "Colored Diamonds",
    subtitle: "Fancy yellow, pink, blue, and rare colored diamonds.",
    defaultColorMode: "fancy",
    primaryFilters: ["shape", "price", "carat", "color", "clarity"],
    moreFilters: [
      "cut",
      "polish",
      "symmetry",
      "fluorescence",
      "table",
      "depth",
      "lwRatio",
      "certificate",
    ],
    defaultFancyColors: FANCY_COLOR_HUES,
  },
  naturalColored: {
    pageType: "naturalColored",
    title: "Natural Colored Diamonds",
    subtitle: "Rare earth-mined fancy yellow, pink, blue, and collector hues.",
    defaultColorMode: "fancy",
    primaryFilters: ["shape", "price", "carat", "color", "clarity"],
    moreFilters: [
      "cut",
      "polish",
      "symmetry",
      "fluorescence",
      "table",
      "depth",
      "lwRatio",
      "certificate",
    ],
    defaultFancyColors: FANCY_COLOR_HUES,
  },
});

export function getStoneFilterSchema(pageType) {
  return STONE_FILTER_SCHEMAS[pageType] || STONE_FILTER_SCHEMAS.natural;
}

function cleanStrings(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Map();
  for (const raw of list) {
    if (raw === null || raw === undefined) continue;
    const str = String(raw).trim();
    if (!str) continue;
    const key = str.toLowerCase();
    if (!seen.has(key)) seen.set(key, str);
  }
  return Array.from(seen.values());
}

function sortByCanonicalOrder(values, canonicalOrder) {
  const indexMap = new Map(
    canonicalOrder.map((val, idx) => [val.toLowerCase(), { val, idx }]),
  );
  const matched = [];
  const extras = [];
  const used = new Set();

  for (const raw of cleanStrings(values)) {
    const hit = indexMap.get(raw.toLowerCase());
    if (hit) {
      if (!used.has(hit.idx)) {
        used.add(hit.idx);
        matched.push(hit);
      }
    } else {
      extras.push(raw);
    }
  }

  matched.sort((a, b) => a.idx - b.idx);
  extras.sort((a, b) => a.localeCompare(b));
  return [...matched.map((m) => m.val), ...extras];
}

function partitionDbColors(rawColors, pageType) {
  const cleaned = cleanStrings(rawColors);
  const whiteGradeSet = new Set(WHITE_COLOR_GRADES);
  const extraWhiteSet = new Set(["N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z", "M+"]);
  const whiteFound = [];
  const fancyFound = [];

  for (const raw of cleaned) {
    const upper = raw.toUpperCase();
    if (pageType !== "gemstones" && (whiteGradeSet.has(upper) || extraWhiteSet.has(upper))) {
      whiteFound.push(upper === "M+" || (upper.length === 1 && upper >= "N" && upper <= "Z") ? "M+" : upper);
    } else {
      const titled = raw.replace(/\b\w/g, (ch) => ch.toUpperCase());
      fancyFound.push(titled);
    }
  }

  const orderedWhite = sortByCanonicalOrder(whiteFound, [...WHITE_COLOR_GRADES, "M+"]);
  const orderedFancy = sortByCanonicalOrder(
    fancyFound,
    pageType === "gemstones" ? GEMSTONE_COLOR_HUES : FANCY_COLOR_HUES,
  );
  return { whiteColors: orderedWhite, fancyColors: orderedFancy };
}

function normalizeCertificateFacets(rawCerts) {
  const cleaned = cleanStrings(rawCerts);
  const standardLower = new Map(
    STANDARD_CERTIFICATES.map((lab, idx) => [lab.toLowerCase(), { lab, idx }]),
  );
  const matched = [];
  const used = new Set();
  let hasOther = false;

  for (const raw of cleaned) {
    const hit = standardLower.get(raw.toLowerCase());
    if (hit) {
      if (!used.has(hit.idx)) {
        used.add(hit.idx);
        matched.push(hit);
      }
    } else {
      hasOther = true;
    }
  }

  matched.sort((a, b) => a.idx - b.idx);
  const out = matched.map((m) => m.lab);
  if (hasOther) out.push("Other");
  return out;
}

function buildPriceBounds(minVal, maxVal) {
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || maxVal <= 0) {
    return {
      min: 0,
      max: 50000,
      step: 250,
      unboundedMax: true,
      hasData: false,
    };
  }
  const minBound = minVal <= 500 ? 0 : Math.max(0, Math.floor(minVal / 250) * 250);
  const niceCeil =
    maxVal <= 2000
      ? Math.ceil(maxVal / 250) * 250
      : maxVal <= 20000
        ? Math.ceil(maxVal / 1000) * 1000
        : Math.ceil(maxVal / 5000) * 5000;
  const maxBound = Math.max(minBound + 500, niceCeil);
  return {
    min: minBound,
    max: maxBound,
    step: maxBound - minBound <= 2500 ? 50 : maxBound - minBound <= 15000 ? 100 : 250,
    unboundedMax: maxBound >= 50000,
    hasData: true,
  };
}

function buildDecimalBounds(minVal, maxVal, fallbackMin, fallbackMax, step, tickStep) {
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return {
      min: fallbackMin,
      max: fallbackMax,
      step,
      unboundedMax: fallbackMax === 5,
      hasData: false,
    };
  }
  let lo = Math.floor(minVal / tickStep) * tickStep;
  let hi = Math.ceil(maxVal / tickStep) * tickStep;
  if (hi <= lo) hi = lo + tickStep;
  return {
    min: Number(lo.toFixed(2)),
    max: Number(hi.toFixed(2)),
    step,
    unboundedMax: false,
    hasData: true,
  };
}

/**
 * Normalizes a MongoDB `$group` aggregation result into a compact, frontend-ready
 * facet & stone configuration object.
 */
export function buildCategoryFacetsFromRaw(raw, pageType = "natural") {
  const schema = getStoneFilterSchema(pageType);
  const count = Number(raw?.count || 0);

  if (count <= 0) {
    return {
      pageType: schema.pageType,
      count: 0,
      hasInventory: false,
      defaultColorMode: schema.defaultColorMode,
      colorMode: schema.defaultColorMode,
      primaryFilters: [...schema.primaryFilters],
      moreFilters: [...schema.moreFilters],
      shapes: [...COMMON_SHAPES],
      whiteColors: schema.defaultColorMode === "white" ? [...WHITE_COLOR_GRADES] : [],
      fancyColors: [...schema.defaultFancyColors],
      clarities: CLARITY_GRADES.slice(0, 9),
      cuts: ["Ideal", "Excellent", "Very Good", "Good", "Fair"],
      polishes: ["Ideal", "Excellent", "Very Good", "Good", "Fair"],
      symmetries: ["Ideal", "Excellent", "Very Good", "Good", "Fair"],
      fluorescences: schema.moreFilters.includes("fluorescence")
        ? ["None", "Faint", "Medium", "Strong", "Very Strong"]
        : [],
      certificates: [...STANDARD_CERTIFICATES, "Other"],
      priceRange: { min: 0, max: 50000, step: 250, unboundedMax: true, hasData: false },
      caratRange: { min: 0.2, max: 5.0, step: 0.05, unboundedMax: true, hasData: false },
      tableRange: schema.moreFilters.includes("table")
        ? { min: 40, max: 70, step: 1, unboundedMax: false, hasData: false }
        : null,
      depthRange: schema.moreFilters.includes("depth")
        ? { min: 50, max: 80, step: 1, unboundedMax: false, hasData: false }
        : null,
      lwRatioRange: schema.moreFilters.includes("lwRatio")
        ? { min: 0.8, max: 3.0, step: 0.05, unboundedMax: false, hasData: false }
        : null,
    };
  }

  const shapes = sortByCanonicalOrder(raw?.shapes, [...COMMON_SHAPES, ...EXTRA_SHAPES_ORDER]);
  const { whiteColors, fancyColors } = partitionDbColors(raw?.colors, schema.pageType);
  const hasWhite = whiteColors.length > 0;
  const hasFancy = fancyColors.length > 0;
  const colorMode =
    hasWhite && hasFancy ? "both" : hasWhite ? "white" : hasFancy ? "fancy" : "none";
  const defaultColorMode =
    colorMode === "both" ? schema.defaultColorMode : colorMode === "none" ? schema.defaultColorMode : colorMode;

  const clarities = sortByCanonicalOrder(raw?.clarities, CLARITY_GRADES);
  const cuts = sortByCanonicalOrder(raw?.cuts, QUALITY_GRADES);
  const polishes = sortByCanonicalOrder(raw?.polishes, QUALITY_GRADES);
  const symmetries = sortByCanonicalOrder(raw?.symmetries, QUALITY_GRADES);
  const fluorescences = sortByCanonicalOrder(raw?.fluorescences, FLUORESCENCE_GRADES);
  const certificates = normalizeCertificateFacets(raw?.certificates);

  const priceRange = buildPriceBounds(raw?.minPrice, raw?.maxPrice);
  const caratRange = buildDecimalBounds(raw?.minCarat, raw?.maxCarat, 0.2, 5.0, 0.05, 0.25);
  const tableRange = Number.isFinite(raw?.minTable) && Number.isFinite(raw?.maxTable)
    ? buildDecimalBounds(raw.minTable, raw.maxTable, 40, 70, 1, 1)
    : null;
  const depthRange = Number.isFinite(raw?.minDepth) && Number.isFinite(raw?.maxDepth)
    ? buildDecimalBounds(raw.minDepth, raw.maxDepth, 50, 80, 1, 1)
    : null;
  const lwRatioRange = Number.isFinite(raw?.minLwRatio) && Number.isFinite(raw?.maxLwRatio)
    ? buildDecimalBounds(raw.minLwRatio, raw.maxLwRatio, 0.8, 3.0, 0.05, 0.05)
    : null;

  const primaryFilters = [];
  if (shapes.length) primaryFilters.push("shape");
  if (priceRange.hasData) primaryFilters.push("price");
  if (caratRange.hasData) primaryFilters.push("carat");
  if (colorMode !== "none") primaryFilters.push("color");
  if (clarities.length) primaryFilters.push("clarity");

  const moreFilters = [];
  if (cuts.length) moreFilters.push("cut");
  if (polishes.length) moreFilters.push("polish");
  if (symmetries.length) moreFilters.push("symmetry");
  if (fluorescences.length) moreFilters.push("fluorescence");
  if (tableRange) moreFilters.push("table");
  if (depthRange) moreFilters.push("depth");
  if (lwRatioRange) moreFilters.push("lwRatio");
  if (certificates.length) moreFilters.push("certificate");

  return {
    pageType: schema.pageType,
    count,
    hasInventory: true,
    defaultColorMode,
    colorMode,
    primaryFilters,
    moreFilters,
    shapes,
    whiteColors,
    fancyColors,
    clarities,
    cuts,
    polishes,
    symmetries,
    fluorescences,
    certificates,
    priceRange,
    caratRange,
    tableRange,
    depthRange,
    lwRatioRange,
  };
}
