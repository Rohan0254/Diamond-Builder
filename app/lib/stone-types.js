// Isomorphic DB-driven configuration & intelligent CSV key-pair engine
// Zero hardcoding: all rules, aliases, filters, titles, and value normalizers are
// represented declaratively inside StoneTypeConfig records stored in MongoDB.

export const SHARED_FIELD_ALIASES = {
  stockId: [
    "stockId",
    "stock_id",
    "stockNo",
    "stock_no",
    "stockNumber",
    "stock_number",
    "stock",
    "sku",
    "vendorStockNumber",
    "itemNumber",
    "itemId",
    "lot",
    "lotNo",
    "ref",
    "reference",
  ],
  stoneKey: ["stoneKey", "stone_key", "stoneType", "stone_type", "category"],
  reportNo: [
    "reportNo",
    "report_no",
    "ReportNo",
    "reportNumber",
    "report_number",
    "certNo",
    "cert_no",
    "certNumber",
    "certificateNo",
    "certificateNumber",
    "certId",
    "report",
    "labReport",
  ],
  shape: ["shape", "stoneShape", "cutShape", "form"],
  carats: ["carats", "carat", "caratWeight", "carat_weight", "wt", "weight", "cts", "ct"],
  color: [
    "color",
    "colore",
    "col",
    "colorGrade",
    "color_grade",
    "fancyColor",
    "fancy_color",
    "hue",
    "primaryColor",
    "stoneColor",
  ],
  intensity: [
    "intensity",
    "colorIntensity",
    "color_intensity",
    "fancyIntensity",
    "fancy_intensity",
    "fancyColorIntensity",
    "saturation",
  ],
  colorShade: [
    "colorShade",
    "color_shade",
    "shade",
    "overtone",
    "secondaryColor",
    "fancyOvertone",
  ],
  gemType: [
    "gemType",
    "gem_type",
    "gemstoneType",
    "gemstone_type",
    "variety",
    "gem",
    "species",
    "stoneVariety",
    "mineral",
  ],
  treatment: [
    "treatment",
    "enhancement",
    "enhancements",
    "heated",
    "treatmentStatus",
  ],
  clarity: ["clarity", "clar", "clarityGrade", "clarity_grade", "purity"],
  cut: ["cut", "cutGrade", "cut_grade", "make", "proportions"],
  polish: ["polish", "pol", "polishGrade", "polish_grade"],
  symmetry: ["symmetry", "symm", "sym", "symmetryGrade", "symmetry_grade"],
  fluorescence: [
    "fluorescence",
    "flo",
    "fluor",
    "fluo",
    "fluorescense",
    "fluorescenceIntensity",
  ],
  length: ["length", "len", "lengthMm", "length_mm"],
  width: ["width", "wid", "widthMm", "width_mm"],
  height: ["height", "dep", "heightMm", "height_mm", "depthMm"],
  measurement: ["measurement", "measurements", "meas", "dimensions", "dim"],
  lwRatio: ["lwRatio", "lw_ratio", "ratio", "lw", "lengthWidthRatio"],
  depth: ["depth", "depthPct", "depth_pct", "depthPercent", "td", "totalDepth"],
  table: ["table", "tablePct", "table_pct", "tablePercent", "tbl"],
  culet: ["culet", "culetSize", "culetCondition"],
  certificate: ["certificate", "cert", "lab", "gradingLab", "reportLab", "laboratory"],
  girdle: ["girdle", "girdleSize", "girdleCondition"],
  eyeClean: ["eyeClean", "eye_clean", "ec", "clean"],
  price: [
    "price",
    "totalPrice",
    "total_price",
    "salePrice",
    "amount",
    "usd",
    "total",
    "netPrice",
    "ourPrice",
  ],
  pricePerCarat: ["pricePerCarat", "price_per_carat", "ppc", "pricePerCt", "caratPrice", "perCarat"],
  compareAtPrice: [
    "compareAtPrice",
    "compare_at_price",
    "msrp",
    "listPrice",
    "rapList",
    "originalPrice",
    "comparePrice",
  ],
  video: ["video", "videoUrl", "video_url", "videoLink", "video360", "360"],
  image: ["image", "imageUrl", "image_url", "imageLink", "photo", "photoUrl", "img", "thumbnail"],
  pdf: ["pdf", "pdfUrl", "pdf_url", "certUrl", "certLink", "reportUrl", "certPdf", "reportPdf"],
  mineOfOrigin: ["mineOfOrigin", "mine_of_origin", "origin", "mine", "countryOfOrigin"],
  maxDeliveryDays: [
    "maxDeliveryDays",
    "max_delivery_days",
    "deliveryDays",
    "leadTime",
    "shippingDays",
  ],
};

