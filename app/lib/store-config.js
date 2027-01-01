import { DEFAULT_STONE_TYPES, resolveStoneKeyFromVendor, resolveStoneType } from "./stone-types.js";

export const ALLOWED_STORE_SORTS = Object.freeze([
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "carat_desc", label: "Carat: High to Low" },
  { value: "carat_asc", label: "Carat: Low to High" },
  { value: "newest", label: "Newest Updated" },
]);

export const DEFAULT_SHIPPING_DAYS = 10;

export const DELIVERY_DAY_PRESETS = Object.freeze([
  { value: 5, label: "1–5" },
  { value: 10, label: "1–10" },
  { value: 15, label: "1–15" },
  { value: 20, label: "1–20" },
  { value: null, label: "Ignore" },
]);

export function normalizeShippingDays(raw) {
  if (raw === "" || raw == null) return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) return null;
  return num;
}

export function normalizeMaxDeliveryDays(raw) {
  if (raw === "" || raw == null) return null;
  if (String(raw).trim().toLowerCase() === "ignore") return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1) return null;
  return Math.floor(num);
}

export function resolveEffectiveDeliveryDays(stone, shippingDaysByVendor = {}) {
  const stoneRaw = stone?.maxDeliveryDays ?? stone?.deliveryDays;
  const stoneNum = stoneRaw === "" || stoneRaw == null ? NaN : Number(stoneRaw);
  if (Number.isFinite(stoneNum) && stoneNum >= 1) {
    return Math.round(stoneNum);
  }
  const vKey = stone?.vendorId != null ? String(stone.vendorId) : "";
  const vendorNum =
    vKey && shippingDaysByVendor && shippingDaysByVendor[vKey] != null
      ? Number(shippingDaysByVendor[vKey])
      : NaN;
  if (Number.isFinite(vendorNum) && vendorNum >= 1) {
    return Math.round(vendorNum);
  }
  return DEFAULT_SHIPPING_DAYS;
}

export function formatShippingLabel(days) {
  const n = Number(days);
  const safe = Number.isFinite(n) && n >= 1 ? Math.round(n) : DEFAULT_SHIPPING_DAYS;
  return `Ships in ${safe} days`;
}

export const ROUND_OFF_MODES = Object.freeze([
  { value: "none", label: "Exact cents (No rounding)" },
  { value: "nearest_1", label: "Nearest $1" },
  { value: "nearest_5", label: "Nearest $5" },
  { value: "nearest_10", label: "Nearest $10" },
  { value: "nearest_50", label: "Nearest $50" },
  { value: "nearest_100", label: "Nearest $100" },
  { value: "dot99", label: "Psychological (.99)" },
  { value: "ceil", label: "Ceiling (Whole $)" },
]);

export const FORMULA_MODES = Object.freeze([
  { value: "cost_markup", label: "Cost Markup (%)" },
  { value: "gross_margin", label: "Target Gross Margin (%)" },
  { value: "flat", label: "Flat Dollar (+$)" },
]);

export const BRACKET_MODES = Object.freeze([
  { value: "price", label: "Price ($)" },
  { value: "carat", label: "Carat Weight (ct)" },
  { value: "ppc", label: "Price Per Carat ($/ct)" },
]);

export const COMPARE_AT_MODES = Object.freeze([
  { value: "none", label: "No Strikethrough" },
  { value: "percentage", label: "Percentage (+%)" },
  { value: "flat", label: "Flat Amount (+$)" },
]);

export const MARKUP_PRESETS = Object.freeze([
  {
    id: "competitive",
    label: "Competitive Ecommerce",
    formulaMode: "cost_markup",
    marginPercent: 18,
    roundoff: "nearest_5",
    minProfitFloor: 25,
    compareAtMode: "percentage",
    compareAtValue: 15,
    bracketMode: "price",
    brackets: [
      { from: 0, to: 500, marginPercent: 28 },
      { from: 500.01, to: 2000, marginPercent: 20 },
      { from: 2000.01, to: null, marginPercent: 14 },
    ],
  },
  {
    id: "luxury",
    label: "Luxury High-Margin",
    formulaMode: "gross_margin",
    marginPercent: 32,
    roundoff: "nearest_50",
    minProfitFloor: 100,
    compareAtMode: "percentage",
    compareAtValue: 20,
    bracketMode: "price",
    brackets: [
      { from: 0, to: 1000, marginPercent: 40 },
      { from: 1000.01, to: 5000, marginPercent: 32 },
      { from: 5000.01, to: null, marginPercent: 25 },
    ],
  },
  {
    id: "cost_plus",
    label: "Cost-Plus Flat",
    formulaMode: "cost_markup",
    marginPercent: 10,
    roundoff: "nearest_1",
    minProfitFloor: 0,
    compareAtMode: "none",
    compareAtValue: 0,
    bracketMode: "price",
    brackets: [],
  },
]);

