import { getStoreDiamondById, getRecentShopperDiamonds, queryDiamonds } from "../data/diamonds.js";
import { getInstalledStoreSetting } from "../data/store-setting.js";
import { resolveStoneType } from "../lib/stone-types.js";
import { resolveFilterConfigForCategory } from "../lib/store-config.js";
import { getStoneTypes } from "../stone-types.server.js";

const HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Cache-Control": "public, max-age=30, stale-while-revalidate=60",
};

function json(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: HEADERS });
}

const VALID_PAGE_TYPES = new Set([
  "natural",
  "lab",
  "gemstones",
  "colored",
  "naturalColored",
]);

function normalizePageType(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const lower = trimmed.toLowerCase();
  if (lower === "naturalcolored") return "naturalColored";
  if (lower === "gemstone") return "gemstones";
  return lower;
}

export async function loader({ request }) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: HEADERS });
  }

  const params = new URL(request.url).searchParams;
  const id = (params.get("id") || "").trim();
  const mode = (params.get("mode") || "").trim();

  const shop = (params.get("shop") || "").trim();

  try {
    // Prices depend on the store's markup, so nothing is returned without a store.
    const storeSetting = await getInstalledStoreSetting(shop);
    if (!storeSetting) {
      return json(
        { ok: false, error: "Unknown store.", diamonds: [], totalCount: 0 },
        shop ? 404 : 400,
      );
    }

    if (mode === "recentActivity") {
      const excludeId = (params.get("excludeId") || "").trim();
      const diamonds = await getRecentShopperDiamonds({ storeSetting, excludeId, limit: 4 });
      return json({ ok: true, diamonds });
    }
    if (id) {
      const diamond = await getStoreDiamondById(id, storeSetting);
      if (!diamond) return json({ ok: false, error: "Diamond not found" }, 404);
      return json({ ok: true, diamond });
    }

    const pageType = normalizePageType(params.get("type"));
    const includeFacets = params.get("includeFacets") === "1" || params.get("facets") === "1";

    const stoneTypes = await getStoneTypes({ includeInactive: true });
    const stoneCfg = resolveStoneType(pageType || "natural", stoneTypes);
    const storefrontMeta = {
      enabledCategories: storeSetting.enabledCategories,
      filterConfig: resolveFilterConfigForCategory(
        storeSetting.filterConfig,
        stoneCfg.stoneKey,
        stoneTypes,
      ),
      pages: Object.fromEntries(
        Object.entries(storeSetting.pages || {}).map(([k, v]) => [k, v?.url || ""]),
      ),
    };

    if (pageType && VALID_PAGE_TYPES.has(pageType)) {
      if (storeSetting.enabledCategories?.[pageType] === false) {
        return json({
          ok: true,
          diamonds: [],
          totalCount: 0,
          disabled: true,
          ...(includeFacets ? { storefrontMeta } : {}),
        });
      }
    }

    const result = await queryDiamonds({
      shop: storeSetting.shop,
      storeSetting,
      pageType,
      category: (params.get("category") || "").trim(),
      search: (params.get("search") || params.get("q") || "").trim(),
      shape: (params.get("shape") || "").trim(),
      cut: (params.get("cut") || "").trim(),
      polish: (params.get("polish") || "").trim(),
      symmetry: (params.get("symmetry") || "").trim(),
      fluorescence: (params.get("fluorescence") || "").trim(),
      color: (params.get("color") || "").trim(),
      clarity: (params.get("clarity") || "").trim(),
      certificate: (params.get("certificate") || "").trim(),
      gemType: (params.get("gemType") || "").trim(),
      intensity: (params.get("intensity") || "").trim(),
      treatment: (params.get("treatment") || "").trim(),
      quickShip: params.get("quickShip") === "true" || params.get("quickShip") === "1",
      hasVideo: params.get("hasVideo") === "true" || params.get("hasVideo") === "1",
      minPrice: Number(params.get("minPrice")) || 0,
      maxPrice: Number(params.get("maxPrice")) || 0,
      minCarat: Number(params.get("minCarat")) || 0,
      maxCarat: Number(params.get("maxCarat")) || 0,
      minTable: Number(params.get("minTable")) || 0,
      maxTable: Number(params.get("maxTable")) || 0,
      minDepth: Number(params.get("minDepth")) || 0,
      maxDepth: Number(params.get("maxDepth")) || 0,
      minLwRatio: Number(params.get("minLwRatio")) || 0,
      maxLwRatio: Number(params.get("maxLwRatio")) || 0,
      sort: (params.get("sort") || "price_asc").trim(),
      page: Number(params.get("page")) || 1,
      pageSize: Number(params.get("limit")) || 12,
      includeFacets,
    });

    return json({
      ok: true,
      ...result,
      ...(includeFacets ? { storefrontMeta } : {}),
    });
  } catch (error) {
    console.error("[api.diamonds] Failed to load diamonds:", error);
    return json({ ok: false, error: "Unable to load diamonds", diamonds: [], totalCount: 0 }, 500);
  }
}