export const SHARED_VALUE_MAPS = {
  shapes: {
    R: "Round",
    RD: "Round",
    BR: "Round",
    RBC: "Round",
    ROUND: "Round",
    "ROUND BRILLIANT": "Round",
    PR: "Princess",
    PRIN: "Princess",
    PRINCESS: "Princess",
    "PRINCESS CUT": "Princess",
    EM: "Emerald",
    EMR: "Emerald",
    EMERALD: "Emerald",
    AS: "Asscher",
    ASS: "Asscher",
    ASSCHER: "Asscher",
    CU: "Cushion",
    CUSH: "Cushion",
    CUSHION: "Cushion",
    "CUSHION BRILLIANT": "Cushion",
    "CUSHION MODIFIED": "Cushion",
    OV: "Oval",
    OVL: "Oval",
    OVAL: "Oval",
    RA: "Radiant",
    RAD: "Radiant",
    RADIANT: "Radiant",
    PS: "Pear",
    PE: "Pear",
    PEAR: "Pear",
    MQ: "Marquise",
    MAR: "Marquise",
    MARQ: "Marquise",
    MARQUISE: "Marquise",
    HS: "Heart",
    HT: "Heart",
    HR: "Heart",
    HEART: "Heart",
    TR: "Trillion",
    TRI: "Trillion",
    TRILLION: "Trillion",
    BAG: "Baguette",
    BAGUETTE: "Baguette",
  },
  clarities: {
    FL: "FL",
    IF: "IF",
    VVS1: "VVS1",
    VVS2: "VVS2",
    VS1: "VS1",
    VS2: "VS2",
    SI1: "SI1",
    SI2: "SI2",
    SI3: "SI3",
    I1: "I1",
    I2: "I2",
    I3: "I3",
    VVS: "VVS1",
    VS: "VS1",
    SI: "SI1",
    EC: "VVS1",
    "EYE CLEAN": "VVS1",
    "SLIGHTLY INCLUDED": "SI1",
    INCLUDED: "I1",
  },
  qualities: {
    I: "Ideal",
    ID: "Ideal",
    IDEAL: "Ideal",
    "SUPER IDEAL": "Ideal",
    SUPERIDEAL: "Ideal",
    EX: "Excellent",
    EXC: "Excellent",
    EXCELLENT: "Excellent",
    VG: "Very Good",
    "VERY GOOD": "Very Good",
    G: "Good",
    GD: "Good",
    GOOD: "Good",
    F: "Fair",
    FR: "Fair",
    FAIR: "Fair",
    P: "Poor",
    PR: "Poor",
    POOR: "Poor",
  },
  fluorescences: {
    N: "None",
    NO: "None",
    NON: "None",
    NONE: "None",
    NIL: "None",
    F: "Faint",
    FAINT: "Faint",
    FNT: "Faint",
    SL: "Faint",
    SLIGHT: "Faint",
    M: "Medium",
    MED: "Medium",
    MEDIUM: "Medium",
    S: "Strong",
    STG: "Strong",
    STRONG: "Strong",
    VS: "Very Strong",
    VSTG: "Very Strong",
    "VERY STRONG": "Very Strong",
  },
  culets: {
    N: "None",
    NON: "None",
    NONE: "None",
    P: "Pointed",
    PT: "Pointed",
    POINTED: "Pointed",
    VS: "Very Small",
    VSM: "Very Small",
    "VERY SMALL": "Very Small",
    S: "Small",
    SM: "Small",
    SMALL: "Small",
    M: "Medium",
    MED: "Medium",
    MEDIUM: "Medium",
    L: "Large",
    LG: "Large",
    LARGE: "Large",
    SL: "Slightly Large",
    "SLIGHTLY LARGE": "Slightly Large",
    VL: "Very Large",
    "VERY LARGE": "Very Large",
    A: "Abraded",
    ABRADED: "Abraded",
  },
  certificates: {
    GIA: "GIA",
    IGI: "IGI",
    HRD: "HRD",
    GCAL: "GCAL",
    AGS: "AGS",
    EGL: "EGL",
    "EGL USA": "EGL",
    SSEF: "SSEF",
    GUBELIN: "Gubelin",
    GRS: "GRS",
    AIG: "AIG",
    AGL: "AGL",
    NONE: "None",
    NO: "None",
    UNCERTIFIED: "None",
  },
  intensities: {
    F: "Faint",
    FAINT: "Faint",
    VL: "Very Light",
    "VERY LIGHT": "Very Light",
    L: "Light",
    LIGHT: "Light",
    FL: "Fancy Light",
    "FANCY LIGHT": "Fancy Light",
    FC: "Fancy",
    FANCY: "Fancy",
    FI: "Fancy Intense",
    "FANCY INTENSE": "Fancy Intense",
    INTENSE: "Fancy Intense",
    FV: "Fancy Vivid",
    "FANCY VIVID": "Fancy Vivid",
    VIVID: "Fancy Vivid",
    FD: "Fancy Deep",
    "FANCY DEEP": "Fancy Deep",
    DEEP: "Fancy Deep",
    FDK: "Fancy Dark",
    "FANCY DARK": "Fancy Dark",
    DARK: "Fancy Dark",
  },
  whiteColors: [
    "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
    "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
  ],
  fancyBaseHues: [
    "Yellow",
    "Pink",
    "Blue",
    "Green",
    "Orange",
    "Purple",
    "Red",
    "Brown",
    "Gray",
    "Black",
    "White",
    "Champagne",
    "Cognac",
    "Chameleon",
    "Olive",
    "Violet",
    "Padparadscha",
    "Peach",
    "Teal",
    "Multicolor",
  ],
  fancyColorAliases: {
    GREY: "Gray",
    "LIGHT GRAY": "Gray",
    "FANCY GRAY": "Gray",
    ROSE: "Pink",
    BLUSH: "Pink",
    MAGENTA: "Pink",
    CANARY: "Yellow",
    GOLD: "Yellow",
    GOLDEN: "Yellow",
    CHOCOLATE: "Brown",
    COGNAC: "Cognac",
    CHAMPAGNE: "Champagne",
    CEYLON: "Blue",
    "ROYAL BLUE": "Blue",
    "CORNFLOWER BLUE": "Blue",
    "SWISS BLUE": "Blue",
    "LONDON BLUE": "Blue",
    "SKY BLUE": "Blue",
    "PIGEON BLOOD": "Red",
    CRIMSON: "Red",
    MINT: "Green",
    FOREST: "Green",
    ORANGEY: "Orange",
    PURPLISH: "Purple",
    VIOLET: "Violet",
    PADPARADSCHA: "Padparadscha",
  },
  gemTypes: {
    SAPPHIRE: "Sapphire",
    "BLUE SAPPHIRE": "Sapphire",
    "PINK SAPPHIRE": "Sapphire",
    "YELLOW SAPPHIRE": "Sapphire",
    "WHITE SAPPHIRE": "Sapphire",
    "TEAL SAPPHIRE": "Sapphire",
    "PADPARADSCHA SAPPHIRE": "Sapphire",
    RUBY: "Ruby",
    EMERALD: "Emerald",
    MORGANITE: "Morganite",
    AQUAMARINE: "Aquamarine",
    TANZANITE: "Tanzanite",
    TOURMALINE: "Tourmaline",
    AMETHYST: "Amethyst",
    TOPAZ: "Topaz",
    GARNET: "Garnet",
    ALEXANDRITE: "Alexandrite",
    SPINEL: "Spinel",
    MOISSANITE: "Moissanite",
    OPAL: "Opal",
    PERIDOT: "Peridot",
    CITRINE: "Citrine",
    ZIRCON: "Zircon",
  },
  treatments: {
    NONE: "None",
    NO: "None",
    UNHEATED: "Unheated",
    "NO HEAT": "Unheated",
    NTE: "Unheated",
    H: "Heated",
    HEAT: "Heated",
    HEATED: "Heated",
    OIL: "Minor Oil",
    "MINOR OIL": "Minor Oil",
    MINOR: "Minor Oil",
    MODERATE: "Moderate Oil",
    ENHANCED: "Enhanced",
    IRRADIATED: "Irradiated",
    HPHT: "HPHT",
    CVD: "CVD",
  },
};