const VALID_SORT_SET = new Set(ALLOWED_STORE_SORTS.map((s) => s.value));
const VALID_ROUNDOFF_SET = new Set(ROUND_OFF_MODES.map((r) => r.value));
const VALID_FORMULA_SET = new Set(FORMULA_MODES.map((f) => f.value));
const VALID_BRACKET_SET = new Set(BRACKET_MODES.map((b) => b.value));
const VALID_COMPARE_SET = new Set(COMPARE_AT_MODES.map((c) => c.value));

function canonicalFilterKey(rawKey) {
  const k = String(rawKey || "").trim();
  if (!k) return "";
  if (k === "shape") return "shapes";
  if (k === "carats") return "carat";
  return k;
}

/**
 * Dynamically derives the full catalog of filterable fields from DB StoneTypeConfig
 * records (primaryFilters + moreFilters) without hardcoding per-category arrays.
 */
const FEED_CENTER_ALLOWED_BY_CATEGORY = {
  natural: new Set([
    "shapes", "price", "carat", "cut", "color", "clarity",
    "certificate", "polish", "symmetry", "fluorescence",
    "table", "depth", "lwRatio", "quickShip",
  ]),
  lab: new Set([
    "shapes", "price", "carat", "cut", "color", "clarity",
    "certificate", "polish", "symmetry", "fluorescence",
    "table", "depth", "lwRatio", "quickShip",
  ]),
  colored: new Set([
    "shapes", "price", "carat", "color", "intensity", "clarity", "quickShip",
  ]),
  natural_colored: new Set([
    "shapes", "price", "carat", "color", "intensity", "clarity", "quickShip",
  ]),
  gemstones: new Set([
    "shapes", "gemType", "color", "price", "carat", "quickShip",
  ]),
};

export function buildStoreFilterCatalog(stoneTypes = DEFAULT_STONE_TYPES) {
  const hasFilterDefs =
    Array.isArray(stoneTypes) &&
    stoneTypes.some(
      (st) =>
        st &&
        ((Array.isArray(st.primaryFilters) && st.primaryFilters.length > 0) ||
          (Array.isArray(st.moreFilters) && st.moreFilters.length > 0)),
    );
  const list = hasFilterDefs ? stoneTypes : DEFAULT_STONE_TYPES;
  const seen = new Map();

  for (const st of list) {
    const stoneKey = String(st.stoneKey || "").trim();
    const allowedSet = FEED_CENTER_ALLOWED_BY_CATEGORY[stoneKey] || null;
    const groups = [
      ...(Array.isArray(st.primaryFilters) ? st.primaryFilters : []),
      ...(Array.isArray(st.moreFilters) ? st.moreFilters : []),
    ];
    for (const item of groups) {
      if (!item || !item.key) continue;
      const key = canonicalFilterKey(item.key);
      if (key === "treatment") continue;
      if (allowedSet && !allowedSet.has(key)) continue;
      if (!seen.has(key)) {
        seen.set(key, {
          key,
          label: String(item.label || key),
          categories: stoneKey ? [stoneKey] : [],
        });
      } else if (stoneKey) {
        const entry = seen.get(key);
        if (!entry.categories.includes(stoneKey)) {
          entry.categories.push(stoneKey);
        }
      }
    }
  }

  return Array.from(seen.values());
}

export function normalizeVendorConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      mode: "all",
      enabledVendorIds: [],
      disabledVendorIds: [],
      shippingDaysByVendor: {},
    };
  }
  const mode = raw.mode === "selected" ? "selected" : "all";
  const enabledVendorIds = Array.isArray(raw.enabledVendorIds)
    ? [...new Set(raw.enabledVendorIds.map((id) => String(id).trim()).filter(Boolean))]
    : [];
  const disabledVendorIds = Array.isArray(raw.disabledVendorIds)
    ? [...new Set(raw.disabledVendorIds.map((id) => String(id).trim()).filter(Boolean))]
    : [];
  const shippingDaysByVendor = {};
  if (raw.shippingDaysByVendor && typeof raw.shippingDaysByVendor === "object" && !Array.isArray(raw.shippingDaysByVendor)) {
    for (const [vid, days] of Object.entries(raw.shippingDaysByVendor)) {
      const k = String(vid || "").trim();
      const parsed = normalizeShippingDays(days);
      if (k && parsed !== null) {
        shippingDaysByVendor[k] = parsed;
      }
    }
  }
  return { mode, enabledVendorIds, disabledVendorIds, shippingDaysByVendor };
}

