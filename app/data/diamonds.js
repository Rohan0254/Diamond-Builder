import prisma from "../db.server.js";
import { diamondTitle } from "../features/diamonds/diamond-title.js";
import { buildCategoryFacetsFromRaw } from "../lib/stone-filter-config.js";

const OBJECT_ID = /^[a-f\d]{24}$/i;
const FACETS_TTL_MS = 30_000;
const facetsCache = new Map();

export const PAGE_TYPE_CATEGORIES = Object.freeze({
  natural: ["Natural"],
  lab: ["Lab Grown Natural", "Lab Grown Colored"],
  gemstone: ["Gemstones"],
  gemstones: ["Gemstones"],
  colored: ["Colored Diamonds"],
  naturalColored: ["Natural Colored Diamonds"],
  naturalcolored: ["Natural Colored Diamonds"],
});

function resolveCategories({ pageType, category }) {
  if (pageType && PAGE_TYPE_CATEGORIES[pageType]) {
    return PAGE_TYPE_CATEGORIES[pageType];
  }
  if (category) return [category];
  return PAGE_TYPE_CATEGORIES.natural;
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
      OR: parts.map((part) => ({ colore: { contains: part, mode: "insensitive" } })),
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

async function getCategoryFacetsCached({ vendorIds, pageType }) {
  const key = `${pageType || "natural"}:${vendorIds.join(",")}`;
  const now = Date.now();
  const cached = facetsCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value;
  }

  try {
    const validIds = vendorIds.filter((id) => OBJECT_ID.test(id));
    if (!validIds.length) {
      return buildCategoryFacetsFromRaw(null, pageType);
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
            colors: { $addToSet: "$colore" },
            clarities: { $addToSet: "$clarity" },
            cuts: { $addToSet: "$cut" },
            polishes: { $addToSet: "$pol" },
            symmetries: { $addToSet: "$symm" },
            fluorescences: { $addToSet: "$flo" },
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

    const facets = buildCategoryFacetsFromRaw(normalizedRaw, pageType);
    if (facetsCache.size > 16) facetsCache.clear();
    facetsCache.set(key, { value: facets, expiresAt: now + FACETS_TTL_MS });
    return facets;
  } catch (err) {
    console.error("[diamonds] Failed to compute DB facets:", err);
    return buildCategoryFacetsFromRaw(null, pageType);
  }
}

/**
 * Bounded, indexed diamond query shared by `/api/diamonds` and `/embed/diamonds`.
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
  sort = "price_asc",
  page = 1,
  pageSize = 12,
  includeFacets = false,
} = {}) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(24, Math.max(1, Number(pageSize) || 12));
  const categories = resolveCategories({ pageType, category });

  const vendors = await prisma.vendor.findMany({
    where: { category: { in: categories }, enabled: true },
    select: { id: true, name: true, category: true },
    take: 200,
  });

  const vendorIds = vendors.map((v) => v.id);
  if (!vendorIds.length) {
    const emptyRes = { diamonds: [], totalCount: 0, page: safePage, pageSize: safeLimit };
    if (includeFacets) emptyRes.facets = buildCategoryFacetsFromRaw(null, pageType);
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
  if (polishFilter) where.pol = polishFilter;
  const symmFilter = buildMultiOrExactFilter(symmetry);
  if (symmFilter) where.symm = symmFilter;
  const floFilter = buildMultiOrExactFilter(fluorescence);
  if (floFilter) where.flo = floFilter;
  const colorFilter = buildColorFilter(color);
  if (colorFilter) {
    if (colorFilter.OR) {
      where.AND = [...(where.AND || []), { OR: colorFilter.OR }];
    } else {
      where.colore = colorFilter;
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
        ReportNo: true,
        shape: true,
        carats: true,
        colore: true,
        clarity: true,
        cut: true,
        pol: true,
        symm: true,
        flo: true,
        price: true,
        certificate: true,
        image: true,
        video: true,
        pdf: true,
        measurement: true,
        lwRatio: true,
        depth: true,
        table: true,
      },
    }),
    prisma.diamond.count({ where }),
    includeFacets ? getCategoryFacetsCached({ vendorIds, pageType }) : Promise.resolve(undefined),
  ]);

  const vendorById = new Map(vendors.map((v) => [v.id, v]));
  const diamonds = rows.map((row) => {
    const vendor = vendorById.get(row.vendorId);
    return {
      ...row,
      category: vendor?.category ?? categories[0],
      title: diamondTitle({ ...row, vendor }),
    };
  });

  const response = { diamonds, totalCount, page: safePage, pageSize: safeLimit };
  if (includeFacets) response.facets = facets;
  return response;
}

/** Fetches a single active diamond by Mongo ObjectId. */
export async function getDiamondById(id) {
  if (!id || !OBJECT_ID.test(id)) return null;

  const row = await prisma.diamond.findFirst({
    where: { id, status: 1 },
    select: {
      id: true,
      vendorId: true,
      stockId: true,
      ReportNo: true,
      shape: true,
      carats: true,
      colore: true,
      clarity: true,
      cut: true,
      pol: true,
      symm: true,
      flo: true,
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
      video: true,
      image: true,
      pdf: true,
      mineOfOrigin: true,
      maxDeliveryDays: true,
    },
  });

  if (!row) return null;
  const vendor = await prisma.vendor.findUnique({
    where: { id: row.vendorId },
    select: { id: true, name: true, category: true },
  });

  return {
    ...row,
    category: vendor?.category ?? "Natural",
    title: diamondTitle({ ...row, vendor }),
  };
}

/** Fast summary counts per variety for the Merchant Dashboard. */
export async function getDiamondSummaryCounts() {
  const vendors = await prisma.vendor.findMany({
    where: { enabled: true },
    select: { category: true, diamondCount: true },
    take: 250,
  });

  const totals = {
    natural: 0,
    lab: 0,
    gemstones: 0,
    colored: 0,
    naturalColored: 0,
    all: 0,
  };
  for (const v of vendors) {
    const n = Number(v.diamondCount) || 0;
    totals.all += n;
    if (v.category === "Natural") totals.natural += n;
    else if (v.category === "Lab Grown Natural" || v.category === "Lab Grown Colored") totals.lab += n;
    else if (v.category === "Gemstones") totals.gemstones += n;
    else if (v.category === "Colored Diamonds") totals.colored += n;
    else if (v.category === "Natural Colored Diamonds") totals.naturalColored += n;
  }
  return totals;
}