const INTENSITY_PHRASES_SORTED = [
  "Fancy Intense",
  "Fancy Vivid",
  "Fancy Deep",
  "Fancy Dark",
  "Fancy Light",
  "Very Light",
  "Fancy",
  "Intense",
  "Vivid",
  "Deep",
  "Dark",
  "Light",
  "Faint",
  "Medium",
  "Pastel",
];

const DEFAULT_PRIMARY_FILTERS = {
  shapes: { key: "shapes", label: "Shape", type: "shape_pills" },
  price: { key: "price", label: "Price", type: "range", min: 0, max: 50000, step: 50, unboundedMax: true },
  carat: { key: "carat", label: "Carat", type: "range", min: 0.25, max: 15, step: 0.05 },
  cut: { key: "cut", label: "Cut", type: "discrete_range", options: ["Ideal", "Excellent", "Very Good", "Good"] },
  color: { key: "color", label: "Color", type: "color_chips", mode: "white" },
  clarity: { key: "clarity", label: "Clarity", type: "discrete_range", options: ["FL", "IF", "VVS1", "VVS2", "VS1", "VS2", "SI1", "SI2", "I1"] },
  gemType: { key: "gemType", label: "Gem Type", type: "chip_list", options: ["Sapphire", "Emerald", "Ruby", "Morganite", "Aquamarine", "Tanzanite", "Moissanite"] },
  intensity: { key: "intensity", label: "Intensity", type: "chip_list", options: ["Faint", "Light", "Fancy Light", "Fancy", "Fancy Intense", "Fancy Vivid", "Fancy Deep"] },
};

const DEFAULT_MORE_FILTERS = {
  certificate: { key: "certificate", label: "Report / Lab", type: "chip_list", options: ["GIA", "IGI", "HRD", "GCAL", "Other"] },
  polish: { key: "polish", label: "Polish", type: "chip_list", options: ["Ideal", "Excellent", "Very Good", "Good", "Fair"] },
  symmetry: { key: "symmetry", label: "Symmetry", type: "chip_list", options: ["Ideal", "Excellent", "Very Good", "Good", "Fair"] },
  fluorescence: { key: "fluorescence", label: "Fluorescence", type: "chip_list", options: ["None", "Faint", "Medium", "Strong", "Very Strong"] },
  treatment: { key: "treatment", label: "Treatment", type: "chip_list", options: ["Unheated", "Heated", "Minor Oil", "HPHT", "CVD", "None"] },
  table: { key: "table", label: "Table %", type: "range", min: 45, max: 80, step: 0.5, unit: "%" },
  depth: { key: "depth", label: "Depth %", type: "range", min: 45, max: 80, step: 0.5, unit: "%" },
  lwRatio: { key: "lwRatio", label: "L/W Ratio", type: "range", min: 0.8, max: 2.5, step: 0.05 },
  quickShip: { key: "quickShip", label: "Quick Ship", type: "toggle", maxDays: 4 },
};