/**
 * Filters global + shop-owned Vendor rows against a store's `vendorConfig`.
 */
export function resolveScopedVendorsForShop(allVendors = [], vendorConfig = null, shop = "") {
  const cfg = normalizeVendorConfig(vendorConfig);
  const normalizedShop = String(shop || "").trim().toLowerCase();
  const enabledSet = new Set(cfg.enabledVendorIds);
  const disabledSet = new Set(cfg.disabledVendorIds);

  return (allVendors || []).filter((v) => {
    if (v.enabled === false) return false;
    if (v.ownerShop && normalizedShop && String(v.ownerShop).toLowerCase() !== normalizedShop) {
      return false;
    }
    if (v.ownerShop && !normalizedShop) {
      return false;
    }
    const vid = String(v.id);
    if (cfg.mode === "selected" || v.defaultOff === true) {
      return enabledSet.has(vid);
    }
    return !disabledSet.has(vid);
  });
}

function initialsForProvider(name) {
  const words = String(name || "V").trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

const PROVIDER_PALETTE = [
  { color: "#7c3aed", bg: "#f3e8ff" },
  { color: "#0f7a5c", bg: "#e6f2ee" },
  { color: "#2563eb", bg: "#dbeafe" },
  { color: "#d97706", bg: "#fef3c7" },
  { color: "#be185d", bg: "#fce7f3" },
];

/**
 * Groups DB Vendor feeds by provider name for the Super Admin Manage Vendors accordion.
 */
export function groupVendorsByProvider(
  allVendors = [],
  vendorConfig = null,
  stoneTypes = DEFAULT_STONE_TYPES,
  shop = "",
) {
  const normalizedShop = String(shop || "").trim().toLowerCase();
  const cfg = normalizeVendorConfig(vendorConfig);
  const enabledSet = new Set(cfg.enabledVendorIds);
  const disabledSet = new Set(cfg.disabledVendorIds);

  const visibleVendors = (allVendors || []).filter((v) => {
    if (v.enabled === false) return false;
    if (!v.ownerShop) return true;
    return Boolean(normalizedShop && String(v.ownerShop).toLowerCase() === normalizedShop);
  });

  const map = new Map();
  let paletteIdx = 0;

  for (const v of visibleVendors) {
    const providerKey = `${String(v.name || "Vendor").trim()}::${v.ownerShop ? "private" : "global"}`;
    const stoneKey = v.stoneKey || resolveStoneKeyFromVendor(v, stoneTypes);
    const stoneCfg = resolveStoneType(stoneKey, stoneTypes);
    const isEnabled =
      cfg.mode === "selected" || v.defaultOff === true
        ? enabledSet.has(String(v.id))
        : !disabledSet.has(String(v.id));

    if (!map.has(providerKey)) {
      const palette = PROVIDER_PALETTE[paletteIdx % PROVIDER_PALETTE.length];
      paletteIdx++;
      map.set(providerKey, {
        providerKey,
        name: v.ownerShop ? `${v.name} (Private)` : v.name,
        initials: initialsForProvider(v.name),
        color: palette.color,
        bg: palette.bg,
        isSample: Boolean(v.sample),
        ownerShop: v.ownerShop || null,
        totalDiamonds: 0,
        enabledCount: 0,
        vendors: [],
      });
    }

    const group = map.get(providerKey);
    const count = Number(v.diamondCount) || 0;
    group.totalDiamonds += count;
    if (isEnabled) group.enabledCount += 1;
    group.vendors.push({
      id: String(v.id),
      name: v.name,
      vendorCode: v.vendorCode || "",
      stoneKey,
      stoneLabel: stoneCfg.displayName,
      badgeClass: stoneCfg.badgeClass,
      diamondCount: count,
      enabled: isEnabled,
    });
  }

  return Array.from(map.values());
}

function sanitizeIconUrl(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  if (/^https:\/\//i.test(s)) {
    return s.length <= 4096 ? s : "";
  }
  if (/^data:image\/(svg\+xml|png|jpeg|webp);/i.test(s)) {
    return s.length <= 250000 ? s : "";
  }
  return "";
}

function normalizeShapeIcons(raw) {
  const out = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    const key = String(k || "").trim();
    const url = sanitizeIconUrl(v);
    if (key && url) out[key] = url;
  }
  return out;
}

