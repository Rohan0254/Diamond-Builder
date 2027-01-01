import prisma from "../db.server.js";
import { diamondTitle } from "../features/diamonds/diamond-title.js";
import { buildRetailPriceQuery, toRawMatch } from "../lib/retail-price-query.js";
import { buildCategoryFacetsFromRaw } from "../lib/stone-filter-config.js";
import {
  DEFAULT_STONE_TYPES,
  resolveStoneKeyFromVendor,
  resolveStoneType,
} from "../lib/stone-types.js";
import {
  applyStorePricing,
  DEFAULT_SHIPPING_DAYS,
  normalizeVendorConfig,
  resolveEffectiveDeliveryDays,
  resolveFilterConfigForCategory,
  resolveScopedVendorsForShop,
} from "../lib/store-config.js";
import { getStoneTypes } from "../stone-types.server.js";
import {
  clearOwnDiamondLimitsCache,
  getOwnDiamondLimits,
  isWithinOwnDiamondLimits,
  ownDiamondLimitFilter,
} from "./own-diamond-limits.js";
import { attachVendorOwnerShops, hasVendorField } from "./store-setting.js";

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
  clearOwnDiamondLimitsCache();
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

function clampFacetRange(range, minBound, maxBound) {
  if (!range || (minBound == null && maxBound == null)) return range;
  const min = minBound != null ? Math.max(Number(range.min ?? 0), minBound) : range.min;
  const max = maxBound != null ? Math.min(Number(range.max ?? maxBound), maxBound) : range.max;
  return { ...range, min, max: max < min ? min : max };
}

function filterFacetList(list, allowed) {
  if (!Array.isArray(list) || !Array.isArray(allowed) || allowed.length === 0) return list;
  const set = new Set(allowed.map((s) => String(s).trim().toLowerCase()));
  return list.filter((item) => set.has(String(item).trim().toLowerCase()));
}

function applyStoreFilterVisibilityToFacets(facets, filterConfig) {
  if (!facets || !filterConfig) return facets;
  const hidden = new Set(filterConfig.hiddenFilters || []);
  const av = filterConfig.allowedValues || {};
  return {
    ...facets,
    shapes:
      hidden.has("shapes") || hidden.has("shape")
        ? []
        : filterFacetList(facets.shapes, av.shapes || filterConfig.allowedShapes),
    ...(hidden.has("color")
      ? { colorMode: "none", whiteColors: [], fancyColors: [] }
      : {
          whiteColors: filterFacetList(facets.whiteColors, av.color),
          fancyColors: filterFacetList(facets.fancyColors, av.color),
        }),
    clarities: hidden.has("clarity") ? [] : filterFacetList(facets.clarities, av.clarity),
    cuts: hidden.has("cut") ? [] : filterFacetList(facets.cuts, av.cut),
    polishes: hidden.has("polish") ? [] : filterFacetList(facets.polishes, av.polish),
    symmetries: hidden.has("symmetry") ? [] : filterFacetList(facets.symmetries, av.symmetry),
    fluorescences: hidden.has("fluorescence") ? [] : filterFacetList(facets.fluorescences, av.fluorescence),
    certificates: hidden.has("certificate")
      ? []
      : filterFacetList(facets.certificates, av.certificate || filterConfig.allowedCertificates),
    gemTypes: hidden.has("gemType") ? [] : filterFacetList(facets.gemTypes, av.gemType),
    intensities: hidden.has("intensity") ? [] : filterFacetList(facets.intensities, av.intensity),
    treatments: hidden.has("treatment") ? [] : filterFacetList(facets.treatments, av.treatment),
    priceRange: hidden.has("price")
      ? null
      : clampFacetRange(facets.priceRange, filterConfig.minPrice, filterConfig.maxPrice),
    caratRange: hidden.has("carat")
      ? null
      : clampFacetRange(facets.caratRange, filterConfig.minCarat, filterConfig.maxCarat),
    tableRange: hidden.has("table")
      ? null
      : clampFacetRange(facets.tableRange, filterConfig.minTable, filterConfig.maxTable),
    depthRange: hidden.has("depth")
      ? null
      : clampFacetRange(facets.depthRange, filterConfig.minDepth, filterConfig.maxDepth),
    lwRatioRange: hidden.has("lwRatio")
      ? null
      : clampFacetRange(facets.lwRatioRange, filterConfig.minLwRatio, filterConfig.maxLwRatio),
    customAttributes: filterConfig.customAttributes || [],
  };
}