export const DEFAULT_STONE_TYPES = [
  {
    stoneKey: "natural",
    storefrontKey: "natural",
    shortCode: "N",
    displayName: "Natural Diamonds",
    shortLabel: "Natural",
    subtitle: "Earth-grown diamonds graded for cut, clarity, and brilliance.",
    position: 0,
    active: true,
    vendorCategories: ["Natural"],
    shopifyPageHandle: "natural-diamonds",
    settingsKey: "natural",
    detailMode: "diamond",
    colorMode: "white",
    titleTemplate: "{carats}ct {shape} Natural Diamond",
    badgeClass: "is-natural",
    primaryFilters: [
      DEFAULT_PRIMARY_FILTERS.shapes,
      DEFAULT_PRIMARY_FILTERS.price,
      DEFAULT_PRIMARY_FILTERS.carat,
      DEFAULT_PRIMARY_FILTERS.cut,
      { ...DEFAULT_PRIMARY_FILTERS.color, mode: "white" },
      DEFAULT_PRIMARY_FILTERS.clarity,
    ],
    moreFilters: [
      DEFAULT_MORE_FILTERS.certificate,
      DEFAULT_MORE_FILTERS.polish,
      DEFAULT_MORE_FILTERS.symmetry,
      DEFAULT_MORE_FILTERS.fluorescence,
      DEFAULT_MORE_FILTERS.table,
      DEFAULT_MORE_FILTERS.depth,
      DEFAULT_MORE_FILTERS.lwRatio,
      DEFAULT_MORE_FILTERS.quickShip,
    ],
    clearOnImport: ["gemType", "intensity", "colorShade", "treatment"],
    requiredOnImport: ["stockId", "shape", "carats", "color", "clarity", "price"],
    fieldAliases: SHARED_FIELD_ALIASES,
    valueMaps: { ...SHARED_VALUE_MAPS, defaultGemType: null },
  },
  {
    stoneKey: "lab",
    storefrontKey: "lab",
    shortCode: "LG",
    displayName: "Lab Grown Diamonds",
    shortLabel: "Lab Grown",
    subtitle: "Chemically identical certified lab-grown diamonds with transparent grading.",
    position: 1,
    active: true,
    vendorCategories: ["Lab Grown", "Lab Grown Natural"],
    shopifyPageHandle: "lab-diamonds",
    settingsKey: "lab",
    detailMode: "diamond",
    colorMode: "both",
    titleTemplate: "{carats}ct {shape} Lab Grown Diamond",
    badgeClass: "is-lab-grown",
    primaryFilters: [
      DEFAULT_PRIMARY_FILTERS.shapes,
      DEFAULT_PRIMARY_FILTERS.price,
      DEFAULT_PRIMARY_FILTERS.carat,
      DEFAULT_PRIMARY_FILTERS.cut,
      { ...DEFAULT_PRIMARY_FILTERS.color, mode: "both" },
      DEFAULT_PRIMARY_FILTERS.clarity,
    ],
    moreFilters: [
      DEFAULT_MORE_FILTERS.certificate,
      DEFAULT_MORE_FILTERS.polish,
      DEFAULT_MORE_FILTERS.symmetry,
      DEFAULT_MORE_FILTERS.fluorescence,
      DEFAULT_MORE_FILTERS.table,
      DEFAULT_MORE_FILTERS.depth,
      DEFAULT_MORE_FILTERS.lwRatio,
      DEFAULT_MORE_FILTERS.quickShip,
    ],
    clearOnImport: ["gemType"],
    requiredOnImport: ["stockId", "shape", "carats", "color", "clarity", "price"],
    fieldAliases: SHARED_FIELD_ALIASES,
    valueMaps: { ...SHARED_VALUE_MAPS, defaultGemType: null },
  },
  {
    stoneKey: "colored",
    storefrontKey: "colored",
    shortCode: "CD",
    displayName: "Colored Diamonds",
    shortLabel: "Colored",
    subtitle: "Fancy yellow, pink, blue, green, and rare colored diamonds.",
    position: 2,
    active: true,
    vendorCategories: ["Colored Diamonds", "Lab Grown Colored"],
    shopifyPageHandle: "colored-diamonds",
    settingsKey: "colored",
    detailMode: "colored_diamond",
    colorMode: "both",
    titleTemplate: "{carats}ct {intensity} {color} {shape} Diamond",
    badgeClass: "is-colored-diamonds",
    primaryFilters: [
      DEFAULT_PRIMARY_FILTERS.shapes,
      DEFAULT_PRIMARY_FILTERS.price,
      DEFAULT_PRIMARY_FILTERS.carat,
      { ...DEFAULT_PRIMARY_FILTERS.color, mode: "both" },
      DEFAULT_PRIMARY_FILTERS.intensity,
      DEFAULT_PRIMARY_FILTERS.clarity,
      DEFAULT_PRIMARY_FILTERS.cut,
    ],
    moreFilters: [
      DEFAULT_MORE_FILTERS.certificate,
      DEFAULT_MORE_FILTERS.polish,
      DEFAULT_MORE_FILTERS.symmetry,
      DEFAULT_MORE_FILTERS.fluorescence,
      DEFAULT_MORE_FILTERS.table,
      DEFAULT_MORE_FILTERS.depth,
      DEFAULT_MORE_FILTERS.lwRatio,
      DEFAULT_MORE_FILTERS.quickShip,
    ],
    clearOnImport: ["gemType"],
    requiredOnImport: ["stockId", "shape", "carats", "color", "price"],
    fieldAliases: SHARED_FIELD_ALIASES,
    valueMaps: { ...SHARED_VALUE_MAPS, defaultGemType: null },
  },
  {
    stoneKey: "natural_colored",
    storefrontKey: "naturalColored",
    shortCode: "NCD",
    displayName: "Natural Colored Diamonds",
    shortLabel: "Natural Colored",
    subtitle: "Untreated natural fancy pink, yellow, blue, and brown diamonds.",
    position: 3,
    active: true,
    vendorCategories: ["Natural Colored Diamonds"],
    shopifyPageHandle: "natural-colored-diamonds",
    settingsKey: "naturalColored",
    detailMode: "colored_diamond",
    colorMode: "both",
    titleTemplate: "{carats}ct {intensity} {color} {shape} Natural Diamond",
    badgeClass: "is-natural-colored",
    primaryFilters: [
      DEFAULT_PRIMARY_FILTERS.shapes,
      DEFAULT_PRIMARY_FILTERS.price,
      DEFAULT_PRIMARY_FILTERS.carat,
      { ...DEFAULT_PRIMARY_FILTERS.color, mode: "both" },
      DEFAULT_PRIMARY_FILTERS.intensity,
      DEFAULT_PRIMARY_FILTERS.clarity,
      DEFAULT_PRIMARY_FILTERS.cut,
    ],
    moreFilters: [
      DEFAULT_MORE_FILTERS.certificate,
      DEFAULT_MORE_FILTERS.polish,
      DEFAULT_MORE_FILTERS.symmetry,
      DEFAULT_MORE_FILTERS.fluorescence,
      DEFAULT_MORE_FILTERS.table,
      DEFAULT_MORE_FILTERS.depth,
      DEFAULT_MORE_FILTERS.lwRatio,
      DEFAULT_MORE_FILTERS.quickShip,
    ],
    clearOnImport: ["gemType"],
    requiredOnImport: ["stockId", "shape", "carats", "color", "price"],
    fieldAliases: SHARED_FIELD_ALIASES,
    valueMaps: { ...SHARED_VALUE_MAPS, defaultGemType: null },
  },
  {
    stoneKey: "gemstones",
    storefrontKey: "gemstones",
    shortCode: "GEM",
    displayName: "Gemstones",
    shortLabel: "Gemstones",
    subtitle: "Sapphire, emerald, ruby, morganite, and fine natural gemstones.",
    position: 4,
    active: true,
    vendorCategories: ["Gemstones"],
    shopifyPageHandle: "gemstones",
    settingsKey: "gemstones",
    detailMode: "gemstone",
    colorMode: "fancy",
    titleTemplate: "{carats}ct {shape} {color} {gemType}",
    badgeClass: "is-gemstones",
    primaryFilters: [
      DEFAULT_PRIMARY_FILTERS.shapes,
      DEFAULT_PRIMARY_FILTERS.gemType,
      { ...DEFAULT_PRIMARY_FILTERS.color, label: "Hue", mode: "fancy" },
      DEFAULT_PRIMARY_FILTERS.price,
      DEFAULT_PRIMARY_FILTERS.carat,
      DEFAULT_PRIMARY_FILTERS.clarity,
    ],
    moreFilters: [
      DEFAULT_MORE_FILTERS.certificate,
      DEFAULT_MORE_FILTERS.treatment,
      DEFAULT_MORE_FILTERS.lwRatio,
      DEFAULT_MORE_FILTERS.quickShip,
    ],
    clearOnImport: ["intensity"],
    requiredOnImport: ["stockId", "shape", "carats", "color", "gemType", "price"],
    fieldAliases: SHARED_FIELD_ALIASES,
    valueMaps: { ...SHARED_VALUE_MAPS, defaultGemType: "Gemstone" },
  },
];