export function normalizeFilterConfig(raw, stoneTypes = DEFAULT_STONE_TYPES) {
  const catalog = buildStoreFilterCatalog(stoneTypes);
  const catalogKeys = new Set(
    (catalog.length > 0 ? catalog : buildStoreFilterCatalog(DEFAULT_STONE_TYPES)).map(
      (f) => f.key,
    ),
  );
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};

  const hiddenFilters = Array.isArray(src.hiddenFilters)
    ? [...new Set(src.hiddenFilters.map(canonicalFilterKey).filter((k) => catalogKeys.has(k)))]
    : [];

  const defaultSort = VALID_SORT_SET.has(src.defaultSort) ? src.defaultSort : "price_asc";

  const toPosNumOrNull = (v) => {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const cleanStrList = (arr) =>
    Array.isArray(arr)
      ? [...new Set(arr.map((s) => String(s || "").trim()).filter(Boolean))]
      : [];

  const normalizeAllowedValuesMap = (rawAllowed) => {
    const out = {};
    if (!rawAllowed || typeof rawAllowed !== "object" || Array.isArray(rawAllowed)) return out;
    for (const [k, list] of Object.entries(rawAllowed)) {
      const ck = canonicalFilterKey(k);
      const cleaned = cleanStrList(list);
      if (ck && cleaned.length > 0) out[ck] = cleaned;
    }
    return out;
  };

  const normalizeCustomAttributes = (rawAttrs) => {
    if (!Array.isArray(rawAttrs)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawAttrs) {
      if (!item || typeof item !== "object") continue;
      const label = String(item.label || "").trim().slice(0, 48);
      const csvColumn = String(item.csvColumn || item.key || label).trim().slice(0, 64);
      const key = csvColumn.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/(^_|_$)/g, "");
      if (!key || !label || seen.has(key)) continue;
      seen.add(key);
      const type = item.type === "range" || item.type === "text" ? item.type : "select";
      const stoneKey = String(item.stoneKey || "all").trim() || "all";
      const values = cleanStrList(
        Array.isArray(item.values)
          ? item.values
          : String(item.values || "")
              .split(",")
              .map((s) => s.trim()),
      );
      out.push({ key, label, csvColumn, type, stoneKey, values });
      if (out.length >= 20) break;
    }
    return out;
  };

  const byCategory = {};
  if (src.byCategory && typeof src.byCategory === "object" && !Array.isArray(src.byCategory)) {
    for (const [rawKey, catRaw] of Object.entries(src.byCategory)) {
      const key = String(rawKey || "").trim();
      if (!key || !catRaw || typeof catRaw !== "object") continue;
      const catHidden = Array.isArray(catRaw.hiddenFilters)
        ? [...new Set(catRaw.hiddenFilters.map(canonicalFilterKey).filter((k) => catalogKeys.has(k)))]
        : [];
      const catSort = VALID_SORT_SET.has(catRaw.defaultSort) ? catRaw.defaultSort : null;
      const minPrice = toPosNumOrNull(catRaw.minPrice);
      const maxPrice = toPosNumOrNull(catRaw.maxPrice);
      const minCarat = toPosNumOrNull(catRaw.minCarat);
      const maxCarat = toPosNumOrNull(catRaw.maxCarat);
      const minLwRatio = toPosNumOrNull(catRaw.minLwRatio);
      const maxLwRatio = toPosNumOrNull(catRaw.maxLwRatio);
      const minTable = toPosNumOrNull(catRaw.minTable);
      const maxTable = toPosNumOrNull(catRaw.maxTable);
      const minDepth = toPosNumOrNull(catRaw.minDepth);
      const maxDepth = toPosNumOrNull(catRaw.maxDepth);
      const maxDeliveryDays = normalizeMaxDeliveryDays(catRaw.maxDeliveryDays);
      const allowedValues = normalizeAllowedValuesMap(catRaw.allowedValues);
      const allowedShapes = cleanStrList(catRaw.allowedShapes || allowedValues.shapes);
      const allowedCertificates = cleanStrList(catRaw.allowedCertificates || allowedValues.certificate);
      if (allowedShapes.length) allowedValues.shapes = allowedShapes;
      if (allowedCertificates.length) allowedValues.certificate = allowedCertificates;
      if (
        catHidden.length ||
        catSort ||
        minPrice != null ||
        maxPrice != null ||
        minCarat != null ||
        maxCarat != null ||
        minLwRatio != null ||
        maxLwRatio != null ||
        minTable != null ||
        maxTable != null ||
        minDepth != null ||
        maxDepth != null ||
        maxDeliveryDays != null ||
        Object.keys(allowedValues).length > 0
      ) {
        byCategory[key] = {
          hiddenFilters: catHidden,
          defaultSort: catSort,
          minPrice,
          maxPrice,
          minCarat,
          maxCarat,
          minLwRatio,
          maxLwRatio,
          minTable,
          maxTable,
          minDepth,
          maxDepth,
          maxDeliveryDays,
          allowedShapes,
          allowedCertificates,
          allowedValues,
        };
      }
    }
  }

  const rootAllowedValues = normalizeAllowedValuesMap(src.allowedValues);

  return {
    hiddenFilters,
    defaultSort,
    minPrice: toPosNumOrNull(src.minPrice),
    maxPrice: toPosNumOrNull(src.maxPrice),
    minCarat: toPosNumOrNull(src.minCarat),
    maxCarat: toPosNumOrNull(src.maxCarat),
    minLwRatio: toPosNumOrNull(src.minLwRatio),
    maxLwRatio: toPosNumOrNull(src.maxLwRatio),
    minTable: toPosNumOrNull(src.minTable),
    maxTable: toPosNumOrNull(src.maxTable),
    minDepth: toPosNumOrNull(src.minDepth),
    maxDepth: toPosNumOrNull(src.maxDepth),
    maxDeliveryDays: normalizeMaxDeliveryDays(src.maxDeliveryDays),
    allowedValues: rootAllowedValues,
    customAttributes: normalizeCustomAttributes(src.customAttributes),
    shapeIcons: normalizeShapeIcons(src.shapeIcons),
    byCategory,
  };
}

