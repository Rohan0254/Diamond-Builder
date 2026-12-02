import prisma from "../db.server.js";
import { diamondTitle } from "../features/diamonds/diamond-title.js";
import { buildCategoryFacetsFromRaw } from "../lib/stone-filter-config.js";
import {
  DEFAULT_STONE_TYPES,
  resolveStoneKeyFromVendor,
  resolveStoneType,
} from "../lib/stone-types.js";
import { getStoneTypes } from "../stone-types.server.js";

const OBJECT_ID = /^[a-f\d]{24}$/i;
const FACETS_TTL_MS = 30_000;
const facetsCache = new Map();

export const PAGE_TYPE_CATEGORIES = Object.freeze(
  Object.fromEntries(
    DEFAULT_STONE_TYPES.flatMap((cfg) => [
      [cfg.storefrontKey, cfg.vendorCategories],
      ...(cfg.stoneKey !== cfg.storefrontKey ? [[cfg.stoneKey, cfg.vendorCategories]] : []),
    ]),
  ),
);

export function clearCategoryFacetsCache() {
  facetsCache.clear();
}

function buildMultiOrExactFilter(raw) {
  const value = String(raw || "").trim();
  if (!value) return undefined;
  const parts = value.split(",").map((v) => v.trim()).filter(Boolean);
  if (!parts.length) return undefined;
  return parts.length === 1 ? parts[0] : { in: parts };
}

function buildColorFilter(raw) {
  const value = String(raw || "").trim();
  if (!value) return undefined;
  const rawParts = value.split(",").map((v) => v.trim()).filter(Boolean);
  if (!rawParts.length) return undefined;
  const parts = [];
  for (const part of rawParts) {
    if (part.toUpperCase() === "M+") {
      parts.push("M+", "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z");
    } else {
      parts.push(part);
    }
  }
  const hasWordColors = parts.some((part) => part.length > 2);
  if (hasWordColors) {
    if (parts.length === 1) {
      return { contains: parts[0], mode: "insensitive" };
    }
    return {
      OR: parts.map((part) => ({ color: { contains: part, mode: "insensitive" } })),
    };
  }
  return parts.length === 1 ? parts[0] : { in: parts };
}

function buildCertificateFilter(raw) {
  const value = String(raw || "").trim();
  if (!value) return undefined;
  const parts = value.split(",").map((v) => v.trim()).filter(Boolean);
  if (!parts.length) return undefined;
  const known = ["GIA", "IGI", "HRD", "AGS", "GCAL"];
  const hasOther = parts.includes("Other");
  const standard = parts.filter((p) => p !== "Other");
  if (!hasOther) {
    return standard.length === 1 ? standard[0] : { in: standard };
  }
  if (!standard.length) {
    return { notIn: known };
  }
  return {
    OR: [{ certificate: { in: standard } }, { certificate: { notIn: known } }],
  };
}

function applyNumericRange(where, field, minVal, maxVal) {
  const hasMin = Number(minVal) > 0;
  const hasMax = Number(maxVal) > 0;
  if (!hasMin && !hasMax) return;
  where[field] = {};
  if (hasMin) where[field].gte = Number(minVal);
  if (hasMax) where[field].lte = Number(maxVal);
}

function unwrapMongoVal(val) {
  if (val && typeof val === "object" && !Array.isArray(val)) {
    if ("$numberInt" in val) return Number(val.$numberInt);
    if ("$numberLong" in val) return Number(val.$numberLong);
    if ("$numberDouble" in val) return Number(val.$numberDouble);
  }
  return val;
}

function sortUniqueStrings(values = []) {
  return [...new Set((values || []).filter((v) => v && String(v).trim()))]
    .map((v) => String(v).trim())
    .sort((a, b) => a.localeCompare(b));
}

function enrichFacetsWithStoneConfig(facets, raw, stoneConfig) {
  const schemaKey = stoneConfig?.storefrontKey || facets.pageType;
  return {
    ...facets,
    pageType: schemaKey,
    stoneKey: stoneConfig?.stoneKey || facets.pageType,
    detailMode: stoneConfig?.detailMode || "diamond",
    displayName: stoneConfig?.displayName || null,
    subtitle: stoneConfig?.subtitle || null,
    gemTypes: sortUniqueStrings(raw?.gemTypes),
    intensities: sortUniqueStrings(raw?.intensities),
    treatments: sortUniqueStrings(raw?.treatments),
    primaryFilters: stoneConfig?.primaryFilters || null,
    moreFilters: stoneConfig?.moreFilters || null,
  };
}