/**
 * Convert a StoneTypeConfig template into a Prisma upsert payload.
 */
export function stoneTypeToRecord(config, index = 0) {
  return {
    stoneKey: config.stoneKey,
    storefrontKey: config.storefrontKey,
    shortCode: config.shortCode,
    displayName: config.displayName,
    shortLabel: config.shortLabel,
    subtitle: config.subtitle ?? null,
    position: Number.isFinite(Number(config.position)) ? Number(config.position) : index,
    active: config.active !== false,
    vendorCategories: Array.isArray(config.vendorCategories) ? config.vendorCategories : [],
    shopifyPageHandle: config.shopifyPageHandle,
    settingsKey: config.settingsKey,
    detailMode: config.detailMode || "diamond",
    colorMode: config.colorMode || "white",
    titleTemplate: config.titleTemplate || "{carats}ct {shape} Diamond",
    badgeClass: config.badgeClass || "is-natural",
    primaryFilters: config.primaryFilters || [],
    moreFilters: config.moreFilters || [],
    clearOnImport: Array.isArray(config.clearOnImport) ? config.clearOnImport : [],
    requiredOnImport: Array.isArray(config.requiredOnImport) ? config.requiredOnImport : [],
    fieldAliases: config.fieldAliases || SHARED_FIELD_ALIASES,
    valueMaps: config.valueMaps || SHARED_VALUE_MAPS,
  };
}

export function normalizeHeaderToken(header) {
  return String(header || "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function toTitleCaseWords(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function cleanString(value) {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  if (!trimmed || trimmed === "-" || trimmed === "—" || trimmed.toLowerCase() === "null") {
    return null;
  }
  return trimmed;
}

