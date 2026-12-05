import { DEFAULT_STONE_TYPES, resolveStoneKeyFromVendor, resolveStoneType } from "./stone-types.js";

export const ALLOWED_STORE_SORTS = Object.freeze([
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
  { value: "carat_desc", label: "Carat: High to Low" },
  { value: "carat_asc", label: "Carat: Low to High" },
  { value: "newest", label: "Newest Updated" },
]);

export const ROUND_OFF_MODES = Object.freeze([
  { value: "none", label: "Exact cents (No rounding)" },
  { value: "nearest_1", label: "Nearest $1" },
  { value: "nearest_5", label: "Nearest $5" },
  { value: "nearest_10", label: "Nearest $10" },
  { value: "dot99", label: "Psychological (.99)" },
]);

const VALID_SORT_SET = new Set(ALLOWED_STORE_SORTS.map((s) => s.value));
const VALID_ROUNDOFF_SET = new Set(ROUND_OFF_MODES.map((r) => r.value));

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
export function buildStoreFilterCatalog(stoneTypes = DEFAULT_STONE_TYPES) {
  const list = Array.isArray(stoneTypes) && stoneTypes.length > 0 ? stoneTypes : DEFAULT_STONE_TYPES;
  const seen = new Map();

  for (const st of list) {
    const groups = [
      ...(Array.isArray(st.primaryFilters) ? st.primaryFilters : []),
      ...(Array.isArray(st.moreFilters) ? st.moreFilters : []),
    ];
    for (const item of groups) {
      if (!item || !item.key) continue;
      const key = canonicalFilterKey(item.key);
      if (!seen.has(key)) {
        seen.set(key, {
          key,
          label: String(item.label || key),
        });
      }
    }
  }

  return Array.from(seen.values());
}

export function normalizeVendorConfig(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { mode: "all", enabledVendorIds: [], disabledVendorIds: [] };
  }
  const mode = raw.mode === "selected" ? "selected" : "all";
  const enabledVendorIds = Array.isArray(raw.enabledVendorIds)
    ? [...new Set(raw.enabledVendorIds.map((id) => String(id).trim()).filter(Boolean))]
    : [];
  const disabledVendorIds = Array.isArray(raw.disabledVendorIds)
    ? [...new Set(raw.disabledVendorIds.map((id) => String(id).trim()).filter(Boolean))]
    : [];
  return { mode, enabledVendorIds, disabledVendorIds };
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
    if (cfg.mode === "selected") {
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
      cfg.mode === "selected" ? enabledSet.has(String(v.id)) : !disabledSet.has(String(v.id));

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

export function normalizeFilterConfig(raw, stoneTypes = DEFAULT_STONE_TYPES) {
  const catalogKeys = new Set(buildStoreFilterCatalog(stoneTypes).map((f) => f.key));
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

  return {
    hiddenFilters,
    defaultSort,
    maxPrice: toPosNumOrNull(src.maxPrice),
    maxCarat: toPosNumOrNull(src.maxCarat),
    maxDeliveryDays: toPosNumOrNull(src.maxDeliveryDays),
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

export function normalizePricingConfig(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const rawMargin = Number(src.marginPercent);
  const marginPercent = Number.isFinite(rawMargin)
    ? Math.min(500, Math.max(0, Math.round(rawMargin * 100) / 100))
    : 0;
  const roundoff = VALID_ROUNDOFF_SET.has(src.roundoff) ? src.roundoff : "none";
  return { marginPercent, roundoff };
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
    case "dot99":
      return Math.max(0.99, Math.floor(amount) + 0.99);
    default:
      return Math.round(amount * 100) / 100;
  }
}

/**
 * Pure read-time retail pricing evaluator (does not alter wholesale MongoDB Diamond docs).
 */
export function applyStorePricing(stone, pricingConfig) {
  if (!stone || stone.price == null) return stone;
  const cfg = normalizePricingConfig(pricingConfig);
  if (!cfg.marginPercent && cfg.roundoff === "none") return stone;

  const basePrice = Number(stone.price);
  if (!Number.isFinite(basePrice) || basePrice <= 0) return stone;

  const rawAdjusted = basePrice * (1 + cfg.marginPercent / 100);
  const finalPrice = roundRetailPrice(rawAdjusted, cfg.roundoff);
  const carats = Number(stone.carats);
  const finalPpc =
    Number.isFinite(carats) && carats > 0
      ? Math.round((finalPrice / carats) * 100) / 100
      : stone.pricePerCarat;

  return {
    ...stone,
    price: finalPrice,
    pricePerCarat: finalPpc,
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