/**
 * Resolves effective filterConfig for a given `stoneKey`, merging per-category
 * overrides on top of store-wide defaults.
 */
export function resolveFilterConfigForCategory(filterConfig, stoneKey, stoneTypes = DEFAULT_STONE_TYPES) {
  const base = normalizeFilterConfig(filterConfig, stoneTypes);
  const cat = stoneKey ? base.byCategory?.[stoneKey] : null;
  const mergedAllowed = {
    ...base.allowedValues,
    ...(cat?.allowedValues || {}),
  };
  const customAttributes = (base.customAttributes || []).filter(
    (a) => a.stoneKey === "all" || a.stoneKey === stoneKey,
  );
  if (!cat) {
    return {
      ...base,
      allowedValues: mergedAllowed,
      allowedShapes: mergedAllowed.shapes || [],
      allowedCertificates: mergedAllowed.certificate || [],
      customAttributes,
    };
  }
  return {
    ...base,
    hiddenFilters: [...new Set([...base.hiddenFilters, ...(cat.hiddenFilters || [])])],
    defaultSort: cat.defaultSort || base.defaultSort,
    minPrice: cat.minPrice ?? base.minPrice,
    maxPrice: cat.maxPrice ?? base.maxPrice,
    minCarat: cat.minCarat ?? base.minCarat,
    maxCarat: cat.maxCarat ?? base.maxCarat,
    minLwRatio: cat.minLwRatio ?? base.minLwRatio,
    maxLwRatio: cat.maxLwRatio ?? base.maxLwRatio,
    minTable: cat.minTable ?? base.minTable,
    maxTable: cat.maxTable ?? base.maxTable,
    minDepth: cat.minDepth ?? base.minDepth,
    maxDepth: cat.maxDepth ?? base.maxDepth,
    maxDeliveryDays: cat.maxDeliveryDays ?? base.maxDeliveryDays,
    allowedValues: mergedAllowed,
    allowedShapes: cat.allowedShapes?.length ? cat.allowedShapes : mergedAllowed.shapes || [],
    allowedCertificates: cat.allowedCertificates?.length
      ? cat.allowedCertificates
      : mergedAllowed.certificate || [],
    customAttributes,
  };
}

export function getVisibleStoreFilterChips(filterConfig, stoneTypes = DEFAULT_STONE_TYPES) {
  const normalized = normalizeFilterConfig(filterConfig, stoneTypes);
  const hiddenSet = new Set(normalized.hiddenFilters);
  const catalog = buildStoreFilterCatalog(stoneTypes);

  const allFilters = catalog.map((f) => ({
    ...f,
    enabled: !hiddenSet.has(f.key),
  }));
  const activeFilters = allFilters.filter((f) => f.enabled);
  const shownChips = activeFilters.slice(0, 4);
  const extraCount = Math.max(0, activeFilters.length - shownChips.length);

  return {
    allFilters,
    activeFilters,
    shownChips,
    extraCount,
  };
}

function clampMargin(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  return Math.min(500, Math.max(0, Math.round(num * 100) / 100));
}

function normalizeBrackets(rawBrackets) {
  if (!Array.isArray(rawBrackets)) return [];
  const clean = [];
  for (const b of rawBrackets) {
    if (!b || typeof b !== "object") continue;
    const from = Math.max(0, Number(b.from) || 0);
    const toRaw = b.to === "" || b.to == null ? null : Number(b.to);
    const to = toRaw != null && Number.isFinite(toRaw) && toRaw >= from ? toRaw : null;
    const marginPercent = clampMargin(b.marginPercent);
    if (marginPercent === null) continue;
    clean.push({ from, to, marginPercent });
  }
  return clean.sort((a, b) => a.from - b.from).slice(0, 12);
}