export async function getCategoryFacetsCached({
  vendorIds,
  pageType,
  stoneConfig = null,
  shop = "",
  filterConfig = null,
  pricingConfig = null,
  limitFilter = null,
}) {
  const resolvedPageType = stoneConfig?.storefrontKey || pageType || "natural";
  const hiddenKey = filterConfig?.hiddenFilters?.join(",") || "";
  const key = `${shop || "global"}:${resolvedPageType}:${vendorIds.join(",")}:${hiddenKey}:${JSON.stringify([pricingConfig, limitFilter])}`;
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

    const { expr: retailPrice } = buildRetailPriceQuery(pricingConfig, {
      vendorIds: validIds,
      defaultStoneKey: stoneConfig?.stoneKey,
    });
    const rawArr = await prisma.diamond.aggregateRaw({
      pipeline: [
        {
          $match: toRawMatch({
            vendorId: { in: validIds },
            status: 1,
            ...(limitFilter ? { AND: [limitFilter] } : {}),
          }),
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
            minPrice: { $min: retailPrice },
            maxPrice: { $max: retailPrice },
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

    const facets = applyStoreFilterVisibilityToFacets(
      enrichFacetsWithStoneConfig(
        buildCategoryFacetsFromRaw(normalizedRaw, resolvedPageType),
        normalizedRaw,
        stoneConfig,
      ),
      filterConfig,
    );
    if (facetsCache.size > 32) facetsCache.clear();
    facetsCache.set(key, { value: facets, expiresAt: now + FACETS_TTL_MS });
    return facets;
  } catch (err) {
    console.error("[diamonds] Failed to compute DB facets:", err);
    return applyStoreFilterVisibilityToFacets(
      enrichFacetsWithStoneConfig(
        buildCategoryFacetsFromRaw(null, resolvedPageType),
        null,
        stoneConfig,
      ),
      filterConfig,
    );
  }
}

/** One page of stone ids filtered and sorted by retail price, plus the total count. */
async function findRetailPage({
  where, retailPrice, min, max, sortField, sortDirection, skip, take,
}) {
  const retailRange = { ...(min > 0 ? { $gte: min } : {}), ...(max > 0 ? { $lte: max } : {}) };
  const matching = [
    { $match: toRawMatch(where) },
    { $project: { carats: 1, updatedAt: 1, price: retailPrice } },
    ...(min > 0 || max > 0 ? [{ $match: { price: retailRange } }] : []),
  ];
  const direction = sortDirection === "desc" ? -1 : 1;
  const [ids, counted] = await Promise.all([
    prisma.diamond.aggregateRaw({
      pipeline: [
        ...matching,
        { $sort: { [sortField]: direction, _id: direction } },
        { $skip: skip },
        { $limit: take },
        { $project: { _id: 1 } },
      ],
      options: { allowDiskUse: true },
    }),
    prisma.diamond.aggregateRaw({ pipeline: [...matching, { $count: "count" }] }),
  ]);
  return {
    ids: ids.map((row) => row._id.$oid),
    totalCount: Number(unwrapMongoVal(counted[0]?.count)) || 0,
  };
}

/**
 * Bounded, indexed diamond & gemstone query shared by `/api/diamonds`, `/api/sidekick`, and `/embed/diamonds`.
 */
const SEARCH_TITLE_FILLER_WORDS = new Set([
  "diamond",
  "diamonds",
  "gemstone",
  "gemstones",
  "natural",
  "lab",
  "grown",
  "colored",
  "carat",
  "carats",
  "ct",
  "certified",
]);

function buildSingleSearchTokenClause(token) {
  const or = [
    { reportNo: { contains: token, mode: "insensitive" } },
    { stockId: { contains: token, mode: "insensitive" } },
    { shape: { contains: token, mode: "insensitive" } },
    { color: { contains: token, mode: "insensitive" } },
    { intensity: { contains: token, mode: "insensitive" } },
    { gemType: { contains: token, mode: "insensitive" } },
    { certificate: { contains: token, mode: "insensitive" } },
    { clarity: { contains: token, mode: "insensitive" } },
    { cut: { contains: token, mode: "insensitive" } },
    { stoneKey: { contains: token, mode: "insensitive" } },
  ];

  const caratMatch = /^(\d+(?:\.\d+)?)(?:\s*(?:ct|cts|carat|carats))?$/i.exec(token);
  if (caratMatch) {
    const rawNum = caratMatch[1];
    const num = Number(rawNum);
    if (Number.isFinite(num) && num > 0) {
      const decimals = rawNum.includes(".") ? rawNum.split(".")[1].length : 0;
      const step = decimals > 0 ? Math.pow(10, -decimals) : 1;
      or.push({ carats: { gte: num - 0.0001, lt: num + step - 0.0001 } });
    }
  }

  return { OR: or };
}

/**
 * Builds a Prisma `where` clause (also compatible with `toRawMatch`) for searching
 * diamonds by Certificate Number (`reportNo`), SKU (`stockId`), or generated title terms.
 */
export function buildDiamondSearchClause(rawSearch) {
  const query = String(rawSearch || "").trim();
  if (!query) return null;

  const fullMatchOr = [
    { reportNo: { contains: query, mode: "insensitive" } },
    { stockId: { contains: query, mode: "insensitive" } },
  ];

  const rawTokens = query.split(/\s+/).filter(Boolean).slice(0, 6);
  const meaningfulTokens = rawTokens.filter(
    (t) => !SEARCH_TITLE_FILLER_WORDS.has(t.toLowerCase()),
  );
  const tokens = meaningfulTokens.length ? meaningfulTokens : rawTokens;

  if (tokens.length === 1) {
    const single = buildSingleSearchTokenClause(tokens[0]);
    return {
      OR: [
        ...fullMatchOr,
        ...single.OR.slice(2),
      ],
    };
  }

  return {
    OR: [
      ...fullMatchOr,
      { AND: tokens.map(buildSingleSearchTokenClause) },
    ],
  };
}

export async function queryDiamonds({
  shop = "",
  storeSetting = null,
  pageType = "natural",
  category = "",
  search = "",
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
  hasVideo = false,
  sort = "",
  page = 1,
  pageSize = 12,
  includeFacets = false,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(24, Math.max(1, Number(pageSize) || 12));

  const stoneTypes = await getStoneTypes({ includeInactive: true });
  const stoneConfig = resolveStoneType(pageType || category || "natural", stoneTypes);
  const filterCfg = resolveFilterConfigForCategory(
    storeSetting?.filterConfig,
    stoneConfig.stoneKey,
    stoneTypes,
  );
  const normalizedShop = String(shop || "").trim().toLowerCase();

  const supportsVendorOwnerShop = hasVendorField("ownerShop");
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

  const fetchedVendors = await prisma.vendor.findMany({
    where: vendorWhere,
    select: {
      id: true,
      name: true,
      category: true,
      stoneKey: true,
      enabled: true,
      defaultOff: true,
      sample: true,
      ...(supportsVendorOwnerShop ? { ownerShop: true } : {}),
    },
    take: 200,
  });
  const rawVendors = (
    supportsVendorOwnerShop ? fetchedVendors : await attachVendorOwnerShops(fetchedVendors)
  ).filter((v) => !v.ownerShop || (normalizedShop && String(v.ownerShop).toLowerCase() === normalizedShop));
  const vendors = storeSetting?.vendorConfig
    ? resolveScopedVendorsForShop(rawVendors, storeSetting.vendorConfig, normalizedShop)
    : rawVendors;

  const vendorIds = vendors.map((v) => v.id);
  if (!vendorIds.length) {
    const emptyRes = { diamonds: [], totalCount: 0, page: safePage, pageSize: safeLimit };
    if (includeFacets) {
      emptyRes.facets = applyStoreFilterVisibilityToFacets(
        enrichFacetsWithStoneConfig(
          buildCategoryFacetsFromRaw(null, stoneConfig.storefrontKey),
          null,
          stoneConfig,
        ),
        filterCfg,
      );
    }
    return emptyRes;
  }

  const limitFilter = vendors.some((v) => v.ownerShop)
    ? ownDiamondLimitFilter(vendorIds, await getOwnDiamondLimits(normalizedShop))
    : null;
  const where = {
    vendorId: { in: vendorIds },
    status: 1,
    ...(limitFilter ? { AND: [limitFilter] } : {}),
  };

  const searchClause = buildDiamondSearchClause(search);
  if (searchClause) {
    where.AND = [...(where.AND || []), searchClause];
  }

  const av = filterCfg.allowedValues || {};
  const shapeFilter = buildMultiOrExactFilter(
    shape || ((filterCfg.allowedShapes?.length ? filterCfg.allowedShapes : av.shapes)?.join(",") || ""),
  );
  if (shapeFilter) where.shape = shapeFilter;
  const cutFilter = buildMultiOrExactFilter(cut || av.cut?.join(",") || "");
  if (cutFilter) where.cut = cutFilter;
  const polishFilter = buildMultiOrExactFilter(polish || av.polish?.join(",") || "");
  if (polishFilter) where.polish = polishFilter;
  const symmFilter = buildMultiOrExactFilter(symmetry || av.symmetry?.join(",") || "");
  if (symmFilter) where.symmetry = symmFilter;
  const floFilter = buildMultiOrExactFilter(fluorescence || av.fluorescence?.join(",") || "");
  if (floFilter) where.fluorescence = floFilter;
  const gemTypeFilter = buildMultiOrExactFilter(gemType || av.gemType?.join(",") || "");
  if (gemTypeFilter) where.gemType = gemTypeFilter;
  const intensityFilter = buildMultiOrExactFilter(intensity || av.intensity?.join(",") || "");
  if (intensityFilter) where.intensity = intensityFilter;
  const treatmentFilter = buildMultiOrExactFilter(treatment || av.treatment?.join(",") || "");
  if (treatmentFilter) where.treatment = treatmentFilter;
  const shippingDaysByVendor = normalizeVendorConfig(
    storeSetting?.vendorConfig,
  ).shippingDaysByVendor;
  const effectiveMaxDeliveryDays =
    quickShip === true || quickShip === "true" || quickShip === "1"
      ? filterCfg.maxDeliveryDays
        ? Math.min(4, filterCfg.maxDeliveryDays)
        : 4
      : filterCfg.maxDeliveryDays;
  if (effectiveMaxDeliveryDays != null) {
    const eligibleVendorIds = vendorIds.filter((vid) => {
      const days = shippingDaysByVendor[String(vid)] ?? DEFAULT_SHIPPING_DAYS;
      return days <= effectiveMaxDeliveryDays;
    });
    const deliveryClauses = [{ maxDeliveryDays: { lte: effectiveMaxDeliveryDays } }];
    if (eligibleVendorIds.length) {
      deliveryClauses.push({
        AND: [
          { OR: [{ maxDeliveryDays: null }, { maxDeliveryDays: { isSet: false } }] },
          { vendorId: { in: eligibleVendorIds } },
        ],
      });
    }
    where.AND = [...(where.AND || []), { OR: deliveryClauses }];
  }
  if (hasVideo === true || hasVideo === "true" || hasVideo === "1") {
    // Only stones with a usable 360° video URL.
    where.AND = [...(where.AND || []), { video: { not: null } }, { NOT: { video: "" } }];
  }

  const colorFilter = buildColorFilter(color || av.color?.join(",") || "");
  if (colorFilter) {
    if (colorFilter.OR) {
      where.AND = [...(where.AND || []), { OR: colorFilter.OR }];
    } else {
      where.color = colorFilter;
    }
  }
  const clarityFilter = buildMultiOrExactFilter(clarity || av.clarity?.join(",") || "");
  if (clarityFilter) where.clarity = clarityFilter;
  const certFilter = buildCertificateFilter(
    certificate ||
      ((filterCfg.allowedCertificates?.length
        ? filterCfg.allowedCertificates
        : av.certificate)?.join(",") || ""),
  );
  if (certFilter) {
    if (certFilter.OR) {
      where.AND = [...(where.AND || []), { OR: certFilter.OR }];
    } else {
      where.certificate = certFilter;
    }
  }

  const clampMin = (reqMin, cfgMin) =>
    cfgMin && reqMin > 0 ? Math.max(cfgMin, reqMin) : cfgMin || reqMin;
  const clampMax = (reqMax, cfgMax) =>
    cfgMax && reqMax > 0 ? Math.min(cfgMax, reqMax) : cfgMax || reqMax;

  applyNumericRange(where, "carats", clampMin(minCarat, filterCfg.minCarat), clampMax(maxCarat, filterCfg.maxCarat));
  applyNumericRange(where, "table", clampMin(minTable, filterCfg.minTable), clampMax(maxTable, filterCfg.maxTable));
  applyNumericRange(where, "depth", clampMin(minDepth, filterCfg.minDepth), clampMax(maxDepth, filterCfg.maxDepth));
  applyNumericRange(where, "lwRatio", clampMin(minLwRatio, filterCfg.minLwRatio), clampMax(maxLwRatio, filterCfg.maxLwRatio));

  const effectiveSort = sort || filterCfg.defaultSort || "price_asc";
  const [sortField, sortDirection] =
    {
      price_desc: ["price", "desc"],
      carat_desc: ["carats", "desc"],
      carat_asc: ["carats", "asc"],
      newest: ["updatedAt", "desc"],
    }[effectiveSort] || ["price", "asc"];

  // Shoppers filter and sort by the price they see, not the supplier's price.
  const retailMin = Number(clampMin(minPrice, filterCfg.minPrice)) || 0;
  const retailMax = Number(clampMax(maxPrice, filterCfg.maxPrice)) || 0;
  const retailQuery = buildRetailPriceQuery(storeSetting?.pricingConfig, {
    vendorIds,
    defaultStoneKey: stoneConfig.stoneKey,
  });
  const hasPriceFilter = retailMin > 0 || retailMax > 0;
  const needsRetailPage =
    !retailQuery.supplierRange && (hasPriceFilter || sortField === "price");
  if (hasPriceFilter && retailQuery.supplierRange) {
    where.price = retailQuery.supplierRange(retailMin, retailMax);
  }

  const loadRows = ({ where: rowWhere, ...paging }) =>
    prisma.diamond.findMany({
      where: rowWhere,
      ...paging,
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
    });
  const loadPage = async () => {
    const skip = (safePage - 1) * safeLimit;
    if (!needsRetailPage) {
      return Promise.all([
        loadRows({
          where,
          orderBy: [{ [sortField]: sortDirection }, { id: sortDirection }],
          skip,
          take: safeLimit,
        }),
        prisma.diamond.count({ where }),
      ]);
    }
    const retailPage = await findRetailPage({
      where,
      retailPrice: retailQuery.expr,
      min: retailMin,
      max: retailMax,
      sortField,
      sortDirection,
      skip,
      take: safeLimit,
    });
    const found = retailPage.ids.length
      ? await loadRows({ where: { id: { in: retailPage.ids } } })
      : [];
    const rowById = new Map(found.map((row) => [row.id, row]));
    return [retailPage.ids.map((id) => rowById.get(id)).filter(Boolean), retailPage.totalCount];
  };

  const [[rows, totalCount], facets] = await Promise.all([
    loadPage(),
    includeFacets
      ? getCategoryFacetsCached({
          vendorIds,
          pageType: stoneConfig.storefrontKey,
          stoneConfig,
          shop: normalizedShop,
          filterConfig: filterCfg,
          pricingConfig: storeSetting?.pricingConfig,
          limitFilter,
        })
      : Promise.resolve(undefined),
  ]);

  const vendorById = new Map(vendors.map((v) => [v.id, v]));
  const diamonds = rows.map((row) => {
    const vendor = vendorById.get(row.vendorId);
    const rowConfig = row.stoneKey
      ? resolveStoneType(row.stoneKey, stoneTypes)
      : stoneConfig;
    const baseStone = {
      ...row,
      stoneKey: row.stoneKey || rowConfig.stoneKey,
      category: vendor?.category ?? rowConfig.displayName,
      isSample: Boolean(vendor?.sample),
      deliveryDays: resolveEffectiveDeliveryDays(row, shippingDaysByVendor),
      title: diamondTitle({ ...row, vendor }, rowConfig),
    };
    return storeSetting?.pricingConfig
      ? applyStorePricing(baseStone, storeSetting.pricingConfig)
      : baseStone;
  });

  const response = { diamonds, totalCount, page: safePage, pageSize: safeLimit };
  if (includeFacets) response.facets = facets;
  return response;
}

/** Vendors among `vendorIds` whose stones this store may sell, keyed by id. */
async function getStoreVendorsById(vendorIds, storeSetting) {
  const ids = [...new Set(vendorIds.filter(Boolean))];
  if (!ids.length) return new Map();
  const supportsOwnerShop = hasVendorField("ownerShop");
  const fetched = await prisma.vendor.findMany({
    where: { id: { in: ids }, enabled: true },
    select: {
      id: true,
      name: true,
      category: true,
      stoneKey: true,
      enabled: true,
      defaultOff: true,
      ...(supportsOwnerShop ? { ownerShop: true } : {}),
    },
  });
  const vendors = supportsOwnerShop ? fetched : await attachVendorOwnerShops(fetched);
  return new Map(
    resolveScopedVendorsForShop(vendors, storeSetting.vendorConfig, storeSetting.shop).map(
      (v) => [v.id, v],
    ),
  );
}

/**
 * Fetches one active stone as a store sells it: the store's markup is applied,
 * and stones from vendors the store can't sell return `null`.
 * `storeSetting` is required so a supplier price can't be returned by accident.
 */
export async function getStoreDiamondById(id, storeSetting) {
  if (!id || !OBJECT_ID.test(id) || !storeSetting?.shop) return null;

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
  const vendor = (await getStoreVendorsById([row.vendorId], storeSetting)).get(row.vendorId);
  if (!vendor) return null;
  if (
    vendor.ownerShop &&
    !isWithinOwnDiamondLimits(row, await getOwnDiamondLimits(storeSetting.shop))
  ) {
    return null;
  }

  const resolvedKey = row.stoneKey || resolveStoneKeyFromVendor(vendor, stoneTypes);
  const stoneConfig = resolveStoneType(resolvedKey, stoneTypes);
  const shippingDaysByVendor = normalizeVendorConfig(
    storeSetting?.vendorConfig,
  ).shippingDaysByVendor;

  return applyStorePricing(
    {
      ...row,
      stoneKey: resolvedKey,
      category: vendor.category ?? stoneConfig.displayName,
      detailMode: stoneConfig.detailMode,
      deliveryDays: resolveEffectiveDeliveryDays(row, shippingDaysByVendor),
      title: diamondTitle({ ...row, vendor }, stoneConfig),
    },
    storeSetting.pricingConfig,
  );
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

/**
 * Returns anonymized recently added/paired diamonds for a shop based on real
 * `ShopifyDiamondMap` records (zero customer PII).
 */
export async function getRecentShopperDiamonds({ storeSetting, excludeId, limit = 4 } = {}) {
  if (!storeSetting?.shop) return [];
  const safeLimit = Math.min(Math.max(1, Number(limit) || 4), 8);
  const maps = await prisma.shopifyDiamondMap.findMany({
    where: { shop: storeSetting.shop },
    orderBy: { updatedAt: "desc" },
    take: safeLimit * 3,
    select: {
      diamondId: true,
      ringMappingId: true,
      updatedAt: true,
    },
  });

  const ex = excludeId ? String(excludeId).trim() : "";
  const seen = new Set();
  const orderedMaps = [];
  for (const m of maps) {
    const did = m.diamondId ? String(m.diamondId) : "";
    if (!did || did === ex || seen.has(did) || !OBJECT_ID.test(did)) continue;
    seen.add(did);
    orderedMaps.push(m);
    if (orderedMaps.length >= safeLimit * 2) break;
  }
  if (!orderedMaps.length) return [];

  const [rows, stoneTypes] = await Promise.all([
    prisma.diamond.findMany({
      where: {
        id: { in: orderedMaps.map((m) => m.diamondId) },
        status: 1,
      },
      select: {
        id: true,
        vendorId: true,
        stoneKey: true,
        shape: true,
        carats: true,
        color: true,
        clarity: true,
        cut: true,
        price: true,
        image: true,
        video: true,
        certificate: true,
      },
    }),
    getStoneTypes({ includeInactive: true }),
  ]);

  const vendorsById = await getStoreVendorsById(
    rows.map((r) => r.vendorId),
    storeSetting,
  );
  const limits = [...vendorsById.values()].some((v) => v.ownerShop)
    ? await getOwnDiamondLimits(storeSetting.shop)
    : new Map();
  const byId = new Map(
    rows
      .filter((r) => vendorsById.has(r.vendorId) && isWithinOwnDiamondLimits(r, limits))
      .map((r) => {
        const stoneKey =
          r.stoneKey || resolveStoneKeyFromVendor(vendorsById.get(r.vendorId), stoneTypes);
        return [String(r.id), applyStorePricing({ ...r, stoneKey }, storeSetting.pricingConfig)];
      }),
  );
  const out = [];
  for (const m of orderedMaps) {
    const d = byId.get(String(m.diamondId));
    if (!d) continue;
    const stoneConfig = resolveStoneType(d.stoneKey || "natural", stoneTypes);
    out.push({
      id: d.id,
      shape: d.shape,
      carats: d.carats,
      color: d.color,
      clarity: d.clarity,
      cut: d.cut,
      price: d.price,
      image: d.image,
      video: d.video,
      report: d.certificate,
      title: diamondTitle(d, stoneConfig),
      pairedWithRing: Boolean(m.ringMappingId),
      activityAt: m.updatedAt,
    });
    if (out.length >= safeLimit) break;
  }
  return out;
}