export async function getCategoryFacetsCached({ vendorIds, pageType, stoneConfig = null }) {
  const resolvedPageType = stoneConfig?.storefrontKey || pageType || "natural";
  const key = `${resolvedPageType}:${vendorIds.join(",")}`;
  const now = Date.now();
  const cached = facetsCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  try {
    const validIds = vendorIds.filter((id) => OBJECT_ID.test(id));
    if (!validIds.length) {
      return enrichFacetsWithStoneConfig(
        buildCategoryFacetsFromRaw(null, resolvedPageType),
        null,
        stoneConfig,
      );
    }

    const rawArr = await prisma.diamond.aggregateRaw({
      pipeline: [
        {
          $match: {
            vendorId: { $in: validIds.map((id) => ({ $oid: id })) },
            status: 1,
          },
        },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            shapes: { $addToSet: "$shape" },
            colors: { $addToSet: "$color" },
            intensities: { $addToSet: "$intensity" },
            gemTypes: { $addToSet: "$gemType" },
            treatments: { $addToSet: "$treatment" },
            clarities: { $addToSet: "$clarity" },
            cuts: { $addToSet: "$cut" },
            polishes: { $addToSet: "$polish" },
            symmetries: { $addToSet: "$symmetry" },
            fluorescences: { $addToSet: "$fluorescence" },
            certificates: { $addToSet: "$certificate" },
            minPrice: { $min: "$price" },
            maxPrice: { $max: "$price" },
            minCarat: { $min: "$carats" },
            maxCarat: { $max: "$carats" },
            minTable: { $min: "$table" },
            maxTable: { $max: "$table" },
            minDepth: { $min: "$depth" },
            maxDepth: { $max: "$depth" },
            minLwRatio: { $min: "$lwRatio" },
            maxLwRatio: { $max: "$lwRatio" },
          },
        },
      ],
    });

    const first = Array.isArray(rawArr) ? rawArr[0] : null;
    const normalizedRaw = first
      ? {
          count: unwrapMongoVal(first.count),
          shapes: Array.isArray(first.shapes) ? first.shapes : [],
          colors: Array.isArray(first.colors) ? first.colors : [],
          intensities: Array.isArray(first.intensities) ? first.intensities : [],
          gemTypes: Array.isArray(first.gemTypes) ? first.gemTypes : [],
          treatments: Array.isArray(first.treatments) ? first.treatments : [],
          clarities: Array.isArray(first.clarities) ? first.clarities : [],
          cuts: Array.isArray(first.cuts) ? first.cuts : [],
          polishes: Array.isArray(first.polishes) ? first.polishes : [],
          symmetries: Array.isArray(first.symmetries) ? first.symmetries : [],
          fluorescences: Array.isArray(first.fluorescences) ? first.fluorescences : [],
          certificates: Array.isArray(first.certificates) ? first.certificates : [],
          minPrice: unwrapMongoVal(first.minPrice),
          maxPrice: unwrapMongoVal(first.maxPrice),
          minCarat: unwrapMongoVal(first.minCarat),
          maxCarat: unwrapMongoVal(first.maxCarat),
          minTable: unwrapMongoVal(first.minTable),
          maxTable: unwrapMongoVal(first.maxTable),
          minDepth: unwrapMongoVal(first.minDepth),
          maxDepth: unwrapMongoVal(first.maxDepth),
          minLwRatio: unwrapMongoVal(first.minLwRatio),
          maxLwRatio: unwrapMongoVal(first.maxLwRatio),
        }
      : null;

    const facets = enrichFacetsWithStoneConfig(
      buildCategoryFacetsFromRaw(normalizedRaw, resolvedPageType),
      normalizedRaw,
      stoneConfig,
    );
    if (facetsCache.size > 24) facetsCache.clear();
    facetsCache.set(key, { value: facets, expiresAt: now + FACETS_TTL_MS });
    return facets;
  } catch (err) {
    console.error("[diamonds] Failed to compute DB facets:", err);
    return enrichFacetsWithStoneConfig(
      buildCategoryFacetsFromRaw(null, resolvedPageType),
      null,
      stoneConfig,
    );
  }
}

/**
 * Bounded, indexed diamond & gemstone query shared by `/api/diamonds`, `/api/sidekick`, and `/embed/diamonds`.
 */