function normalizePricingRuleMap(rawMap) {
  const out = {};
  if (!rawMap || typeof rawMap !== "object" || Array.isArray(rawMap)) return out;
  for (const [rawKey, rule] of Object.entries(rawMap)) {
    const key = String(rawKey || "").trim();
    if (!key || !rule || typeof rule !== "object") continue;
    const catMargin =
      rule.marginPercent === "" || rule.marginPercent == null
        ? null
        : clampMargin(rule.marginPercent);
    const catRound = VALID_ROUNDOFF_SET.has(rule.roundoff) ? rule.roundoff : "inherit";
    const formulaMode = VALID_FORMULA_SET.has(rule.formulaMode) ? rule.formulaMode : "inherit";
    const bracketMode = VALID_BRACKET_SET.has(rule.bracketMode) ? rule.bracketMode : "price";
    const minProfitFloor =
      rule.minProfitFloor === "" || rule.minProfitFloor == null
        ? null
        : Math.max(0, Math.round((Number(rule.minProfitFloor) || 0) * 100) / 100);
    const compareAtMode = VALID_COMPARE_SET.has(rule.compareAtMode) ? rule.compareAtMode : "inherit";
    const compareAtValue =
      rule.compareAtValue === "" || rule.compareAtValue == null
        ? null
        : Math.max(0, Math.round((Number(rule.compareAtValue) || 0) * 100) / 100);
    const brackets = normalizeBrackets(rule.brackets);
    const marginStatus = rule.marginStatus === false ? false : true;
    const overflowPolicy =
      rule.overflowPolicy === "zero" || rule.overflowPolicy === "open_ended"
        ? rule.overflowPolicy
        : "last_tier";
    const updatedAt = typeof rule.updatedAt === "string" && rule.updatedAt ? rule.updatedAt : null;
    if (
      marginStatus === false ||
      catMargin !== null ||
      catRound !== "inherit" ||
      formulaMode !== "inherit" ||
      minProfitFloor !== null ||
      compareAtMode !== "inherit" ||
      brackets.length > 0
    ) {
      out[key] = {
        marginStatus,
        overflowPolicy,
        marginPercent: catMargin,
        roundoff: catRound,
        formulaMode,
        bracketMode,
        minProfitFloor,
        compareAtMode,
        compareAtValue,
        brackets,
        ...(updatedAt ? { updatedAt } : {}),
      };
    }
  }
  return out;
}

export function normalizePricingConfig(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const marginPercent = clampMargin(src.marginPercent) ?? 0;
  const roundoff = VALID_ROUNDOFF_SET.has(src.roundoff) ? src.roundoff : "none";
  const formulaMode = VALID_FORMULA_SET.has(src.formulaMode) ? src.formulaMode : "cost_markup";
  const bracketMode = VALID_BRACKET_SET.has(src.bracketMode) ? src.bracketMode : "price";
  const minProfitFloor = Math.max(0, Math.round((Number(src.minProfitFloor) || 0) * 100) / 100);
  const compareAtMode = VALID_COMPARE_SET.has(src.compareAtMode) ? src.compareAtMode : "none";
  const compareAtValue = Math.max(0, Math.round((Number(src.compareAtValue) || 0) * 100) / 100);
  const brackets = normalizeBrackets(src.brackets);
  const byCategory = normalizePricingRuleMap(src.byCategory);
  const byVendor = normalizePricingRuleMap(src.byVendor);

  return {
    marginPercent,
    roundoff,
    formulaMode,
    bracketMode,
    minProfitFloor,
    compareAtMode,
    compareAtValue,
    brackets,
    byCategory,
    byVendor,
  };
}

/**
 * Returns true if a vendor supports per-vendor markup & pricing rules
 * (excludes Sample feeds and merchant-owned My Diamonds / My Gemstones feeds).
 */
export function isVendorMarkupEligible(vendor) {
  if (!vendor || typeof vendor !== "object") return false;
  if (vendor.isPrivate || vendor.ownerShop) return false;
  const nameLower = String(vendor.name || "").trim().toLowerCase();
  if (
    nameLower.startsWith("my diamond") ||
    nameLower.startsWith("my gemstone")
  ) {
    return false;
  }
  return true;
}

function roundRetailPrice(amount, roundoff) {
  if (!Number.isFinite(amount) || amount <= 0) return amount;
  switch (roundoff) {
    case "nearest_1":
      return Math.round(amount);
    case "nearest_5":
      return Math.max(5, Math.round(amount / 5) * 5);
    case "nearest_10":
      return Math.max(10, Math.round(amount / 10) * 10);
    case "nearest_50":
      return Math.max(50, Math.round(amount / 50) * 50);
    case "nearest_100":
      return Math.max(100, Math.round(amount / 100) * 100);
    case "dot99":
      return Math.max(0.99, Math.floor(amount) + 0.99);
    case "ceil":
      return Math.ceil(amount);
    default:
      return Math.round(amount * 100) / 100;
  }
}

