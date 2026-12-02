import prisma from "./db.server.js";
import {
  DEFAULT_STONE_TYPES,
  normalizeStoneRowWithConfig,
  resolveStoneKeyFromVendor,
  resolveStoneType,
  stoneTypeToRecord,
} from "./lib/stone-types.js";

const CACHE_TTL_MS = 5 * 60 * 1000;

let cachedStoneTypes = null;
let cachedAt = 0;
let seedPromise = null;

export function clearStoneTypesCache() {
  cachedStoneTypes = null;
  cachedAt = 0;
}

function hydrateDbStoneType(row, fallbackIndex = 0) {
  const fallback =
    DEFAULT_STONE_TYPES.find((d) => d.stoneKey === row.stoneKey) ||
    DEFAULT_STONE_TYPES[fallbackIndex] ||
    DEFAULT_STONE_TYPES[0];
  return {
    id: row.id || null,
    stoneKey: row.stoneKey || fallback.stoneKey,
    storefrontKey: row.storefrontKey || fallback.storefrontKey,
    shortCode: row.shortCode || fallback.shortCode,
    displayName: row.displayName || fallback.displayName,
    shortLabel: row.shortLabel || fallback.shortLabel,
    subtitle: row.subtitle ?? fallback.subtitle,
    position: Number.isFinite(Number(row.position)) ? Number(row.position) : fallback.position,
    active: row.active !== false,
    vendorCategories:
      Array.isArray(row.vendorCategories) && row.vendorCategories.length > 0
        ? row.vendorCategories
        : fallback.vendorCategories,
    shopifyPageHandle: row.shopifyPageHandle || fallback.shopifyPageHandle,
    settingsKey: row.settingsKey || fallback.settingsKey,
    detailMode: row.detailMode || fallback.detailMode,
    colorMode: row.colorMode || fallback.colorMode,
    titleTemplate: row.titleTemplate || fallback.titleTemplate,
    badgeClass: row.badgeClass || fallback.badgeClass,
    primaryFilters:
      Array.isArray(row.primaryFilters) && row.primaryFilters.length > 0
        ? row.primaryFilters
        : fallback.primaryFilters,
    moreFilters:
      Array.isArray(row.moreFilters) && row.moreFilters.length > 0
        ? row.moreFilters
        : fallback.moreFilters,
    clearOnImport: Array.isArray(row.clearOnImport)
      ? row.clearOnImport
      : fallback.clearOnImport,
    requiredOnImport: Array.isArray(row.requiredOnImport)
      ? row.requiredOnImport
      : fallback.requiredOnImport,
    fieldAliases:
      row.fieldAliases && typeof row.fieldAliases === "object"
        ? row.fieldAliases
        : fallback.fieldAliases,
    valueMaps:
      row.valueMaps && typeof row.valueMaps === "object"
        ? row.valueMaps
        : fallback.valueMaps,
  };
}

/**
 * Seed default StoneTypeConfig entries only when the MongoDB collection is empty.
 */
export async function ensureStoneTypesSeeded() {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      const existingCount = await prisma.stoneTypeConfig.count();
      if (existingCount > 0) return;
      for (let i = 0; i < DEFAULT_STONE_TYPES.length; i++) {
        const cfg = DEFAULT_STONE_TYPES[i];
        await prisma.stoneTypeConfig.upsert({
          where: { stoneKey: cfg.stoneKey },
          create: stoneTypeToRecord(cfg, i),
          update: {},
        });
      }
    } catch (error) {
      console.warn("[stone-types] Seed skipped/failed (fallback active):", error?.message);
    } finally {
      seedPromise = null;
    }
  })();
  return seedPromise;
}

/**
 * Fetch active DB-driven stone types ordered by position (cached in memory for 5 min).
 * Falls back cleanly to DEFAULT_STONE_TYPES if MongoDB is unreachable.
 */
export async function getStoneTypes({ includeInactive = false, forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && cachedStoneTypes && now - cachedAt < CACHE_TTL_MS) {
    return includeInactive ? cachedStoneTypes : cachedStoneTypes.filter((s) => s.active);
  }

  try {
    let rows = await prisma.stoneTypeConfig.findMany({
      orderBy: { position: "asc" },
    });
    if (rows.length === 0) {
      await ensureStoneTypesSeeded();
      rows = await prisma.stoneTypeConfig.findMany({
        orderBy: { position: "asc" },
      });
    }
    if (rows.length > 0) {
      cachedStoneTypes = rows.map((row, idx) => hydrateDbStoneType(row, idx));
      cachedAt = now;
      return includeInactive ? cachedStoneTypes : cachedStoneTypes.filter((s) => s.active);
    }
  } catch (error) {
    console.warn("[stone-types] DB read failed, using seed fallback:", error?.message);
  }

  return includeInactive ? DEFAULT_STONE_TYPES : DEFAULT_STONE_TYPES.filter((s) => s.active);
}

/**
 * Resolve any stoneKey, storefrontKey, settingsKey, or vendor category string to DB config.
 */
export async function getStoneTypeConfig(keyOrCategory) {
  const stoneTypes = await getStoneTypes({ includeInactive: true });
  return resolveStoneType(keyOrCategory, stoneTypes);
}

/**
 * Resolve Vendor object or category string to { stoneKey, stoneConfig, stoneTypes }.
 */
export async function resolveVendorStoneContext(vendorOrCategory) {
  const stoneTypes = await getStoneTypes({ includeInactive: true });
  const stoneKey = resolveStoneKeyFromVendor(vendorOrCategory, stoneTypes);
  const stoneConfig = resolveStoneType(stoneKey, stoneTypes);
  return { stoneKey, stoneConfig, stoneTypes };
}

/**
 * Upsert or create a custom/edited StoneTypeConfig from Super Admin and flush caches.
 */
export async function saveStoneTypeConfig(configInput) {
  const record = stoneTypeToRecord(configInput, configInput?.position ?? 0);
  const saved = await prisma.stoneTypeConfig.upsert({
    where: { stoneKey: record.stoneKey },
    create: record,
    update: record,
  });
  clearStoneTypesCache();
  return hydrateDbStoneType(saved, record.position);
}

export { normalizeStoneRowWithConfig };