function toOptionalFloat(value) {
  if (value === undefined || value === null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const cleaned = String(value).replace(/[$,%\s,]/g, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function cleanHttpUrl(value) {
  const raw = cleanString(value);
  if (!raw) return null;
  if (/^https?:\/\/\S+$/i.test(raw)) return raw;
  return null;
}

function lookupMapValue(map, rawValue, fallbackTitleCase = true) {
  const cleaned = cleanString(rawValue);
  if (!cleaned) return null;
  if (map && typeof map === "object") {
    const upper = cleaned.toUpperCase();
    if (map[upper]) return map[upper];
    if (map[cleaned]) return map[cleaned];
  }
  return fallbackTitleCase ? toTitleCaseWords(cleaned) : cleaned;
}

/**
 * Resolve any string (stoneKey, storefrontKey, vendor category, or shortCode) to a StoneTypeConfig.
 */
export function resolveStoneType(input, stoneTypes = DEFAULT_STONE_TYPES) {
  const list = Array.isArray(stoneTypes) && stoneTypes.length > 0 ? stoneTypes : DEFAULT_STONE_TYPES;
  const raw = String(input || "").trim();
  if (!raw) return list[0];
  const lower = raw.toLowerCase();
  const compact = lower.replace(/[^a-z0-9]/g, "");

  return (
    list.find(
      (st) =>
        st.stoneKey?.toLowerCase() === lower ||
        st.storefrontKey?.toLowerCase() === lower ||
        st.settingsKey?.toLowerCase() === lower ||
        st.shortCode?.toLowerCase() === lower ||
        st.displayName?.toLowerCase() === lower ||
        (Array.isArray(st.vendorCategories) &&
          st.vendorCategories.some((vc) => String(vc).toLowerCase() === lower)),
    ) ||
    list.find(
      (st) =>
        normalizeHeaderToken(st.stoneKey) === compact ||
        normalizeHeaderToken(st.storefrontKey) === compact ||
        normalizeHeaderToken(st.displayName) === compact,
    ) ||
    list[0]
  );
}

/**
 * Map a vendor object/category string directly to its canonical stoneKey.
 */
export function resolveStoneKeyFromVendor(vendorOrCategory, stoneTypes = DEFAULT_STONE_TYPES) {
  if (vendorOrCategory && typeof vendorOrCategory === "object" && vendorOrCategory.stoneKey) {
    return resolveStoneType(vendorOrCategory.stoneKey, stoneTypes).stoneKey;
  }
  const cat =
    vendorOrCategory && typeof vendorOrCategory === "object"
      ? vendorOrCategory.category
      : vendorOrCategory;
  return resolveStoneType(cat, stoneTypes).stoneKey;
}

/**
 * Split combined fancy colors such as "Fancy Intense Purplish Pink" into
 * { intensity, color, colorShade } using configurable dictionaries.
 */
export function splitFancyColorAndIntensity(rawColor, rawIntensity, rawShade, valueMaps = SHARED_VALUE_MAPS) {
  const vMaps = valueMaps || SHARED_VALUE_MAPS;
  let intensity = cleanString(rawIntensity)
    ? lookupMapValue(vMaps.intensities, rawIntensity, true)
    : null;
  let shade = cleanString(rawShade);
  let colorText = cleanString(rawColor);

  if (!colorText) {
    return { color: null, intensity, colorShade: shade };
  }

  // White diamond single-letter grades (D-Z or D-Z+ / D/E -> D)
  const whiteSet = new Set(vMaps.whiteColors || SHARED_VALUE_MAPS.whiteColors);
  const compactWhite = colorText.toUpperCase().replace(/\+$/, "").trim();
  if (whiteSet.has(compactWhite)) {
    return { color: compactWhite, intensity, colorShade: shade };
  }

  // Strip leading intensity modifiers ("Fancy Intense Yellow" -> intensity + "Yellow")
  for (const phrase of INTENSITY_PHRASES_SORTED) {
    const regex = new RegExp(`^${phrase.replace(/\s+/g, "\\s+")}\\b[\\s,-]*`, "i");
    if (regex.test(colorText)) {
      if (!intensity) {
        intensity = lookupMapValue(vMaps.intensities, phrase, true);
      }
      const rest = colorText.replace(regex, "").trim();
      if (rest) {
        colorText = rest;
      }
      break;
    }
  }

  const upperRest = colorText.toUpperCase();
  const aliasMap = vMaps.fancyColorAliases || SHARED_VALUE_MAPS.fancyColorAliases;
  if (aliasMap?.[upperRest]) {
    if (!shade && toTitleCaseWords(colorText) !== aliasMap[upperRest]) {
      shade = toTitleCaseWords(colorText);
    }
    return { color: aliasMap[upperRest], intensity, colorShade: shade };
  }

  // If modifier + hue like "Purplish Pink" or "Yellowish Green", preserve full shade and pick base hue
  const baseHues = vMaps.fancyBaseHues || SHARED_VALUE_MAPS.fancyBaseHues;
  const matchedBase = baseHues.find((hue) => {
    const re = new RegExp(`(?:^|\\s|-)${hue}$`, "i");
    return re.test(colorText);
  });

  if (matchedBase) {
    const formatted = toTitleCaseWords(colorText);
    if (!shade && formatted !== matchedBase) {
      shade = formatted;
    }
    return { color: matchedBase, intensity, colorShade: shade };
  }

  return { color: toTitleCaseWords(colorText), intensity, colorShade: shade };
}

/**
 * Parse dimension string ("8.21 * 8.24 * 5" or "8.21x8.24x5.00") when individual L/W/H missing.
 */
export function parseMeasurements(length, width, height, measurement) {
  let l = toOptionalFloat(length);
  let w = toOptionalFloat(width);
  let h = toOptionalFloat(height);
  const measRaw = cleanString(measurement);

  if ((l == null || w == null || h == null) && measRaw) {
    const nums = measRaw
      .split(/[*xX×\-\s]+/)
      .map((part) => Number(part.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length >= 2) {
      if (l == null) l = nums[0];
      if (w == null) w = nums[1];
      if (h == null && nums[2] != null) h = nums[2];
    }
  }

  const normalizedMeasurement =
    measRaw ||
    (l != null && w != null && h != null ? `${l} * ${w} * ${h}` : l != null && w != null ? `${l} * ${w}` : null);

  return { length: l, width: w, height: h, measurement: normalizedMeasurement };
}

/**
 * Auto-detect CSV header -> canonical key mapping using Vendor.columnMap first,
 * then StoneTypeConfig.fieldAliases. Returns { mappedHeaders, unmappedHeaders, headerToCanonical }.
 */
export function detectCsvColumnMapping(headers = [], stoneConfig = DEFAULT_STONE_TYPES[0], vendorColumnMap = null) {
  const aliases = stoneConfig?.fieldAliases || SHARED_FIELD_ALIASES;
  const aliasIndex = new Map();

  for (const [canonicalKey, candidates] of Object.entries(aliases)) {
    aliasIndex.set(normalizeHeaderToken(canonicalKey), canonicalKey);
    if (Array.isArray(candidates)) {
      for (const candidate of candidates) {
        const tok = normalizeHeaderToken(candidate);
        if (tok && !aliasIndex.has(tok)) aliasIndex.set(tok, canonicalKey);
      }
    }
  }

  // Vendor-level explicit overrides win: supports either { "CSV Header": "canonicalKey" }
  // OR { canonicalKey: "CSV Header" } so both admin conventions work cleanly.
  const vendorOverrideByHeader = new Map();
  if (vendorColumnMap && typeof vendorColumnMap === "object" && !Array.isArray(vendorColumnMap)) {
    for (const [k, v] of Object.entries(vendorColumnMap)) {
      if (!k || !v) continue;
      if (aliases[k]) {
        // { color: "StoneHue" }
        vendorOverrideByHeader.set(normalizeHeaderToken(v), k);
      } else if (aliases[v] || SHARED_FIELD_ALIASES[v]) {
        // { "StoneHue": "color" }
        vendorOverrideByHeader.set(normalizeHeaderToken(k), String(v));
      }
    }
  }

  const mappedHeaders = {};
  const headerToCanonical = {};
  const unmappedHeaders = [];

  for (const rawHeader of headers) {
    const cleanHeader = String(rawHeader || "").replace(/^\uFEFF/, "").trim();
    if (!cleanHeader) continue;
    const tok = normalizeHeaderToken(cleanHeader);
    const canonical = vendorOverrideByHeader.get(tok) || aliasIndex.get(tok) || null;
    if (canonical) {
      mappedHeaders[cleanHeader] = canonical;
      headerToCanonical[cleanHeader] = canonical;
    } else {
      unmappedHeaders.push(cleanHeader);
    }
  }

  return { mappedHeaders, unmappedHeaders, headerToCanonical };
}

/**
 * Convert a raw CSV row into canonical Diamond fields driven cleanly by StoneTypeConfig.
 */
export function normalizeStoneRowWithConfig(
  rawRow,
  {
    stoneConfig = DEFAULT_STONE_TYPES[0],
    stoneTypes = DEFAULT_STONE_TYPES,
    headerToCanonical = null,
    vendorId = null,
    sample = false,
  } = {},
) {
  const warnings = [];
  const canonicalRaw = {};

  if (rawRow && typeof rawRow === "object") {
    const map =
      headerToCanonical ||
      detectCsvColumnMapping(Object.keys(rawRow), stoneConfig).headerToCanonical;
    for (const [rawKey, rawVal] of Object.entries(rawRow)) {
      const targetKey = map[rawKey] || map[String(rawKey).replace(/^\uFEFF/, "").trim()] || null;
      if (targetKey && (canonicalRaw[targetKey] === undefined || canonicalRaw[targetKey] === "")) {
        canonicalRaw[targetKey] = rawVal;
      }
    }
  }

  // Allow row-level stoneKey column to select stoneType if present, else use vendor's stoneConfig
  const activeConfig = canonicalRaw.stoneKey
    ? resolveStoneType(canonicalRaw.stoneKey, stoneTypes)
    : stoneConfig || DEFAULT_STONE_TYPES[0];
  const vMaps = activeConfig?.valueMaps || SHARED_VALUE_MAPS;

  const stockId = cleanString(canonicalRaw.stockId);
  const carats = toOptionalFloat(canonicalRaw.carats);
  const rawPrice = toOptionalFloat(canonicalRaw.price);
  const rawPricePerCarat = toOptionalFloat(canonicalRaw.pricePerCarat);
  const compareAtPrice = toOptionalFloat(canonicalRaw.compareAtPrice);

  let price = rawPrice;
  let pricePerCarat = rawPricePerCarat;
  if ((price == null || price <= 0) && pricePerCarat != null && pricePerCarat > 0 && carats != null && carats > 0) {
    price = Math.round(pricePerCarat * carats * 100) / 100;
  } else if (price != null && price > 0 && (pricePerCarat == null || pricePerCarat <= 0) && carats != null && carats > 0) {
    pricePerCarat = Math.round((price / carats) * 100) / 100;
  }

  const shape = lookupMapValue(vMaps.shapes, canonicalRaw.shape, true);
  const clarity = lookupMapValue(vMaps.clarities, canonicalRaw.clarity, false);
  const cut = lookupMapValue(vMaps.qualities, canonicalRaw.cut, true);
  const polish = lookupMapValue(vMaps.qualities, canonicalRaw.polish, true);
  const symmetry = lookupMapValue(vMaps.qualities, canonicalRaw.symmetry, true);
  const fluorescence = lookupMapValue(vMaps.fluorescences, canonicalRaw.fluorescence, true);
  const culet = lookupMapValue(vMaps.culets, canonicalRaw.culet, true);
  const certificate = lookupMapValue(vMaps.certificates, canonicalRaw.certificate, false);
  const treatment = cleanString(canonicalRaw.treatment)
    ? lookupMapValue(vMaps.treatments, canonicalRaw.treatment, true)
    : null;

  let { color, intensity, colorShade } = splitFancyColorAndIntensity(
    canonicalRaw.color,
    canonicalRaw.intensity,
    canonicalRaw.colorShade,
    vMaps,
  );

  // Resolve gemType cleanly for gemstones
  let gemType = cleanString(canonicalRaw.gemType)
    ? lookupMapValue(vMaps.gemTypes, canonicalRaw.gemType, true)
    : null;

  if (activeConfig.detailMode === "gemstone") {
    if (!gemType && canonicalRaw.gemType == null && vMaps.gemTypes) {
      // Check if color contained e.g. "Blue Sapphire"
      const combinedColor = cleanString(canonicalRaw.color);
      if (combinedColor && vMaps.gemTypes[combinedColor.toUpperCase()]) {
        gemType = vMaps.gemTypes[combinedColor.toUpperCase()];
      }
    }
    if (!gemType) {
      gemType = vMaps.defaultGemType || "Gemstone";
    }
  }

  const dims = parseMeasurements(
    canonicalRaw.length,
    canonicalRaw.width,
    canonicalRaw.height,
    canonicalRaw.measurement,
  );
  let lwRatio = toOptionalFloat(canonicalRaw.lwRatio);
  if (lwRatio == null && dims.length != null && dims.width != null && dims.width > 0) {
    lwRatio = Math.round((dims.length / dims.width) * 10000) / 10000;
  }

  const depth = toOptionalFloat(canonicalRaw.depth);
  const table = toOptionalFloat(canonicalRaw.table);
  const maxDeliveryDays = toOptionalFloat(canonicalRaw.maxDeliveryDays);

  const image = cleanHttpUrl(canonicalRaw.image);
  if (cleanString(canonicalRaw.image) && !image) warnings.push("Invalid image URL skipped");
  const video = cleanHttpUrl(canonicalRaw.video);
  if (cleanString(canonicalRaw.video) && !video) warnings.push("Invalid video URL skipped");
  const pdf = cleanHttpUrl(canonicalRaw.pdf);
  if (cleanString(canonicalRaw.pdf) && !pdf) warnings.push("Invalid PDF URL skipped");

  const data = {
    ...(vendorId ? { vendorId } : {}),
    stoneKey: activeConfig.stoneKey,
    stockId: stockId || "",
    sample: Boolean(sample),
    status: 1.0,
    reportNo: cleanString(canonicalRaw.reportNo),
    shape,
    carats,
    color,
    intensity,
    colorShade,
    gemType,
    treatment,
    clarity,
    cut,
    polish,
    symmetry,
    fluorescence,
    length: dims.length,
    width: dims.width,
    height: dims.height,
    measurement: dims.measurement,
    lwRatio,
    depth,
    table,
    culet,
    certificate,
    girdle: cleanString(canonicalRaw.girdle),
    eyeClean: cleanString(canonicalRaw.eyeClean),
    price,
    pricePerCarat,
    compareAtPrice,
    video,
    image,
    pdf,
    mineOfOrigin: cleanString(canonicalRaw.mineOfOrigin),
    maxDeliveryDays,
  };

  // Enforce config-driven field clearing per stone type
  if (Array.isArray(activeConfig.clearOnImport)) {
    for (const fieldToClear of activeConfig.clearOnImport) {
      if (fieldToClear in data) {
        data[fieldToClear] = null;
      }
    }
  }

  // Validate required import fields cleanly
  if (!data.stockId) {
    return { ok: false, reason: "Missing required stockId", data, warnings };
  }
  if (data.carats == null || data.carats <= 0) {
    return { ok: false, reason: `Row ${data.stockId}: missing or invalid carats`, data, warnings };
  }
  if (data.price == null || data.price <= 0) {
    return { ok: false, reason: `Row ${data.stockId}: missing or invalid price`, data, warnings };
  }

  const missingRecommended = (activeConfig.requiredOnImport || []).filter(
    (key) => key !== "stockId" && key !== "carats" && key !== "price" && (data[key] === null || data[key] === ""),
  );
  if (missingRecommended.length > 0) {
    warnings.push(`Missing optional/recommended key(s): ${missingRecommended.join(", ")}`);
  }

  return { ok: true, data, warnings, stoneKey: activeConfig.stoneKey };
}

/**
 * Format any stone's human-readable title strictly from DB StoneTypeConfig.titleTemplate.
 */
export function formatDynamicStoneTitle(stone, stoneConfigOrTypes = DEFAULT_STONE_TYPES) {
  if (!stone) return "Diamond";
  const resolvedConfig =
    stoneConfigOrTypes && !Array.isArray(stoneConfigOrTypes) && stoneConfigOrTypes.titleTemplate
      ? stoneConfigOrTypes
      : resolveStoneType(
          stone.stoneKey || stone.vendor?.stoneKey || stone.vendor?.category,
          Array.isArray(stoneConfigOrTypes) ? stoneConfigOrTypes : DEFAULT_STONE_TYPES,
        );

  const caratsText =
    stone.carats == null
      ? ""
      : Number(stone.carats).toLocaleString("en-US", {
          useGrouping: false,
          maximumFractionDigits: 3,
        });

  const colorVal = stone.color || stone.colore || "";
  const isWhiteLetter = /^[D-Z]$/i.test(String(colorVal).trim());
  const template = resolvedConfig?.titleTemplate || "{carats}ct {shape} Diamond";

  const tokens = {
    carats: caratsText,
    shape: stone.shape ? toTitleCaseWords(stone.shape) : "",
    // Avoid awkward "D Round Diamond" in colored template when white grade exists
    color: resolvedConfig?.detailMode === "colored_diamond" && isWhiteLetter ? "" : toTitleCaseWords(colorVal),
    intensity:
      resolvedConfig?.detailMode === "colored_diamond" && isWhiteLetter
        ? ""
        : toTitleCaseWords(stone.intensity || ""),
    gemType: stone.gemType ? toTitleCaseWords(stone.gemType) : resolvedConfig?.detailMode === "gemstone" ? "Gemstone" : "",
    clarity: stone.clarity || "",
  };

  let formatted = template.replace(/\{(\w+)\}/g, (_match, key) => tokens[key] || "");
  formatted = formatted
    .replace(/\bct\b/g, (m, offset, str) => (offset === 0 || /\d/.test(str[offset - 1]) ? m : ""))
    .replace(/\s+/g, " ")
    .trim();

  // If `{carats}ct` became just `ct` due to null carats, strip leading `ct`
  formatted = formatted.replace(/^ct\s+/i, "").trim();
  return formatted || "Diamond";
}

/**
 * Generate a ready-to-import CSV template string for any StoneTypeConfig.
 */
export function generateSampleCsvForStoneType(stoneConfig = DEFAULT_STONE_TYPES[0]) {
  const cfg = stoneConfig || DEFAULT_STONE_TYPES[0];
  const headers = [
    "stockId",
    "shape",
    "carats",
    "color",
    ...(cfg.detailMode === "colored_diamond" ? ["intensity", "colorShade"] : []),
    ...(cfg.detailMode === "gemstone" ? ["gemType", "treatment"] : []),
    "clarity",
    ...(cfg.detailMode !== "gemstone" ? ["cut", "polish", "symmetry", "fluorescence"] : []),
    "certificate",
    "reportNo",
    "measurement",
    "depth",
    "table",
    "price",
    "pricePerCarat",
    "image",
    "video",
    "pdf",
    "maxDeliveryDays",
  ];

  const sampleRow =
    cfg.detailMode === "gemstone"
      ? [
          `${cfg.shortCode}-1001`,
          "Oval",
          "1.85",
          "Blue",
          "Sapphire",
          "Heated",
          "VVS1",
          "GIA",
          "218493021",
          "8.10 * 6.05 * 3.92",
          "64.8",
          "59",
          "1450.00",
          "783.78",
          "",
          "",
          "",
          "4",
        ]
      : cfg.detailMode === "colored_diamond"
        ? [
            `${cfg.shortCode}-1001`,
            "Cushion",
            "1.52",
            "Yellow",
            "Fancy Intense",
            "Canary Yellow",
            "VS1",
            "Very Good",
            "Excellent",
            "Very Good",
            "Faint",
            "GIA",
            "641928374",
            "6.80 * 6.45 * 4.30",
            "66.7",
            "58",
            "4850.00",
            "3190.79",
            "",
            "",
            "",
            "3",
          ]
        : [
            `${cfg.shortCode}-1001`,
            "Round",
            "1.25",
            "E",
            "VVS2",
            "Ideal",
            "Excellent",
            "Excellent",
            "None",
            "IGI",
            "LG618293041",
            "6.91 * 6.95 * 4.28",
            "61.8",
            "57",
            cfg.stoneKey === "lab" ? "640.00" : "4950.00",
            cfg.stoneKey === "lab" ? "512.00" : "3960.00",
            "",
            "",
            "",
            "3",
          ];

  return `${headers.join(",")}\n${sampleRow.join(",")}\n`;
}