function resolveRuleMetrics(rule, basePrice, carats) {
  if (!rule) return null;
  const ppc = Number.isFinite(carats) && carats > 0 ? basePrice / carats : basePrice;
  const dim =
    rule.bracketMode === "carat" && Number.isFinite(carats) && carats > 0
      ? carats
      : rule.bracketMode === "ppc"
        ? ppc
        : basePrice;
  const marginEnabled = rule.marginStatus !== false;
  let matchedBracket = null;
  let margin = null;

  if (marginEnabled) {
    const overflowPolicy =
      rule.overflowPolicy === "zero" || rule.overflowPolicy === "open_ended"
        ? rule.overflowPolicy
        : "last_tier";
    matchedBracket = rule.brackets?.find((b, i) => {
      const isOpenLast = overflowPolicy === "open_ended" && i === rule.brackets.length - 1;
      return dim >= b.from && (isOpenLast || b.to == null || dim <= b.to);
    });
    // V2 Bug #3 fix: seamless overflow fallback starting at highestTo + 0.01
    if (!matchedBracket && overflowPolicy === "last_tier" && Array.isArray(rule.brackets) && rule.brackets.length > 0) {
      const last = rule.brackets[rule.brackets.length - 1];
      const hasLastTo = last.to != null && last.to !== "" && Number.isFinite(Number(last.to));
      if (hasLastTo && dim >= Math.round((Number(last.to) + 0.01) * 100) / 100) {
        matchedBracket = last;
      }
    }
    margin =
      matchedBracket != null
        ? matchedBracket.marginPercent
        : overflowPolicy === "zero" && Array.isArray(rule.brackets) && rule.brackets.length > 0
          ? 0
          : rule.marginPercent != null
            ? rule.marginPercent
            : null;
  } else {
    // V2 Bug #4 fix: keep Round-Off & Strikethrough active when master switch is off
    margin = 0;
  }

  const roundoff = rule.roundoff && rule.roundoff !== "inherit" ? rule.roundoff : null;
  const formulaMode = rule.formulaMode && rule.formulaMode !== "inherit" ? rule.formulaMode : null;
  const minProfitFloor = marginEnabled && rule.minProfitFloor != null ? rule.minProfitFloor : null;
  const compareAtMode =
    rule.compareAtMode && rule.compareAtMode !== "inherit" ? rule.compareAtMode : null;
  const compareAtValue = rule.compareAtValue != null ? rule.compareAtValue : null;
  return {
    marginStatus: marginEnabled,
    margin,
    matchedBracket: matchedBracket || null,
    roundoff,
    formulaMode,
    minProfitFloor,
    compareAtMode,
    compareAtValue,
  };
}

function computeRawRetail(basePrice, value, formulaMode) {
  if (formulaMode === "flat") return basePrice + value;
  if (formulaMode === "gross_margin") {
    const capped = Math.min(95, Math.max(0, value));
    return capped > 0 ? basePrice / (1 - capped / 100) : basePrice;
  }
  return basePrice * (1 + value / 100);
}

/**
 * Evaluates full read-time pricing breakdown for simulator & storefront display.
 */