export async function queryDiamonds({
  pageType = "natural",
  category = "",
  shape = "",
  cut = "",
  polish = "",
  symmetry = "",
  fluorescence = "",
  color = "",
  intensity = "",
  gemType = "",
  treatment = "",
  clarity = "",
  certificate = "",
  minPrice = 0,
  maxPrice = 0,
  minCarat = 0,
  maxCarat = 0,
  minTable = 0,
  maxTable = 0,
  minDepth = 0,
  maxDepth = 0,
  minLwRatio = 0,
  maxLwRatio = 0,
  quickShip = false,
  sort = "price_asc",
  page = 1,
  pageSize = 12,
  includeFacets = false,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(24, Math.max(1, Number(pageSize) || 12));

  const stoneTypes = await getStoneTypes({ includeInactive: true });
  const stoneConfig = resolveStoneType(pageType || category || "natural", stoneTypes);
  const vendorWhere = {
    enabled: true,
    OR: [
      { stoneKey: stoneConfig.stoneKey },
      ...(Array.isArray(stoneConfig.vendorCategories) && stoneConfig.vendorCategories.length > 0
        ? [{ category: { in: stoneConfig.vendorCategories } }]
        : []),
      ...(category ? [{ category }] : []),
    ],
  };

  const vendors = await prisma.vendor.findMany({
    where: vendorWhere,
    select: { id: true, name: true, category: true, stoneKey: true },
    take: 200,
  });

  const vendorIds = vendors.map((v) => v.id);
  if (!vendorIds.length) {
    const emptyRes = { diamonds: [], totalCount: 0, page: safePage, pageSize: safeLimit };
    if (includeFacets) {
      emptyRes.facets = enrichFacetsWithStoneConfig(
        buildCategoryFacetsFromRaw(null, stoneConfig.storefrontKey),
        null,
        stoneConfig,
      );
    }
    return emptyRes;
  }

  const where = {
    vendorId: { in: vendorIds },
    status: 1,
  };

  const shapeFilter = buildMultiOrExactFilter(shape);
  if (shapeFilter) where.shape = shapeFilter;
  const cutFilter = buildMultiOrExactFilter(cut);
  if (cutFilter) where.cut = cutFilter;
  const polishFilter = buildMultiOrExactFilter(polish);
  if (polishFilter) where.polish = polishFilter;
  const symmFilter = buildMultiOrExactFilter(symmetry);
  if (symmFilter) where.symmetry = symmFilter;
  const floFilter = buildMultiOrExactFilter(fluorescence);
  if (floFilter) where.fluorescence = floFilter;
  const gemTypeFilter = buildMultiOrExactFilter(gemType);
  if (gemTypeFilter) where.gemType = gemTypeFilter;
  const intensityFilter = buildMultiOrExactFilter(intensity);
  if (intensityFilter) where.intensity = intensityFilter;
  const treatmentFilter = buildMultiOrExactFilter(treatment);
  if (treatmentFilter) where.treatment = treatmentFilter;
  if (quickShip === true || quickShip === "true" || quickShip === "1") {
    where.maxDeliveryDays = { lte: 4 };
  }

  const colorFilter = buildColorFilter(color);
  if (colorFilter) {
    if (colorFilter.OR) {
      where.AND = [...(where.AND || []), { OR: colorFilter.OR }];
    } else {
      where.color = colorFilter;
    }
  }
  const clarityFilter = buildMultiOrExactFilter(clarity);
  if (clarityFilter) where.clarity = clarityFilter;
  const certFilter = buildCertificateFilter(certificate);
  if (certFilter) {
    if (certFilter.OR) {
      where.AND = [...(where.AND || []), { OR: certFilter.OR }];
    } else {
      where.certificate = certFilter;
    }
  }

  applyNumericRange(where, "carats", minCarat, maxCarat);
  applyNumericRange(where, "price", minPrice, maxPrice);
  applyNumericRange(where, "table", minTable, maxTable);
  applyNumericRange(where, "depth", minDepth, maxDepth);
  applyNumericRange(where, "lwRatio", minLwRatio, maxLwRatio);

  let orderBy = [{ price: "asc" }, { id: "asc" }];
  if (sort === "price_desc") orderBy = [{ price: "desc" }, { id: "desc" }];
  else if (sort === "carat_desc") orderBy = [{ carats: "desc" }, { id: "desc" }];
  else if (sort === "carat_asc") orderBy = [{ carats: "asc" }, { id: "asc" }];
  else if (sort === "newest") orderBy = [{ updatedAt: "desc" }, { id: "desc" }];

  const [rows, totalCount, facets] = await Promise.all([
    prisma.diamond.findMany({
      where,
      orderBy,
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
      select: {
        id: true,
        vendorId: true,
        stockId: true,
        stoneKey: true,
        reportNo: true,
        shape: true,
        carats: true,
        color: true,
        intensity: true,
        colorShade: true,
        gemType: true,
        treatment: true,
        clarity: true,
        cut: true,
        polish: true,
        symmetry: true,
        fluorescence: true,
        price: true,
        pricePerCarat: true,
        compareAtPrice: true,
        certificate: true,
        image: true,
        video: true,
        pdf: true,
        measurement: true,
        lwRatio: true,
        depth: true,
        table: true,
        maxDeliveryDays: true,
      },
    }),
    prisma.diamond.count({ where }),
    includeFacets
      ? getCategoryFacetsCached({ vendorIds, pageType: stoneConfig.storefrontKey, stoneConfig })
      : Promise.resolve(undefined),
  ]);

  const vendorById = new Map(vendors.map((v) => [v.id, v]));
  const diamonds = rows.map((row) => {
    const vendor = vendorById.get(row.vendorId);
    const rowConfig = row.stoneKey
      ? resolveStoneType(row.stoneKey, stoneTypes)
      : stoneConfig;
    return {
      ...row,
      stoneKey: row.stoneKey || rowConfig.stoneKey,
      category: vendor?.category ?? rowConfig.displayName,
      title: diamondTitle({ ...row, vendor }, rowConfig),
    };
  });

  const response = { diamonds, totalCount, page: safePage, pageSize: safeLimit };
  if (includeFacets) response.facets = facets;
  return response;
}

/** Fetches a single active diamond or gemstone by Mongo ObjectId. */
export async function getDiamondById(id) {
  if (!id || !OBJECT_ID.test(id)) return null;

  const [row, stoneTypes] = await Promise.all([
    prisma.diamond.findFirst({
      where: { id, status: 1 },
      select: {
        id: true,
        vendorId: true,
        stockId: true,
        stoneKey: true,
        reportNo: true,
        shape: true,
        carats: true,
        color: true,
        intensity: true,
        colorShade: true,
        gemType: true,
        treatment: true,
        clarity: true,
        cut: true,
        polish: true,
        symmetry: true,
        fluorescence: true,
        length: true,
        width: true,
        height: true,
        measurement: true,
        lwRatio: true,
        depth: true,
        table: true,
        culet: true,
        certificate: true,
        girdle: true,
        eyeClean: true,
        price: true,
        pricePerCarat: true,
        compareAtPrice: true,
        video: true,
        image: true,
        pdf: true,
        mineOfOrigin: true,
        maxDeliveryDays: true,
      },
    }),
    getStoneTypes({ includeInactive: true }),
  ]);

  if (!row) return null;
  const vendor = await prisma.vendor.findUnique({
    where: { id: row.vendorId },
    select: { id: true, name: true, category: true, stoneKey: true },
  });

  const resolvedKey = row.stoneKey || resolveStoneKeyFromVendor(vendor, stoneTypes);
  const stoneConfig = resolveStoneType(resolvedKey, stoneTypes);

  return {
    ...row,
    stoneKey: resolvedKey,
    category: vendor?.category ?? stoneConfig.displayName,
    detailMode: stoneConfig.detailMode,
    title: diamondTitle({ ...row, vendor }, stoneConfig),
  };
}

/** Fast DB-driven summary counts per stone type for Merchant Dashboard & Sidekick. */
export async function getDiamondSummaryCounts() {
  const [vendors, stoneTypes] = await Promise.all([
    prisma.vendor.findMany({
      where: { enabled: true },
      select: { category: true, stoneKey: true, diamondCount: true },
      take: 250,
    }),
    getStoneTypes({ includeInactive: true }),
  ]);

  const totals = {
    natural: 0,
    lab: 0,
    gemstones: 0,
    colored: 0,
    naturalColored: 0,
    all: 0,
  };
  for (const cfg of stoneTypes) {
    if (!(cfg.storefrontKey in totals)) totals[cfg.storefrontKey] = 0;
  }

  for (const v of vendors) {
    const n = Number(v.diamondCount) || 0;
    totals.all += n;
    const key = resolveStoneKeyFromVendor(v, stoneTypes);
    const cfg = resolveStoneType(key, stoneTypes);
    const outKey = cfg.storefrontKey || key;
    totals[outKey] = (totals[outKey] || 0) + n;
  }
  return totals;
}