export function evaluatePricingBreakdown(stone, pricingConfig) {
  const basePrice = Number(stone?.price);
  if (!Number.isFinite(basePrice) || basePrice <= 0) return null;
  const cfg = normalizePricingConfig(pricingConfig);
  const carats = Number(stone?.carats);

  const vendorRule = stone?.vendorId ? cfg.byVendor?.[String(stone.vendorId)] : null;
  const catRule = stone?.stoneKey ? cfg.byCategory?.[stone.stoneKey] : null;
  const vRes = resolveRuleMetrics(vendorRule, basePrice, carats);
  const cRes = resolveRuleMetrics(catRule, basePrice, carats);
  const dRes = resolveRuleMetrics(cfg, basePrice, carats);

  const effectiveMargin =
    vRes?.margin != null
      ? vRes.margin
      : cRes?.margin != null
        ? cRes.margin
        : dRes?.margin ?? cfg.marginPercent;
  const matchedBracket = vRes?.matchedBracket || cRes?.matchedBracket || dRes?.matchedBracket || null;
  const formulaMode = vRes?.formulaMode || cRes?.formulaMode || cfg.formulaMode || "cost_markup";
  const effectiveRoundoff = vRes?.roundoff || cRes?.roundoff || cfg.roundoff || "none";
  const minProfitFloor =
    vRes?.minProfitFloor != null
      ? vRes.minProfitFloor
      : cRes?.minProfitFloor != null
        ? cRes.minProfitFloor
        : cfg.minProfitFloor || 0;
  const compareAtMode = vRes?.compareAtMode || cRes?.compareAtMode || cfg.compareAtMode || "none";
  const compareAtValue =
    vRes?.compareAtValue != null
      ? vRes.compareAtValue
      : cRes?.compareAtValue != null
        ? cRes.compareAtValue
        : cfg.compareAtValue || 0;

  let rawAdjusted = computeRawRetail(basePrice, effectiveMargin, formulaMode);
  if (minProfitFloor > 0 && rawAdjusted - basePrice < minProfitFloor) {
    rawAdjusted = basePrice + minProfitFloor;
  }

  const finalPrice = roundRetailPrice(rawAdjusted, effectiveRoundoff);
  let compareAtPrice = stone?.compareAtPrice ?? null;
  if (compareAtMode === "percentage" && compareAtValue > 0) {
    compareAtPrice = Math.round(finalPrice * (1 + compareAtValue / 100) * 100) / 100;
  } else if (compareAtMode === "flat" && compareAtValue > 0) {
    compareAtPrice = Math.round((finalPrice + compareAtValue) * 100) / 100;
  }

  const netProfit = Math.round((finalPrice - basePrice) * 100) / 100;
  const grossMarginPct = finalPrice > 0 ? Math.round(((finalPrice - basePrice) / finalPrice) * 1000) / 10 : 0;

  return {
    basePrice,
    effectiveMargin,
    formulaMode,
    matchedBracket,
    rawAdjusted: Math.round(rawAdjusted * 100) / 100,
    effectiveRoundoff,
    finalPrice,
    compareAtPrice,
    netProfit,
    grossMarginPct,
  };
}

/**
 * Pure read-time retail pricing evaluator (does not alter wholesale MongoDB Diamond docs).
 * Precedence: per-vendor (`byVendor[vendorId]`) > per-category (`byCategory[stoneKey]`) > Store Default.
 */
export function applyStorePricing(stone, pricingConfig) {
  if (!stone || stone.price == null) return stone;
  // CSV-uploaded custom diamonds use their own file pricing and skip markup rules.
  if (stone.isPrivate || stone.ownerShop) return stone;
  const breakdown = evaluatePricingBreakdown(stone, pricingConfig);
  if (!breakdown) return stone;

  const { finalPrice, compareAtPrice } = breakdown;
  const carats = Number(stone.carats);
  const finalPpc =
    Number.isFinite(carats) && carats > 0
      ? Math.round((finalPrice / carats) * 100) / 100
      : stone.pricePerCarat;

  return {
    ...stone,
    price: finalPrice,
    pricePerCarat: finalPpc,
    ...(compareAtPrice != null ? { compareAtPrice } : {}),
  };
}

function extractNumericCollectionId(id) {
  const m = String(id ?? "").match(/(\d+)\s*$/);
  return m ? m[1] : "";
}

/**
 * Normalizes multi-collection BYOR strip assignments while guaranteeing
 * at least one Primary Ring Collection whenever any collection is present.
 */
export function normalizeRingCollections(rawList, primaryFallback = null) {
  const map = new Map();
  const pushEntry = (item, forcePrimary = false) => {
    if (!item || typeof item !== "object") return;
    const id = String(item.id || "").trim();
    if (!id) return;
    const numericId = String(item.numericId || extractNumericCollectionId(id));
    const handle = String(item.handle || "").trim();
    const title = String(item.title || "").trim();
    const url = handle ? `/collections/${handle}` : String(item.url || "").trim();
    const prev = map.get(id);
    map.set(id, {
      id,
      numericId,
      handle,
      title: title || prev?.title || "Ring Settings",
      url,
      isPrimary: Boolean(forcePrimary || item.isPrimary || prev?.isPrimary),
    });
  };

  if (Array.isArray(rawList)) {
    for (const entry of rawList) pushEntry(entry, false);
  }
  if (primaryFallback && primaryFallback.id) {
    pushEntry(primaryFallback, true);
  }

  const list = Array.from(map.values());
  if (!list.length) return [];

  // Ensure strictly one primary collection (prefer primaryFallback, else first marked primary, else index 0)
  const preferredId =
    (primaryFallback?.id && map.has(String(primaryFallback.id))
      ? String(primaryFallback.id)
      : null) ||
    list.find((c) => c.isPrimary)?.id ||
    list[0].id;

  return list.map((c) => ({
    ...c,
    isPrimary: c.id === preferredId,
  }));
}
