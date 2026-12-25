import { useEffect, useMemo, useRef, useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { SaveBar, useAppBridge } from "@shopify/app-bridge-react";
import { InfoIconButton } from "../components/InfoIconButton.jsx";
import prisma from "../db.server.js";
import { authenticate } from "../shopify.server.js";
import {
  clearCategoryFacetsCache,
  getCategoryFacetsCached,
} from "../data/diamonds.js";
import { getStoreEntitlements } from "../data/own-diamond-limits.js";
import {
  attachVendorOwnerShops,
  getStoreSetting,
  hasVendorField,
  updateMerchantStoneCenterConfig,
  writeVendorOwnerShop,
} from "../data/store-setting.js";
import {
  ALLOWED_STORE_SORTS,
  BRACKET_MODES,
  COMPARE_AT_MODES,
  FORMULA_MODES,
  MARKUP_PRESETS,
  ROUND_OFF_MODES,
  buildStoreFilterCatalog,
  evaluatePricingBreakdown,
  isVendorMarkupEligible,
  normalizeFilterConfig,
  normalizePricingConfig,
  normalizeVendorConfig,
  resolveScopedVendorsForShop,
} from "../lib/store-config.js";
import {
  CLARITY_GRADES,
  COMMON_SHAPES,
  EXTRA_SHAPES_ORDER,
  FANCY_COLOR_HUES,
  FLUORESCENCE_GRADES,
  GEMSTONE_COLOR_HUES,
  QUALITY_GRADES,
  STANDARD_CERTIFICATES,
  WHITE_COLOR_GRADES,
} from "../lib/stone-filter-config.js";
import {
  generateSampleCsvForStoneType,
  resolveStoneType,
} from "../lib/stone-types.js";
import { getStoneTypes } from "../stone-types.server.js";
import {
  executeVendorImport,
  previewVendorCsvImport,
} from "../vendor-import.server.js";

const OBJECT_ID = /^[a-f\d]{24}$/i;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function loadScopedStoreVendors(shop) {
  const domain = String(shop || "").trim().toLowerCase();
  const supportsOwnerShop = hasVendorField("ownerShop");
  const rawVendors = await prisma.vendor.findMany({
    where: { enabled: true },
    orderBy: [{ sample: "desc" }, { name: "asc" }, { stoneKey: "asc" }],
    select: {
      id: true,
      name: true,
      vendorCode: true,
      stoneKey: true,
      category: true,
      diamondCount: true,
      feedUrl: true,
      feedType: true,
      enabled: true,
      sample: true,
      lastImportAt: true,
      ...(supportsOwnerShop ? { ownerShop: true } : {}),
    },
    take: 250,
  });
  const hydrated = supportsOwnerShop
    ? rawVendors
    : await attachVendorOwnerShops(rawVendors);
  return hydrated.filter(
    (v) => !v.ownerShop || String(v.ownerShop).toLowerCase() === domain,
  );
}

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const sampleStoneKey = url.searchParams.get("downloadSample");
  const stoneTypes = await getStoneTypes({ includeInactive: false });

  if (sampleStoneKey) {
    const cfg = resolveStoneType(sampleStoneKey, stoneTypes);
    const csv = generateSampleCsvForStoneType(cfg);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${cfg.stoneKey}-sample.csv"`,
      },
    });
  }

  const [setting, vendors, entitlements] = await Promise.all([
    getStoreSetting(session.shop),
    loadScopedStoreVendors(session.shop),
    getStoreEntitlements(session.shop.toLowerCase()),
  ]);

  const activeVendors = resolveScopedVendorsForShop(
    vendors,
    setting.vendorConfig,
    session.shop,
  );
  const activeIdSet = new Set(activeVendors.map((v) => v.id));

  const liveFacetsEntries = await Promise.all(
    stoneTypes.map(async (st) => {
      const catVendorIds = activeVendors
        .filter((v) => {
          const vk = v.stoneKey || resolveStoneType(v.category, stoneTypes).stoneKey;
          return vk === st.stoneKey;
        })
        .map((v) => v.id);
      const facets = await getCategoryFacetsCached({
        vendorIds: catVendorIds,
        pageType: st.storefrontKey || st.stoneKey,
        stoneConfig: st,
        shop: session.shop,
        filterConfig: null,
        pricingConfig: setting.pricingConfig,
      });
      return [st.stoneKey, facets];
    }),
  );
  const liveFacetsByCategory = Object.fromEntries(liveFacetsEntries);

  return {
    shop: session.shop,
    stoneTypes: stoneTypes.map((st) => ({
      stoneKey: st.stoneKey,
      displayName: st.displayName,
    })),
    vendors: vendors.map((v) => ({
      id: v.id,
      name: v.name,
      vendorCode: v.vendorCode,
      stoneKey: v.stoneKey || resolveStoneType(v.category, stoneTypes).stoneKey,
      category: v.category,
      diamondCount: v.diamondCount || 0,
      hasFeedUrl: Boolean(v.feedUrl),
      sample: Boolean(v.sample),
      isPrivate: Boolean(v.ownerShop),
      lastImportAt: v.lastImportAt ? v.lastImportAt.toISOString() : null,
      storeActive: activeIdSet.has(v.id),
    })),
    vendorConfig: setting.vendorConfig,
    pricingConfig: setting.pricingConfig,
    filterConfig: setting.filterConfig,
    filterCatalog: buildStoreFilterCatalog(stoneTypes),
    liveFacetsByCategory,
    ownDiamondPlan: {
      percent: entitlements.ownInventoryPercent ?? 100,
      max: entitlements.ownInventoryMax ?? null,
      uploadLimitMb: entitlements.uploadLimitMb ?? null,
    },
  };
};

/** Import errors worth showing; database errors are long dumps, so those stay in the log. */
function importErrorMessage(error) {
  console.error("[stone-center] CSV import failed:", error);
  const message = String(error?.message || "").trim();
  return message && message.length < 200 && !message.includes("\n")
    ? message
    : "The CSV couldn't be imported. Please try again or contact support.";
}

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") || "");
  const domain = session.shop.toLowerCase();

  if (intent === "save_filters") {
    let rawFilter = {};
    const filterJson = form.get("filterJson");
    if (filterJson) {
      try {
        rawFilter = JSON.parse(String(filterJson));
      } catch {
        return json({ ok: false, error: "Invalid filter configuration." }, 400);
      }
    }
    const stoneTypes = await getStoneTypes({ includeInactive: false });
    const filterConfig = normalizeFilterConfig(rawFilter, stoneTypes);
    const saved = await updateMerchantStoneCenterConfig({
      admin,
      shop: session.shop,
      filterConfig,
    });
    clearCategoryFacetsCache();
    return json({
      ok: true,
      intent,
      message: "Storefront filter & shape icon settings saved.",
      filterConfig: saved.filterConfig,
    });
  }

  if (intent === "save_pricing") {
    let rawPricing = {
      marginPercent: form.get("marginPercent"),
      roundoff: form.get("roundoff"),
    };
    const pricingJson = form.get("pricingJson");
    if (pricingJson) {
      try {
        rawPricing = JSON.parse(String(pricingJson));
      } catch {
        return json({ ok: false, error: "Invalid pricing configuration." }, 400);
      }
    }
    const pricingConfig = normalizePricingConfig(rawPricing);
    const saved = await updateMerchantStoneCenterConfig({
      admin,
      shop: session.shop,
      pricingConfig,
    });
    return json({
      ok: true,
      intent,
      message: "Markup & rounding settings saved.",
      pricingConfig: saved.pricingConfig,
    });
  }

  if (intent === "toggle_vendor") {
    const vendorId = String(form.get("vendorId") || "").trim();
    const enable = form.get("enable") === "true";
    if (!OBJECT_ID.test(vendorId)) {
      return json({ ok: false, error: "Invalid vendor ID." }, 400);
    }

    const [setting, vendors] = await Promise.all([
      getStoreSetting(session.shop),
      loadScopedStoreVendors(session.shop),
    ]);
    const currentActive = resolveScopedVendorsForShop(
      vendors,
      setting.vendorConfig,
      session.shop,
    );
    const nextSet = new Set(currentActive.map((v) => v.id));
    if (enable) nextSet.add(vendorId);
    else nextSet.delete(vendorId);

    const enabledVendorIds = [...nextSet];
    const disabledVendorIds = vendors
      .map((v) => v.id)
      .filter((id) => !nextSet.has(id));

    await updateMerchantStoneCenterConfig({
      admin,
      shop: session.shop,
      vendorConfig: normalizeVendorConfig({
        mode: "custom",
        enabledVendorIds,
        disabledVendorIds,
      }),
    });
    clearCategoryFacetsCache();

    return json({
      ok: true,
      intent,
      message: enable ? "Vendor enabled for your store." : "Vendor paused for your store.",
    });
  }

  if (intent === "toggle_sample") {
    const enable = form.get("enable") === "true";
    const [setting, vendors] = await Promise.all([
      getStoreSetting(session.shop),
      loadScopedStoreVendors(session.shop),
    ]);
    const currentActive = resolveScopedVendorsForShop(
      vendors,
      setting.vendorConfig,
      session.shop,
    );
    const nextSet = new Set(currentActive.map((v) => v.id));
    for (const v of vendors) {
      if (v.sample) {
        if (enable) nextSet.add(v.id);
        else nextSet.delete(v.id);
      }
    }
    await updateMerchantStoneCenterConfig({
      admin,
      shop: session.shop,
      vendorConfig: normalizeVendorConfig({
        mode: "custom",
        enabledVendorIds: [...nextSet],
        disabledVendorIds: vendors.map((v) => v.id).filter((id) => !nextSet.has(id)),
      }),
    });
    clearCategoryFacetsCache();
    return json({
      ok: true,
      intent,
      message: enable ? "Sample diamonds enabled." : "Sample diamonds paused.",
    });
  }

  if (intent === "preview_csv" || intent === "import_csv") {
    const name = String(form.get("name") || "").trim() || "My Store Inventory";
    const stoneKeyInput = String(form.get("stoneKey") || "natural").trim();
    const feedUrl = String(form.get("feedUrl") || "").trim();
    let csvText = String(form.get("csvText") || "");
    const fileName = String(form.get("fileName") || "").trim() || null;

    if (!csvText.trim() && feedUrl) {
      try {
        const res = await fetch(feedUrl);
        if (!res.ok) {
          return json(
            { ok: false, error: `Could not fetch CSV URL (HTTP ${res.status}).` },
            400,
          );
        }
        csvText = await res.text();
      } catch (err) {
        return json(
          { ok: false, error: err?.message || "Failed to download CSV URL." },
          400,
        );
      }
    }

    if (!csvText.trim()) {
      return json(
        { ok: false, error: "Upload a CSV file or provide a valid CSV URL first." },
        400,
      );
    }

    const { uploadLimitMb } = await getStoreEntitlements(domain);
    if (uploadLimitMb && new TextEncoder().encode(csvText).length > uploadLimitMb * 1024 * 1024) {
      return json(
        { ok: false, error: `This CSV is larger than ${uploadLimitMb} MB. Split it into smaller files.` },
        400,
      );
    }

    const stoneTypes = await getStoneTypes({ includeInactive: true });
    const stoneConfig = resolveStoneType(stoneKeyInput, stoneTypes);

    if (intent === "preview_csv") {
      const preview = await previewVendorCsvImport({
        stoneKey: stoneConfig.stoneKey,
        csvText,
        mode: "full_sync",
      });
      return json({ ok: true, intent, preview });
    }

    const codeBase = name
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 14) || "CUSTOM";
    const vendorCode = `${codeBase}-${Date.now().toString(36).toUpperCase()}`;
    const supportsOwnerShop = hasVendorField("ownerShop");

    const created = await prisma.vendor.create({
      data: {
        name,
        vendorCode,
        stoneKey: stoneConfig.stoneKey,
        category: stoneConfig.displayName,
        feedUrl: feedUrl || "",
        feedType: "Private CSV",
        enabled: true,
        sample: false,
        ...(supportsOwnerShop ? { ownerShop: domain } : {}),
      },
      select: { id: true },
    });
    if (!supportsOwnerShop) {
      await writeVendorOwnerShop(created.id, domain);
    }

    let importResult;
    try {
      importResult = await executeVendorImport({
        vendorId: created.id,
        mode: "full_sync",
        source: feedUrl && !fileName ? "url" : "upload",
        csvText,
        fileName,
      });
    } catch (error) {
      // Don't leave an empty feed behind when its first import fails.
      await prisma.diamond.deleteMany({ where: { vendorId: created.id } });
      await prisma.vendor.delete({ where: { id: created.id } });
      return json({ ok: false, error: importErrorMessage(error) }, 400);
    }

    const [setting, vendors] = await Promise.all([
      getStoreSetting(session.shop),
      loadScopedStoreVendors(session.shop),
    ]);
    const currentActive = resolveScopedVendorsForShop(
      vendors,
      setting.vendorConfig,
      session.shop,
    );
    const nextSet = new Set(currentActive.map((v) => v.id));
    nextSet.add(created.id);

    await updateMerchantStoneCenterConfig({
      admin,
      shop: session.shop,
      vendorConfig: normalizeVendorConfig({
        mode: "custom",
        enabledVendorIds: [...nextSet],
        disabledVendorIds: vendors.map((v) => v.id).filter((id) => !nextSet.has(id)),
      }),
    });
    clearCategoryFacetsCache();

    return json({
      ok: true,
      intent,
      message: `Imported ${importResult.imported} stones into ${name}.`,
    });
  }

  if (intent === "sync_vendor") {
    const vendorId = String(form.get("vendorId") || "").trim();
    const vendors = await loadScopedStoreVendors(session.shop);
    const target = vendors.find((v) => v.id === vendorId && v.ownerShop);
    if (!target) {
      return json({ ok: false, error: "Private vendor not found." }, 404);
    }
    let res;
    try {
      res = await executeVendorImport({ vendorId, mode: "full_sync", source: "url" });
    } catch (error) {
      return json({ ok: false, error: importErrorMessage(error) }, 400);
    }
    return json({
      ok: true,
      intent,
      message: `Synced ${res.imported} stones for ${target.name}.`,
    });
  }

  if (intent === "delete_vendor") {
    const vendorId = String(form.get("vendorId") || "").trim();
    const vendors = await loadScopedStoreVendors(session.shop);
    const target = vendors.find((v) => v.id === vendorId && v.ownerShop);
    if (!target) {
      return json({ ok: false, error: "Only private store feeds can be deleted." }, 403);
    }
    await prisma.diamond.deleteMany({ where: { vendorId } });
    await prisma.vendor.delete({ where: { id: vendorId } });

    const setting = await getStoreSetting(session.shop);
    const remaining = vendors.filter((v) => v.id !== vendorId);
    const nextActive = resolveScopedVendorsForShop(
      remaining,
      setting.vendorConfig,
      session.shop,
    );
    await updateMerchantStoneCenterConfig({
      admin,
      shop: session.shop,
      vendorConfig: normalizeVendorConfig({
        mode: setting.vendorConfig?.mode || "all",
        enabledVendorIds: nextActive.map((v) => v.id),
        disabledVendorIds: remaining
          .map((v) => v.id)
          .filter((id) => !nextActive.some((a) => a.id === id)),
      }),
    });
    clearCategoryFacetsCache();
    return json({ ok: true, intent, message: `Deleted ${target.name}.` });
  }

  return json({ ok: false, error: "Unknown action." }, 400);
};

function renderRangeRow({
  keyName,
  title,
  unit = "",
  minVal,
  maxVal,
  liveRange,
  onMinChange,
  onMaxChange,
  formatVal,
}) {
  const hasLive = liveRange && liveRange.min != null && liveRange.max != null;
  const liveText = hasLive
    ? `Live: ${formatVal(Number(liveRange.min))} – ${formatVal(Number(liveRange.max))}`
    : "No live range";

  return (
    <s-grid
      key={keyName}
      gridTemplateColumns="minmax(160px, 1fr) 1fr 1fr"
      gap="small"
      alignItems="end"
    >
      <s-stack direction="block" gap="none">
        <s-text fontWeight="semibold" fontSize="small">
          {title}
        </s-text>
        <s-text color="subdued" fontSize="small">
          {liveText}
        </s-text>
      </s-stack>
      <s-text-field
        label={`Min${unit ? ` (${unit})` : ""}`}
        type="number"
        placeholder={hasLive ? formatVal(Number(liveRange.min)) : "No min"}
        value={minVal == null ? "" : String(minVal)}
        onInput={(e) => {
          const v = e.currentTarget?.value ?? e.target?.value ?? "";
          onMinChange(v ? Number(v) : null);
        }}
      />
      <s-text-field
        label={`Max${unit ? ` (${unit})` : ""}`}
        type="number"
        placeholder={hasLive ? formatVal(Number(liveRange.max)) : "No cap"}
        value={maxVal == null ? "" : String(maxVal)}
        onInput={(e) => {
          const v = e.currentTarget?.value ?? e.target?.value ?? "";
          onMaxChange(v ? Number(v) : null);
        }}
      />
    </s-grid>
  );
}

export default function StoneCenterPage() {
  const {
    ownDiamondPlan,
    stoneTypes,
    vendors,
    pricingConfig,
    filterConfig,
    filterCatalog,
    liveFacetsByCategory,
  } = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();

  const [activeCategory, setActiveCategory] = useState(stoneTypes[0]?.stoneKey);
  const [vendorSearch, setVendorSearch] = useState("");
  const [showAdvancedPricing, setShowAdvancedPricing] = useState(false);
  const addFeedModalRef = useRef(null);
  const markupModalRef = useRef(null);
  const filterModalRef = useRef(null);

  const [pricingScope, setPricingScope] = useState("default");
  const [pricingDraft, setPricingDraft] = useState(() =>
    normalizePricingConfig(pricingConfig),
  );
  const [filterDraft, setFilterDraft] = useState(() =>
    normalizeFilterConfig(filterConfig, stoneTypes),
  );
  const [selectedShapeIconKey, setSelectedShapeIconKey] = useState(COMMON_SHAPES[0]);
  const [newShapeSlug, setNewShapeSlug] = useState("");
  const [filterScope, setFilterScope] = useState("default");
  const [filterModalTab, setFilterModalTab] = useState("filters");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [selectedAttrKey, setSelectedAttrKey] = useState("shapes");
  const [newAttrLabel, setNewAttrLabel] = useState("");
  const [newAttrCol, setNewAttrCol] = useState("");
  const [newAttrType, setNewAttrType] = useState("select");
  const [newAttrValues, setNewAttrValues] = useState("");
  const [simPrice, setSimPrice] = useState("1000");
  const [simCarat, setSimCarat] = useState("1.20");

  const activeFilterRule =
    filterScope === "default"
      ? filterDraft
      : filterDraft.byCategory?.[filterScope] || {
          hiddenFilters: [],
          defaultSort: null,
          minPrice: null,
          maxPrice: null,
          minCarat: null,
          maxCarat: null,
          maxDeliveryDays: null,
        };

  const updateActiveFilterRule = (patch) => {
    if (filterScope === "default") {
      setFilterDraft((prev) => ({ ...prev, ...patch }));
      return;
    }
    setFilterDraft((prev) => ({
      ...prev,
      byCategory: {
        ...(prev.byCategory || {}),
        [filterScope]: {
          hiddenFilters: [],
          defaultSort: null,
          minPrice: null,
          maxPrice: null,
          minCarat: null,
          maxCarat: null,
          maxDeliveryDays: null,
          ...(prev.byCategory?.[filterScope] || {}),
          ...patch,
        },
      },
    }));
  };

  const openAddFeedModal = () => {
    addFeedModalRef.current?.showOverlay?.();
  };

  const openMarkupModal = (scope = "default") => {
    setPricingScope(scope);
    markupModalRef.current?.showOverlay?.();
  };

  const openFilterModal = () => {
    filterModalRef.current?.showOverlay?.();
  };

  const [feedName, setFeedName] = useState("");
  const [feedStoneKey, setFeedStoneKey] = useState(
    stoneTypes[0]?.stoneKey || "natural",
  );
  const [feedUrl, setFeedUrl] = useState("");
  const [csvText, setCsvText] = useState("");
  const [fileName, setFileName] = useState("");
  const [previewData, setPreviewData] = useState(null);

  useEffect(() => {
    setPricingDraft(normalizePricingConfig(pricingConfig));
  }, [pricingConfig]);

  useEffect(() => {
    setFilterDraft(normalizeFilterConfig(filterConfig, stoneTypes));
  }, [filterConfig, stoneTypes]);

  useEffect(() => {
    if (!fetcher.data) return;
    if (fetcher.data.intent === "preview_csv" && fetcher.data.preview) {
      setPreviewData(fetcher.data.preview);
    } else if (fetcher.data.intent === "save_pricing" && fetcher.data.ok) {
      markupModalRef.current?.hideOverlay?.();
    } else if (fetcher.data.intent === "save_filters" && fetcher.data.ok) {
      filterModalRef.current?.hideOverlay?.();
    } else if (fetcher.data.intent === "import_csv" && fetcher.data.ok) {
      addFeedModalRef.current?.hideOverlay?.();
      setFeedName("");
      setFeedUrl("");
      setCsvText("");
      setFileName("");
      setPreviewData(null);
    }
    if (fetcher.data.ok && fetcher.data.message) {
      shopify?.toast?.show?.(fetcher.data.message);
    } else if (fetcher.data.error) {
      shopify?.toast?.show?.(fetcher.data.error, { isError: true });
    }
  }, [fetcher.data, shopify]);

  const latestRef = useRef({ fetcher, pricingDraft });
  latestRef.current = { fetcher, pricingDraft };

  useEffect(() => {
    if (typeof shopify?.tools?.register !== "function") return;
    const cleanup = shopify.tools.register("configure_stone_center", (input = {}) => {
      const cur = latestRef.current;
      if (typeof input.enableSample === "boolean") {
        cur.fetcher.submit(
          { intent: "toggle_sample", enable: String(input.enableSample) },
          { method: "post" },
        );
      }
      if (input.marginPercent !== undefined || input.roundoff !== undefined) {
        const targetKey = typeof input.stoneKey === "string" ? input.stoneKey.trim() : "";
        let nextCfg;
        if (targetKey && targetKey !== "default") {
          const prevRule = cur.pricingDraft.byCategory?.[targetKey] || {};
          nextCfg = normalizePricingConfig({
            ...cur.pricingDraft,
            byCategory: {
              ...cur.pricingDraft.byCategory,
              [targetKey]: {
                ...prevRule,
                ...(input.marginPercent !== undefined
                  ? { marginPercent: Number(input.marginPercent) }
                  : {}),
                ...(input.roundoff !== undefined ? { roundoff: input.roundoff } : {}),
              },
            },
          });
        } else {
          nextCfg = normalizePricingConfig({
            ...cur.pricingDraft,
            ...(input.marginPercent !== undefined
              ? { marginPercent: Number(input.marginPercent) }
              : {}),
            ...(input.roundoff !== undefined ? { roundoff: input.roundoff } : {}),
          });
        }
        setPricingDraft(nextCfg);
        cur.fetcher.submit(
          {
            intent: "save_pricing",
            pricingJson: JSON.stringify(nextCfg),
          },
          { method: "post" },
        );
      }
      return { ok: true, updated: true };
    });
    return () => {
      if (typeof cleanup === "function") cleanup();
    };
  }, [shopify]);

  const filteredVendors = useMemo(() => {
    const q = vendorSearch.trim().toLowerCase();
    return vendors.filter((v) => {
      if (v.stoneKey !== activeCategory) return false;
      if (!q) return true;
      return (
        String(v.name || "").toLowerCase().includes(q) ||
        String(v.category || "").toLowerCase().includes(q)
      );
    });
  }, [vendors, activeCategory, vendorSearch]);

  const totalActiveStones = useMemo(
    () =>
      vendors
        .filter((v) => v.storeActive)
        .reduce((sum, v) => sum + Number(v.diamondCount || 0), 0),
    [vendors],
  );
  const activeVendorCount = useMemo(
    () => vendors.filter((v) => v.storeActive).length,
    [vendors],
  );

  const savedNormalizedPricing = useMemo(
    () => normalizePricingConfig(pricingConfig),
    [pricingConfig],
  );
  const normalizedDraftPricing = useMemo(
    () => normalizePricingConfig(pricingDraft),
    [pricingDraft],
  );
  const pricingDirty =
    JSON.stringify(normalizedDraftPricing) !== JSON.stringify(savedNormalizedPricing);

  const activeVendorScopeId = pricingScope.startsWith("vendor:")
    ? pricingScope.slice("vendor:".length)
    : null;
  const activeVendorScope = activeVendorScopeId
    ? vendors.find((v) => v.id === activeVendorScopeId) || null
    : null;

  const simBreakdown = useMemo(
    () =>
      evaluatePricingBreakdown(
        {
          stoneKey: activeVendorScope
            ? activeVendorScope.stoneKey
            : pricingScope === "default"
              ? undefined
              : pricingScope,
          vendorId: activeVendorScope?.id,
          price: Math.max(1, Number(simPrice) || 1000),
          carats: Math.max(0.01, Number(simCarat) || 1.2),
        },
        normalizedDraftPricing,
      ),
    [pricingScope, activeVendorScope, simPrice, simCarat, normalizedDraftPricing],
  );

  const activeScopeRule =
    pricingScope === "default"
      ? {
          marginPercent: pricingDraft.marginPercent ?? 0,
          roundoff: pricingDraft.roundoff || "none",
          formulaMode: pricingDraft.formulaMode || "cost_markup",
          bracketMode: pricingDraft.bracketMode || "price",
          minProfitFloor: pricingDraft.minProfitFloor ?? 0,
          compareAtMode: pricingDraft.compareAtMode || "none",
          compareAtValue: pricingDraft.compareAtValue ?? 0,
          brackets: pricingDraft.brackets || [],
        }
      : activeVendorScopeId
        ? pricingDraft.byVendor?.[activeVendorScopeId] || {
            marginPercent: "",
            roundoff: "inherit",
            formulaMode: "inherit",
            bracketMode: "price",
            minProfitFloor: "",
            compareAtMode: "inherit",
            compareAtValue: "",
            brackets: [],
          }
        : pricingDraft.byCategory?.[pricingScope] || {
            marginPercent: "",
            roundoff: "inherit",
            formulaMode: "inherit",
            bracketMode: "price",
            minProfitFloor: "",
            compareAtMode: "inherit",
            compareAtValue: "",
            brackets: [],
          };

  const updateActiveScopeRule = (patch) => {
    if (pricingScope === "default") {
      setPricingDraft((prev) => ({ ...prev, ...patch }));
      return;
    }
    const baseEmpty = {
      marginPercent: "",
      roundoff: "inherit",
      formulaMode: "inherit",
      bracketMode: "price",
      minProfitFloor: "",
      compareAtMode: "inherit",
      compareAtValue: "",
      brackets: [],
    };
    if (activeVendorScopeId) {
      setPricingDraft((prev) => ({
        ...prev,
        byVendor: {
          ...(prev.byVendor || {}),
          [activeVendorScopeId]: {
            ...baseEmpty,
            ...(prev.byVendor?.[activeVendorScopeId] || {}),
            ...patch,
          },
        },
      }));
      return;
    }
    setPricingDraft((prev) => ({
      ...prev,
      byCategory: {
        ...(prev.byCategory || {}),
        [pricingScope]: {
          ...baseEmpty,
          ...(prev.byCategory?.[pricingScope] || {}),
          ...patch,
        },
      },
    }));
  };

  const isBusy = fetcher.state !== "idle";

  const handleCsvFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { uploadLimitMb } = ownDiamondPlan;
    if (uploadLimitMb && file.size > uploadLimitMb * 1024 * 1024) {
      e.target.value = "";
      shopify?.toast?.show?.(
        `This CSV is larger than ${uploadLimitMb} MB. Split it into smaller files.`,
        { isError: true },
      );
      return;
    }
    setFileName(file.name);
    setPreviewData(null);
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ""));
    reader.readAsText(file);
  };

  const handleShapeIconFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUri = String(reader.result || "");
      if (!dataUri) return;
      if (dataUri.length > 250000) {
        shopify?.toast?.show?.(
          "Image is too large for inline upload (max ~180 KB). Upload it to Shopify Files and paste the https:// URL instead.",
          { isError: true },
        );
        return;
      }
      setFilterDraft((prev) => ({
        ...prev,
        shapeIcons: { ...(prev.shapeIcons || {}), [selectedShapeIconKey]: dataUri },
      }));
    };
    reader.readAsDataURL(file);
  };

  const activeLiveFacets = useMemo(() => {
    const map = liveFacetsByCategory || {};
    if (filterScope !== "default") {
      return map[filterScope] || null;
    }
    const entries = Object.values(map).filter((f) => f && Number(f.count || 0) > 0);
    if (!entries.length) return Object.values(map)[0] || null;
    const union = (field) => {
      const seen = new Map();
      for (const f of entries) {
        for (const item of f[field] || []) {
          const s = String(item || "").trim();
          if (s && !seen.has(s.toLowerCase())) seen.set(s.toLowerCase(), s);
        }
      }
      return Array.from(seen.values());
    };
    const mergeRange = (field) => {
      const ranges = entries.map((f) => f[field]).filter((r) => r && r.min != null && r.max != null);
      if (!ranges.length) return null;
      return {
        min: Math.min(...ranges.map((r) => Number(r.min))),
        max: Math.max(...ranges.map((r) => Number(r.max))),
      };
    };
    return {
      count: entries.reduce((sum, f) => sum + Number(f.count || 0), 0),
      shapes: union("shapes"),
      whiteColors: union("whiteColors"),
      fancyColors: union("fancyColors"),
      clarities: union("clarities"),
      cuts: union("cuts"),
      polishes: union("polishes"),
      symmetries: union("symmetries"),
      fluorescences: union("fluorescences"),
      certificates: union("certificates"),
      intensities: union("intensities"),
      gemTypes: union("gemTypes"),
      treatments: union("treatments"),
      priceRange: mergeRange("priceRange"),
      caratRange: mergeRange("caratRange"),
      lwRatioRange: mergeRange("lwRatioRange"),
      tableRange: mergeRange("tableRange"),
      depthRange: mergeRange("depthRange"),
    };
  }, [liveFacetsByCategory, filterScope]);

  const baseShapeNames = useMemo(() => {
    const map = liveFacetsByCategory || {};
    const seen = new Map();
    for (const f of Object.values(map)) {
      if (!f || Number(f.count || 0) === 0) continue;
      for (const s of f.shapes || []) {
        const clean = String(s || "").trim();
        if (clean && !seen.has(clean.toLowerCase())) seen.set(clean.toLowerCase(), clean);
      }
    }
    return seen.size > 0
      ? Array.from(seen.values())
      : [...COMMON_SHAPES, ...EXTRA_SHAPES_ORDER];
  }, [liveFacetsByCategory]);

  const allShapeNames = useMemo(() => {
    const combined = [...baseShapeNames];
    const customSlugs = Object.keys(filterDraft.shapeIcons || {});
    for (const slug of customSlugs) {
      const clean = String(slug || "").trim();
      if (clean && !combined.some((b) => b.toLowerCase() === clean.toLowerCase())) {
        combined.push(clean);
      }
    }
    return combined;
  }, [baseShapeNames, filterDraft.shapeIcons]);

  const isCustomAddedShape = !baseShapeNames.some(
    (b) => b.toLowerCase() === String(selectedShapeIconKey || "").toLowerCase(),
  );

  const hasActiveCsvVendor = useMemo(
    () => vendors.some((v) => v.storeActive && v.isPrivate),
    [vendors],
  );

  const attributeValueOptions = useMemo(() => {
    const f = activeLiveFacets || {};
    const hasLive = Number(f.count || 0) > 0;
    const isGem = filterScope === "gemstones";
    const isColored = filterScope === "colored" || filterScope === "natural_colored";

    const pickLive = (liveArr, fallbackArr) => {
      if (hasLive) return Array.isArray(liveArr) ? liveArr : [];
      return fallbackArr;
    };

    const liveColors = [
      ...(Array.isArray(f.whiteColors) ? f.whiteColors : []),
      ...(Array.isArray(f.fancyColors) ? f.fancyColors : []),
    ];

    const fullMap = {
      shapes: pickLive(f.shapes, allShapeNames),
      color: pickLive(
        liveColors,
        isGem
          ? GEMSTONE_COLOR_HUES
          : isColored
            ? FANCY_COLOR_HUES
            : [...WHITE_COLOR_GRADES, ...FANCY_COLOR_HUES],
      ),
      clarity: pickLive(f.clarities, CLARITY_GRADES),
      cut: pickLive(f.cuts, QUALITY_GRADES),
      polish: pickLive(f.polishes, QUALITY_GRADES),
      symmetry: pickLive(f.symmetries, QUALITY_GRADES),
      fluorescence: pickLive(f.fluorescences, FLUORESCENCE_GRADES),
      certificate: pickLive(f.certificates, STANDARD_CERTIFICATES),
      intensity: pickLive(f.intensities, [
        "Faint",
        "Very Light",
        "Light",
        "Fancy Light",
        "Fancy",
        "Fancy Intense",
        "Fancy Vivid",
        "Fancy Deep",
        "Fancy Dark",
      ]),
      gemType: pickLive(f.gemTypes, [
        "Sapphire",
        "Ruby",
        "Emerald",
        "Morganite",
        "Aquamarine",
        "Tanzanite",
        "Tourmaline",
        "Amethyst",
        "Topaz",
        "Garnet",
        "Alexandrite",
        "Spinel",
        "Moissanite",
        "Opal",
        "Peridot",
        "Citrine",
        "Zircon",
      ]),
    };

    const allowedKeysForScope =
      filterScope === "default"
        ? null
        : new Set(
            filterCatalog
              .filter((item) => !item.categories?.length || item.categories.includes(filterScope))
              .map((item) => item.key),
          );
    const scoped = {};
    for (const [k, vals] of Object.entries(fullMap)) {
      if (
        (!allowedKeysForScope || allowedKeysForScope.has(k)) &&
        Array.isArray(vals) &&
        vals.length > 0
      ) {
        scoped[k] = vals;
      }
    }
    return scoped;
  }, [activeLiveFacets, allShapeNames, filterScope, filterCatalog]);

  return (
    <s-page heading="Stone Center">
      <s-button
        slot="primary-action"
        variant="primary"
        onClick={openAddFeedModal}
      >
        Add CSV Feed
      </s-button>
      <s-button
        slot="secondary-actions"
        variant="secondary"
        onClick={openFilterModal}
      >
        Filter Settings
      </s-button>

      <SaveBar id="wsc-stone-center-save-bar" open={pricingDirty} discardConfirmation>
        <button
          variant="primary"
          disabled={isBusy}
          onClick={() =>
            fetcher.submit(
              {
                intent: "save_pricing",
                pricingJson: JSON.stringify(normalizedDraftPricing),
              },
              { method: "post" },
            )
          }
        >
          Save
        </button>
        <button
          disabled={isBusy}
          onClick={() => setPricingDraft(savedNormalizedPricing)}
        >
          Discard
        </button>
      </SaveBar>

      <s-stack direction="block" gap="base">
        <s-section>
          <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base">
            <s-grid gridTemplateColumns="repeat(3, minmax(140px, 1fr))" gap="base" style={{ flex: 1 }}>
              <s-stack direction="block" gap="small-100">
                <s-text color="subdued" fontSize="small">Active Store Stones</s-text>
                <s-text fontSize="large" fontWeight="bold">
                  {totalActiveStones.toLocaleString()}
                </s-text>
              </s-stack>
              <s-stack direction="block" gap="small-100">
                <s-text color="subdued" fontSize="small">Active Vendors</s-text>
                <s-text fontSize="large" fontWeight="bold">
                  {activeVendorCount} / {vendors.length}
                </s-text>
              </s-stack>
              <s-stack direction="block" gap="small-100">
                <s-text color="subdued" fontSize="small">Store Markup</s-text>
                <s-stack direction="inline" gap="small-100" alignItems="baseline">
                  <s-text fontSize="large" fontWeight="bold">
                    +{Number(savedNormalizedPricing.marginPercent || 0)}%
                  </s-text>
                  <s-text color="subdued" fontSize="small">
                    ({savedNormalizedPricing.roundoff} · {Object.keys(savedNormalizedPricing.byCategory || {}).length} cat · {Object.keys(savedNormalizedPricing.byVendor || {}).length} vendor)
                  </s-text>
                </s-stack>
              </s-stack>
            </s-grid>
            <s-button variant="secondary" onClick={() => openMarkupModal("default")}>
              Configure Pricing
            </s-button>
          </s-stack>
        </s-section>

        <s-modal
          ref={addFeedModalRef}
          id="wsc-add-feed-modal"
          heading="Add Private CSV Feed"
          size="large"
        >
          <s-stack direction="block" gap="base">
            <s-grid gridTemplateColumns="repeat(auto-fit, minmax(220px, 1fr))" gap="base">
              <s-text-field
                label="Vendor Name"
                value={feedName}
                placeholder="e.g., My In-House Diamonds"
                onInput={(e) => setFeedName(e.currentTarget?.value ?? e.target?.value ?? "")}
              />
              <s-select
                label="Stone Category"
                value={feedStoneKey}
                onChange={(e) => {
                  setFeedStoneKey(e.currentTarget?.value ?? e.target?.value ?? "natural");
                  setPreviewData(null);
                }}
              >
                {stoneTypes.map((st) => (
                  <s-option key={st.stoneKey} value={st.stoneKey}>
                    {st.displayName}
                  </s-option>
                ))}
              </s-select>
            </s-grid>

            <s-grid gridTemplateColumns="repeat(auto-fit, minmax(240px, 1fr))" gap="base">
              <s-text-field
                label="CSV Feed URL (Optional)"
                value={feedUrl}
                placeholder="https://example.com/diamonds.csv"
                onInput={(e) => {
                  setFeedUrl(e.currentTarget?.value ?? e.target?.value ?? "");
                  setPreviewData(null);
                }}
              />
              <s-stack direction="block" gap="small-100">
                <s-text fontWeight="semibold" fontSize="small">
                  Or Upload CSV File{ownDiamondPlan.uploadLimitMb ? `, up to ${ownDiamondPlan.uploadLimitMb} MB` : ""} {fileName ? `(${fileName})` : ""}
                </s-text>
                <input type="file" accept=".csv,.tsv,.txt" onChange={handleCsvFile} />
              </s-stack>
            </s-grid>

            <s-stack direction="inline" gap="small" alignItems="center">
              <s-button
                variant="secondary"
                disabled={isBusy}
                onClick={() =>
                  fetcher.submit(
                    {
                      intent: "preview_csv",
                      stoneKey: feedStoneKey,
                      feedUrl,
                      csvText,
                    },
                    { method: "post", encType: "multipart/form-data" },
                  )
                }
              >
                Preview CSV
              </s-button>
              <s-button
                variant="primary"
                disabled={isBusy}
                onClick={() => {
                  // Show the tab the new feed will appear in.
                  setActiveCategory(feedStoneKey);
                  fetcher.submit(
                    {
                      intent: "import_csv",
                      name: feedName,
                      stoneKey: feedStoneKey,
                      feedUrl,
                      csvText,
                      fileName,
                    },
                    { method: "post", encType: "multipart/form-data" },
                  );
                }}
              >
                Import & Enable
              </s-button>
              <s-link href={`?downloadSample=${encodeURIComponent(feedStoneKey)}`} target="_blank">
                Download Sample CSV
              </s-link>
            </s-stack>

            {previewData && (
              <s-banner tone={previewData.validRows > 0 ? "info" : "warning"}>
                Found {previewData.totalRows} rows ({previewData.validRows} valid,{" "}
                {previewData.skippedRows} skipped) for {previewData.stoneDisplayName}.
              </s-banner>
            )}
          </s-stack>
        </s-modal>

        <s-modal
          ref={markupModalRef}
          id="wsc-markup-modal"
          heading={
            activeVendorScope
              ? `Markup · ${activeVendorScope.name} (${activeVendorScope.category})`
              : "Markup & Retail Pricing"
          }
          size="large"
        >
          <s-stack direction="block" gap="base">
            <s-stack direction="inline" gap="small-100" alignItems="center">
              <InfoIconButton text="Markup adds your profit margin on top of supplier wholesale prices. Storefront prices update immediately without changing the supplier feed." />
              <s-button
                size="slim"
                variant={pricingScope === "default" ? "primary" : "secondary"}
                onClick={() => setPricingScope("default")}
              >
                All Stones (+{Number(pricingDraft.marginPercent || 0)}%)
              </s-button>
              {stoneTypes.map((st) => {
                const catCfg = pricingDraft.byCategory?.[st.stoneKey];
                const hasCustom =
                  catCfg &&
                  ((catCfg.marginPercent !== null && catCfg.marginPercent !== "") ||
                    (catCfg.roundoff && catCfg.roundoff !== "inherit") ||
                    (catCfg.brackets && catCfg.brackets.length > 0));
                return (
                  <s-button
                    key={st.stoneKey}
                    size="slim"
                    variant={pricingScope === st.stoneKey ? "primary" : "secondary"}
                    onClick={() => setPricingScope(st.stoneKey)}
                  >
                    {st.displayName}
                    {hasCustom && catCfg.marginPercent !== null && catCfg.marginPercent !== ""
                      ? ` (+${catCfg.marginPercent}%)`
                      : hasCustom
                        ? " (Custom)"
                        : ""}
                  </s-button>
                );
              })}
              {activeVendorScope && (
                <s-badge tone="info">
                  Vendor: {activeVendorScope.name} ({activeVendorScope.category})
                </s-badge>
              )}
            </s-stack>

            <s-grid gridTemplateColumns="repeat(auto-fit, minmax(220px, 1fr))" gap="base">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                  <s-text fontWeight="medium">
                    {activeScopeRule.formulaMode === "flat"
                      ? "Profit Markup ($)"
                      : "Profit Markup (%)"}
                  </s-text>
                  <InfoIconButton text="Example: 20% turns a $1,000 stone into $1,200 on your store." />
                </div>
                <s-text-field
                  label=""
                  aria-label={
                    activeScopeRule.formulaMode === "flat"
                      ? "Profit Markup ($)"
                      : "Profit Markup (%)"
                  }
                  type="number"
                  value={
                    activeScopeRule.marginPercent === null ||
                    activeScopeRule.marginPercent === undefined
                      ? ""
                      : String(activeScopeRule.marginPercent)
                  }
                  placeholder={pricingScope === "default" ? "0" : `Inherit (${pricingDraft.marginPercent ?? 0}%)`}
                  onInput={(e) => {
                    const val = e.currentTarget?.value ?? e.target?.value ?? "";
                    updateActiveScopeRule({
                      marginPercent: pricingScope === "default" ? val || "0" : val,
                    });
                  }}
                />
              </div>

              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                  <s-text fontWeight="medium">Round Retail Prices</s-text>
                  <InfoIconButton text="Optional clean rounding for customer-facing prices." />
                </div>
                <s-select
                  label=""
                  aria-label="Round Retail Prices"
                  value={activeScopeRule.roundoff || (pricingScope === "default" ? "none" : "inherit")}
                  onChange={(e) =>
                    updateActiveScopeRule({
                      roundoff: e.currentTarget?.value ?? e.target?.value ?? "none",
                    })
                  }
                >
                  {pricingScope !== "default" && (
                    <s-option value="inherit">Use Store Default ({pricingDraft.roundoff || "none"})</s-option>
                  )}
                  {ROUND_OFF_MODES.map((m) => (
                    <s-option key={m.value} value={m.value}>
                      {m.label}
                    </s-option>
                  ))}
                </s-select>
              </div>
            </s-grid>

            {simBreakdown && (
              <s-box padding="small" background="subdued" borderRadius="base" borderWidth="small" borderColor="base">
                <s-stack direction="block" gap="small-100">
                  <s-text fontSize="small">
                    <strong>Live Example:</strong> Supplier cost{" "}
                    <strong>${simBreakdown.basePrice.toLocaleString()}</strong> → Storefront price{" "}
                    <strong>${simBreakdown.finalPrice.toLocaleString()}</strong>
                    {simBreakdown.compareAtPrice ? ` (Compare-at $${simBreakdown.compareAtPrice.toLocaleString()})` : ""}
                    {" · "}Your profit{" "}
                    <strong>+${simBreakdown.netProfit.toLocaleString()}</strong> ({simBreakdown.grossMarginPct}% margin)
                  </s-text>
                </s-stack>
              </s-box>
            )}

            <s-stack direction="inline" justifyContent="space-between" alignItems="center">
              <s-button
                size="slim"
                variant="tertiary"
                onClick={() => setShowAdvancedPricing((v) => !v)}
              >
                {showAdvancedPricing
                  ? "Hide Advanced Rules"
                  : "Advanced Rules (Price Tiers, Compare-At, Presets)"}
              </s-button>
            </s-stack>

            {showAdvancedPricing && (
              <s-stack direction="block" gap="base">
                <s-stack direction="inline" gap="small-100" alignItems="center">
                  <s-text fontSize="small" color="subdued">Quick Presets:</s-text>
                  {MARKUP_PRESETS.map((preset) => (
                    <s-button
                      key={preset.id}
                      size="slim"
                      variant="tertiary"
                      onClick={() =>
                        updateActiveScopeRule({
                          formulaMode: preset.formulaMode,
                          marginPercent: preset.marginPercent,
                          roundoff: preset.roundoff,
                          minProfitFloor: preset.minProfitFloor,
                          compareAtMode: preset.compareAtMode,
                          compareAtValue: preset.compareAtValue,
                          bracketMode: preset.bracketMode,
                          brackets: preset.brackets,
                        })
                      }
                    >
                      {preset.label}
                    </s-button>
                  ))}
                </s-stack>

                <s-grid gridTemplateColumns="repeat(auto-fit, minmax(190px, 1fr))" gap="small">
                  <s-select
                    label="Calculation Formula"
                    value={activeScopeRule.formulaMode || (pricingScope === "default" ? "cost_markup" : "inherit")}
                    onChange={(e) =>
                      updateActiveScopeRule({
                        formulaMode: e.currentTarget?.value ?? e.target?.value ?? "cost_markup",
                      })
                    }
                  >
                    {pricingScope !== "default" && (
                      <s-option value="inherit">Inherit ({pricingDraft.formulaMode || "cost_markup"})</s-option>
                    )}
                    {FORMULA_MODES.map((f) => (
                      <s-option key={f.value} value={f.value}>
                        {f.label}
                      </s-option>
                    ))}
                  </s-select>

                  <s-text-field
                    label="Min Profit Floor ($)"
                    type="number"
                    value={
                      activeScopeRule.minProfitFloor === null ||
                      activeScopeRule.minProfitFloor === undefined
                        ? ""
                        : String(activeScopeRule.minProfitFloor)
                    }
                    placeholder="0"
                    onInput={(e) =>
                      updateActiveScopeRule({
                        minProfitFloor: e.currentTarget?.value ?? e.target?.value ?? "",
                      })
                    }
                  />

                  <s-select
                    label="Strikethrough Compare-At"
                    value={activeScopeRule.compareAtMode || (pricingScope === "default" ? "none" : "inherit")}
                    onChange={(e) =>
                      updateActiveScopeRule({
                        compareAtMode: e.currentTarget?.value ?? e.target?.value ?? "none",
                      })
                    }
                  >
                    {pricingScope !== "default" && (
                      <s-option value="inherit">Inherit ({pricingDraft.compareAtMode || "none"})</s-option>
                    )}
                    {COMPARE_AT_MODES.map((c) => (
                      <s-option key={c.value} value={c.value}>
                        {c.label}
                      </s-option>
                    ))}
                  </s-select>

                  <s-text-field
                    label="Compare-At Value"
                    type="number"
                    value={
                      activeScopeRule.compareAtValue === null ||
                      activeScopeRule.compareAtValue === undefined
                        ? ""
                        : String(activeScopeRule.compareAtValue)
                    }
                    placeholder="0"
                    onInput={(e) =>
                      updateActiveScopeRule({
                        compareAtValue: e.currentTarget?.value ?? e.target?.value ?? "",
                      })
                    }
                  />
                </s-grid>

                <s-stack direction="block" gap="small-100">
                  <s-stack direction="inline" justifyContent="space-between" alignItems="center">
                    <s-text fontWeight="semibold" fontSize="small">
                      Tiered Rules
                    </s-text>
                    <s-stack direction="inline" gap="small-100" alignItems="center">
                      <s-select
                        label="Match By"
                        value={activeScopeRule.bracketMode || "price"}
                        onChange={(e) =>
                          updateActiveScopeRule({
                            bracketMode: e.currentTarget?.value ?? e.target?.value ?? "price",
                          })
                        }
                      >
                        {BRACKET_MODES.map((b) => (
                          <s-option key={b.value} value={b.value}>
                            {b.label}
                          </s-option>
                        ))}
                      </s-select>
                      <s-button
                        size="slim"
                        variant="secondary"
                        onClick={() => {
                          const prevBrackets = activeScopeRule.brackets || [];
                          const lastTo = prevBrackets.length
                            ? Number(prevBrackets[prevBrackets.length - 1].to || 0)
                            : 0;
                          updateActiveScopeRule({
                            brackets: [
                              ...prevBrackets,
                              {
                                from: lastTo > 0 ? Math.round((lastTo + 0.01) * 100) / 100 : 0,
                                to: "",
                                marginPercent: Number(
                                  activeScopeRule.marginPercent || pricingDraft.marginPercent || 15,
                                ),
                              },
                            ],
                          });
                        }}
                      >
                        + Add Tier
                      </s-button>
                    </s-stack>
                  </s-stack>

                  {(activeScopeRule.brackets || []).map((b, idx) => (
                    <s-grid
                      key={idx}
                      gridTemplateColumns="1fr 1fr 1fr auto"
                      gap="small"
                      alignItems="end"
                    >
                      <s-text-field
                        label="From"
                        type="number"
                        value={String(b.from ?? 0)}
                        onInput={(e) => {
                          const next = [...(activeScopeRule.brackets || [])];
                          next[idx] = { ...next[idx], from: e.currentTarget?.value ?? e.target?.value ?? 0 };
                          updateActiveScopeRule({ brackets: next });
                        }}
                      />
                      <s-text-field
                        label="To (blank = Above)"
                        type="number"
                        placeholder="Above"
                        value={b.to === null || b.to === undefined ? "" : String(b.to)}
                        onInput={(e) => {
                          const next = [...(activeScopeRule.brackets || [])];
                          next[idx] = { ...next[idx], to: e.currentTarget?.value ?? e.target?.value ?? "" };
                          updateActiveScopeRule({ brackets: next });
                        }}
                      />
                      <s-text-field
                        label="Markup"
                        type="number"
                        value={String(b.marginPercent ?? 0)}
                        onInput={(e) => {
                          const next = [...(activeScopeRule.brackets || [])];
                          next[idx] = {
                            ...next[idx],
                            marginPercent: e.currentTarget?.value ?? e.target?.value ?? 0,
                          };
                          updateActiveScopeRule({ brackets: next });
                        }}
                      />
                      <s-button
                        size="slim"
                        tone="critical"
                        variant="tertiary"
                        onClick={() => {
                          const next = (activeScopeRule.brackets || []).filter((_, i) => i !== idx);
                          if (idx > 0 && next[idx]) {
                            const prevTo = Number(next[idx - 1]?.to);
                            if (Number.isFinite(prevTo) && prevTo > 0) {
                              next[idx] = { ...next[idx], from: Math.round((prevTo + 0.01) * 100) / 100 };
                            }
                          }
                          updateActiveScopeRule({ brackets: next });
                        }}
                      >
                        Remove
                      </s-button>
                    </s-grid>
                  ))}
                </s-stack>

                <s-grid gridTemplateColumns="1fr 1fr" gap="small">
                  <s-text-field label="Test Supplier Cost ($)" type="number" value={simPrice} onInput={(e) => setSimPrice(e.currentTarget?.value ?? e.target?.value ?? "1000")} />
                  <s-text-field label="Test Carat Weight (ct)" type="number" value={simCarat} onInput={(e) => setSimCarat(e.currentTarget?.value ?? e.target?.value ?? "1.20")} />
                </s-grid>
              </s-stack>
            )}
          </s-stack>

          <s-button
            slot="primary-action"
            variant="primary"
            disabled={isBusy}
            onClick={() =>
              fetcher.submit(
                {
                  intent: "save_pricing",
                  pricingJson: JSON.stringify(normalizedDraftPricing),
                },
                { method: "post" },
              )
            }
          >
            Save Markup
          </s-button>
          <s-button
            slot="secondary-actions"
            variant="secondary"
            onClick={() => markupModalRef.current?.hideOverlay?.()}
          >
            Cancel
          </s-button>
        </s-modal>

        <s-modal
          ref={filterModalRef}
          id="wsc-filter-modal"
          heading="Storefront Filter Settings"
          size="large"
        >
          <s-stack direction="block" gap="base">
            <s-stack direction="inline" gap="small-100" alignItems="center">
              <s-button
                size="slim"
                variant={filterModalTab === "filters" ? "primary" : "secondary"}
                onClick={() => setFilterModalTab("filters")}
              >
                1. Filters & Limits
              </s-button>
              <s-button
                size="slim"
                variant={filterModalTab === "icons" ? "primary" : "secondary"}
                onClick={() => setFilterModalTab("icons")}
              >
                2. Shape Icons
              </s-button>
              {hasActiveCsvVendor && (
                <s-button
                  size="slim"
                  variant={filterModalTab === "custom" ? "primary" : "secondary"}
                  onClick={() => setFilterModalTab("custom")}
                >
                  3. Custom CSV Fields
                </s-button>
              )}
              <InfoIconButton
                text={
                  filterModalTab === "filters"
                    ? "Choose which filters and limits appear on your storefront diamond pages."
                    : filterModalTab === "icons"
                      ? "Replace any default diamond shape icon with your own SVG or image, or add a new shape slug below."
                      : "Add extra columns from your CSV supplier feed (like Mine Origin or No-BGM) so they are saved when you import CSV files."
                }
              />
            </s-stack>

            {filterModalTab === "filters" && (
              <s-stack direction="block" gap="base">

                <s-stack direction="inline" gap="small-100" alignItems="center">
                  <s-button
                    size="slim"
                    variant={filterScope === "default" ? "primary" : "secondary"}
                    onClick={() => setFilterScope("default")}
                  >
                    All Categories
                  </s-button>
                  {stoneTypes.map((st) => {
                    const hasOverride = Boolean(filterDraft.byCategory?.[st.stoneKey]);
                    return (
                      <s-button
                        key={st.stoneKey}
                        size="slim"
                        variant={filterScope === st.stoneKey ? "primary" : "secondary"}
                        onClick={() => {
                          setFilterScope(st.stoneKey);
                          setSelectedAttrKey("shapes");
                        }}
                      >
                        {st.displayName}
                        {hasOverride ? " (Custom)" : ""}
                      </s-button>
                    );
                  })}
                </s-stack>

                <s-grid gridTemplateColumns="repeat(auto-fit, minmax(175px, 1fr))" gap="small">
                  <s-select
                    label="Default Sort"
                    value={activeFilterRule.defaultSort || (filterScope === "default" ? "price_asc" : "")}
                    onChange={(e) => {
                      const val = e.currentTarget?.value ?? e.target?.value ?? "";
                      updateActiveFilterRule({
                        defaultSort: filterScope === "default" ? val || "price_asc" : val || null,
                      });
                    }}
                  >
                    {filterScope !== "default" && (
                      <s-option value="">Use Store Default ({filterDraft.defaultSort || "price_asc"})</s-option>
                    )}
                    {ALLOWED_STORE_SORTS.map((s) => (
                      <s-option key={s.value} value={s.value}>
                        {s.label}
                      </s-option>
                    ))}
                  </s-select>

                  <s-select
                    label="Delivery Speed"
                    value={
                      activeFilterRule.maxDeliveryDays == null
                        ? ""
                        : String(activeFilterRule.maxDeliveryDays)
                    }
                    onChange={(e) => {
                      const v = e.currentTarget?.value ?? e.target?.value ?? "";
                      updateActiveFilterRule({ maxDeliveryDays: v ? Number(v) : null });
                    }}
                  >
                    <s-option value="">
                      {filterScope === "default" ? "All delivery speeds" : "Use Store Default"}
                    </s-option>
                    <s-option value="5">1–5 Days</s-option>
                    <s-option value="10">1–10 Days</s-option>
                    <s-option value="15">1–15 Days</s-option>
                    <s-option value="20">1–20 Days</s-option>
                  </s-select>
                </s-grid>

                <s-box padding="small" background="subdued" borderRadius="base" borderWidth="small" borderColor="base">
                  <s-stack direction="block" gap="small">
                    <s-stack direction="inline" justifyContent="space-between" alignItems="center">
                      <s-text fontWeight="semibold" fontSize="small">
                        Range Limits (Min – Max)
                      </s-text>
                      {activeLiveFacets && Number(activeLiveFacets.count || 0) > 0 && (
                        <s-badge tone="info">
                          {Number(activeLiveFacets.count).toLocaleString()} active stones
                        </s-badge>
                      )}
                    </s-stack>

                    {renderRangeRow({
                      keyName: "price",
                      title: "Price ($)",
                      unit: "$",
                      minVal: activeFilterRule.minPrice,
                      maxVal: activeFilterRule.maxPrice,
                      liveRange: activeLiveFacets?.priceRange,
                      formatVal: (v) => `$${Math.round(v).toLocaleString()}`,
                      onMinChange: (val) => updateActiveFilterRule({ minPrice: val }),
                      onMaxChange: (val) => updateActiveFilterRule({ maxPrice: val }),
                    })}

                    {renderRangeRow({
                      keyName: "carat",
                      title: "Carat (ct)",
                      unit: "ct",
                      minVal: activeFilterRule.minCarat,
                      maxVal: activeFilterRule.maxCarat,
                      liveRange: activeLiveFacets?.caratRange,
                      formatVal: (v) => `${Number(v).toFixed(2)} ct`,
                      onMinChange: (val) => updateActiveFilterRule({ minCarat: val }),
                      onMaxChange: (val) => updateActiveFilterRule({ maxCarat: val }),
                    })}

                    {!["gemstones", "colored", "natural_colored"].includes(filterScope) && (
                      <>
                        {renderRangeRow({
                          keyName: "lwRatio",
                          title: "L:W Ratio",
                          minVal: activeFilterRule.minLwRatio,
                          maxVal: activeFilterRule.maxLwRatio,
                          liveRange: activeLiveFacets?.lwRatioRange,
                          formatVal: (v) => Number(v).toFixed(2),
                          onMinChange: (val) => updateActiveFilterRule({ minLwRatio: val }),
                          onMaxChange: (val) => updateActiveFilterRule({ maxLwRatio: val }),
                        })}
                        {renderRangeRow({
                          keyName: "table",
                          title: "Table (%)",
                          unit: "%",
                          minVal: activeFilterRule.minTable,
                          maxVal: activeFilterRule.maxTable,
                          liveRange: activeLiveFacets?.tableRange,
                          formatVal: (v) => `${Number(v).toFixed(1)}%`,
                          onMinChange: (val) => updateActiveFilterRule({ minTable: val }),
                          onMaxChange: (val) => updateActiveFilterRule({ maxTable: val }),
                        })}
                        {renderRangeRow({
                          keyName: "depth",
                          title: "Depth (%)",
                          unit: "%",
                          minVal: activeFilterRule.minDepth,
                          maxVal: activeFilterRule.maxDepth,
                          liveRange: activeLiveFacets?.depthRange,
                          formatVal: (v) => `${Number(v).toFixed(1)}%`,
                          onMinChange: (val) => updateActiveFilterRule({ minDepth: val }),
                          onMaxChange: (val) => updateActiveFilterRule({ maxDepth: val }),
                        })}
                      </>
                    )}
                  </s-stack>
                </s-box>

                <s-stack direction="block" gap="small-100">
                  <s-text fontWeight="semibold" fontSize="small">
                    Show These Filters on Storefront
                  </s-text>
                  <s-grid gridTemplateColumns="repeat(auto-fit, minmax(165px, 1fr))" gap="small-100">
                    {filterCatalog
                      .filter(
                        (f) =>
                          filterScope === "default" ||
                          !f.categories?.length ||
                          f.categories.includes(filterScope),
                      )
                      .map((f) => {
                        const isVisible = !(activeFilterRule.hiddenFilters || []).includes(f.key);
                        return (
                          <s-checkbox
                            key={f.key}
                            label={f.label}
                            checked={isVisible}
                            onChange={(e) => {
                              const checked = Boolean(e.currentTarget?.checked ?? e.target?.checked);
                              const set = new Set(activeFilterRule.hiddenFilters || []);
                              if (checked) set.delete(f.key);
                              else set.add(f.key);
                              updateActiveFilterRule({ hiddenFilters: [...set] });
                            }}
                          />
                        );
                      })}
                  </s-grid>
                </s-stack>

                <s-button
                  size="slim"
                  variant="tertiary"
                  onClick={() => setShowAdvancedFilters((v) => !v)}
                >
                  {showAdvancedFilters
                    ? "Hide Allowed Attribute Values"
                    : "Advanced: Restrict Allowed Attribute Values"}
                </s-button>

                {showAdvancedFilters && (
                  <s-stack direction="block" gap="base">
                    <s-box padding="small" background="subdued" borderRadius="base" borderWidth="small" borderColor="base">
                      <s-stack direction="block" gap="small">
                        <s-stack direction="inline" justifyContent="space-between" alignItems="center">
                          <s-select
                            label="Restrict Values for Attribute"
                            value={selectedAttrKey}
                            onChange={(e) =>
                              setSelectedAttrKey(e.currentTarget?.value ?? e.target?.value ?? "shapes")
                            }
                          >
                            {Object.keys(attributeValueOptions).map((attrKey) => {
                              const count = activeFilterRule.allowedValues?.[attrKey]?.length || 0;
                              const total = attributeValueOptions[attrKey]?.length || 0;
                              return (
                                <s-option key={attrKey} value={attrKey}>
                                  {attrKey} — {count > 0 ? `${count} of ${total} selected` : `All ${total} live`}
                                </s-option>
                              );
                            })}
                          </s-select>
                          {(activeFilterRule.allowedValues?.[selectedAttrKey]?.length || 0) > 0 && (
                            <s-button
                              size="slim"
                              variant="tertiary"
                              onClick={() => {
                                const next = { ...(activeFilterRule.allowedValues || {}) };
                                delete next[selectedAttrKey];
                                updateActiveFilterRule({ allowedValues: next });
                              }}
                            >
                              Reset to All
                            </s-button>
                          )}
                        </s-stack>

                        <s-grid gridTemplateColumns="repeat(auto-fit, minmax(130px, 1fr))" gap="small-100">
                          {(attributeValueOptions[selectedAttrKey] || []).map((val) => {
                            const currentList = activeFilterRule.allowedValues?.[selectedAttrKey] || [];
                            const isChecked = currentList.length === 0 || currentList.includes(val);
                            return (
                              <s-checkbox
                                key={val}
                                label={val}
                                checked={isChecked}
                                onChange={(e) => {
                                  const checked = Boolean(e.currentTarget?.checked ?? e.target?.checked);
                                  const allVals = attributeValueOptions[selectedAttrKey] || [];
                                  const baseList = currentList.length === 0 ? [...allVals] : [...currentList];
                                  const nextSet = new Set(baseList);
                                  if (checked) nextSet.add(val);
                                  else nextSet.delete(val);
                                  const nextAllowed = { ...(activeFilterRule.allowedValues || {}) };
                                  if (nextSet.size === 0 || nextSet.size === allVals.length) {
                                    delete nextAllowed[selectedAttrKey];
                                  } else {
                                    nextAllowed[selectedAttrKey] = [...nextSet];
                                  }
                                  updateActiveFilterRule({ allowedValues: nextAllowed });
                                }}
                              />
                            );
                          })}
                        </s-grid>
                      </s-stack>
                    </s-box>
                  </s-stack>
                )}
              </s-stack>
            )}

            {filterModalTab === "icons" && (
              <s-stack direction="block" gap="base">

                <s-grid gridTemplateColumns="1fr auto" gap="small" alignItems="end">
                  <s-text-field
                    label="Add Custom Shape Slug"
                    placeholder="e.g., baguette, shield, old_miner"
                    value={newShapeSlug}
                    onInput={(e) => setNewShapeSlug(e.currentTarget?.value ?? e.target?.value ?? "")}
                  />
                  <s-button
                    size="slim"
                    variant="secondary"
                    onClick={() => {
                      const slug = newShapeSlug.trim();
                      if (!slug) return;
                      setFilterDraft((prev) => ({
                        ...prev,
                        shapeIcons: {
                          ...(prev.shapeIcons || {}),
                          [slug]: prev.shapeIcons?.[slug] || "",
                        },
                      }));
                      setSelectedShapeIconKey(slug);
                      setNewShapeSlug("");
                    }}
                  >
                    + Add Shape Slug
                  </s-button>
                </s-grid>

                <s-grid gridTemplateColumns="repeat(auto-fit, minmax(200px, 1fr))" gap="small">
                  <s-select
                    label="Shape"
                    value={selectedShapeIconKey}
                    onChange={(e) =>
                      setSelectedShapeIconKey(
                        e.currentTarget?.value ?? e.target?.value ?? COMMON_SHAPES[0],
                      )
                    }
                  >
                    {allShapeNames.map((name) => (
                      <s-option key={name} value={name}>
                        {name}
                        {filterDraft.shapeIcons?.[name] ? " (Custom)" : ""}
                      </s-option>
                    ))}
                  </s-select>

                  <s-text-field
                    label={`${selectedShapeIconKey} Icon URL`}
                    placeholder="https://cdn.shopify.com/.../round.svg"
                    value={filterDraft.shapeIcons?.[selectedShapeIconKey] || ""}
                    onInput={(e) => {
                      const url = e.currentTarget?.value ?? e.target?.value ?? "";
                      setFilterDraft((prev) => {
                        const next = { ...(prev.shapeIcons || {}) };
                        if (url) next[selectedShapeIconKey] = url;
                        else delete next[selectedShapeIconKey];
                        return { ...prev, shapeIcons: next };
                      });
                    }}
                  />

                  <s-stack direction="block" gap="small-100">
                    <s-text fontSize="small" fontWeight="semibold">
                      Or Upload SVG / PNG
                    </s-text>
                    <input
                      key={selectedShapeIconKey}
                      type="file"
                      accept=".svg,.png,.webp,.jpg,.jpeg"
                      onChange={handleShapeIconFile}
                    />
                  </s-stack>
                </s-grid>

                {(filterDraft.shapeIcons?.[selectedShapeIconKey] || isCustomAddedShape || Object.keys(filterDraft.shapeIcons || {}).length > 0) && (
                  <s-stack direction="inline" gap="small" alignItems="center" justifyContent="space-between">
                    <s-stack direction="inline" gap="small" alignItems="center">
                      {filterDraft.shapeIcons?.[selectedShapeIconKey] && (
                        <img
                          src={filterDraft.shapeIcons[selectedShapeIconKey]}
                          alt={selectedShapeIconKey}
                          width={32}
                          height={32}
                          style={{ objectFit: "contain", borderRadius: "4px", border: "1px solid #e5e7eb" }}
                        />
                      )}
                      {(filterDraft.shapeIcons?.[selectedShapeIconKey] || isCustomAddedShape) && (
                        <s-button
                          size="slim"
                          variant="tertiary"
                          tone="critical"
                          onClick={() => {
                            setFilterDraft((prev) => {
                              const next = { ...(prev.shapeIcons || {}) };
                              delete next[selectedShapeIconKey];
                              return { ...prev, shapeIcons: next };
                            });
                            if (isCustomAddedShape) {
                              setSelectedShapeIconKey(baseShapeNames[0] || COMMON_SHAPES[0]);
                            }
                          }}
                        >
                          {isCustomAddedShape
                            ? `Remove ${selectedShapeIconKey}`
                            : `Reset ${selectedShapeIconKey} to Default`}
                        </s-button>
                      )}
                    </s-stack>

                    {Object.keys(filterDraft.shapeIcons || {}).length > 0 && (
                      <s-button
                        size="slim"
                        variant="tertiary"
                        tone="critical"
                        onClick={() => {
                          setFilterDraft((prev) => ({ ...prev, shapeIcons: {} }));
                          if (isCustomAddedShape) {
                            setSelectedShapeIconKey(baseShapeNames[0] || COMMON_SHAPES[0]);
                          }
                        }}
                      >
                        Reset All Shape Icons
                      </s-button>
                    )}
                  </s-stack>
                )}
              </s-stack>
            )}

            {hasActiveCsvVendor && filterModalTab === "custom" && (
              <s-stack direction="block" gap="base">

                <s-grid gridTemplateColumns="1fr 1fr 1fr 1.4fr auto" gap="small" alignItems="end">
                  <s-text-field
                    label="Display Name"
                    placeholder="e.g., Mine Origin"
                    value={newAttrLabel}
                    onInput={(e) => setNewAttrLabel(e.currentTarget?.value ?? e.target?.value ?? "")}
                  />
                  <s-text-field
                    label="CSV Column Name"
                    placeholder="e.g., origin"
                    value={newAttrCol}
                    onInput={(e) => setNewAttrCol(e.currentTarget?.value ?? e.target?.value ?? "")}
                  />
                  <s-select
                    label="Field Type"
                    value={newAttrType}
                    onChange={(e) => setNewAttrType(e.currentTarget?.value ?? e.target?.value ?? "select")}
                  >
                    <s-option value="select">Options List</s-option>
                    <s-option value="range">Number Range</s-option>
                    <s-option value="text">Text</s-option>
                  </s-select>
                  <s-text-field
                    label="Allowed Options (optional)"
                    placeholder="Canada, Botswana"
                    value={newAttrValues}
                    onInput={(e) => setNewAttrValues(e.currentTarget?.value ?? e.target?.value ?? "")}
                  />
                  <s-button
                    size="slim"
                    variant="secondary"
                    onClick={() => {
                      const label = newAttrLabel.trim();
                      const col = (newAttrCol || label).trim();
                      if (!label || !col) return;
                      const key = col.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/(^_|_$)/g, "");
                      const nextAttr = {
                        key,
                        label,
                        csvColumn: col,
                        type: newAttrType,
                        stoneKey: filterScope === "default" ? "all" : filterScope,
                        values: newAttrValues.split(",").map((s) => s.trim()).filter(Boolean),
                      };
                      setFilterDraft((prev) => ({
                        ...prev,
                        customAttributes: [
                          ...(prev.customAttributes || []).filter((a) => a.key !== key),
                          nextAttr,
                        ],
                      }));
                      setNewAttrLabel("");
                      setNewAttrCol("");
                      setNewAttrValues("");
                    }}
                  >
                    + Add Field
                  </s-button>
                </s-grid>

                {(filterDraft.customAttributes || []).length > 0 && (
                  <s-stack direction="inline" gap="small-100" alignItems="center">
                    {(filterDraft.customAttributes || []).map((attr) => (
                      <s-button
                        key={attr.key}
                        size="slim"
                        variant="secondary"
                        onClick={() =>
                          setFilterDraft((prev) => ({
                            ...prev,
                            customAttributes: (prev.customAttributes || []).filter(
                              (a) => a.key !== attr.key,
                            ),
                          }))
                        }
                      >
                        {attr.label} ({attr.csvColumn}) ×
                      </s-button>
                    ))}
                  </s-stack>
                )}
              </s-stack>
            )}
          </s-stack>

          <s-button
            slot="primary-action"
            variant="primary"
            disabled={isBusy}
            onClick={() =>
              fetcher.submit(
                {
                  intent: "save_filters",
                  filterJson: JSON.stringify(
                    normalizeFilterConfig(filterDraft, stoneTypes),
                  ),
                },
                { method: "post" },
              )
            }
          >
            Save Filters
          </s-button>
          <s-button
            slot="secondary-actions"
            variant="secondary"
            onClick={() => filterModalRef.current?.hideOverlay?.()}
          >
            Cancel
          </s-button>
        </s-modal>

        <s-section heading="Vendors & Sample Diamonds">
          <s-stack direction="block" gap="base">
            <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="small">
              <s-stack direction="inline" gap="small-100" alignItems="center">
                {stoneTypes.map((st) => {
                  const count = vendors.filter((v) => v.stoneKey === st.stoneKey).length;
                  return (
                    <s-button
                      key={st.stoneKey}
                      size="slim"
                      variant={activeCategory === st.stoneKey ? "primary" : "secondary"}
                      onClick={() => setActiveCategory(st.stoneKey)}
                    >
                      {st.displayName} ({count})
                    </s-button>
                  );
                })}
              </s-stack>
              <div style={{ minWidth: "200px" }}>
                <s-text-field
                  label=""
                  aria-label="Search vendors"
                  value={vendorSearch}
                  placeholder="Search vendors..."
                  onInput={(e) => setVendorSearch(e.currentTarget?.value ?? e.target?.value ?? "")}
                />
              </div>
            </s-stack>

            {vendors.some((v) => v.isPrivate) &&
              (ownDiamondPlan.percent < 100 || ownDiamondPlan.max) && (
                <s-banner tone="info">
                  {ownDiamondPlan.max
                    ? `Your plan shows up to ${ownDiamondPlan.max.toLocaleString("en-US")} of your own diamonds on your storefront. `
                    : `Your plan shows ${ownDiamondPlan.percent}% of the diamonds in each of your own feeds. `}
                  <s-link href="/app/plan">Compare plans</s-link>
                </s-banner>
              )}

            <s-table>
              <s-table-header-row>
                <s-table-header listSlot="primary">Vendor</s-table-header>
                <s-table-header>Category</s-table-header>
                <s-table-header>Stones</s-table-header>
                <s-table-header>Storefront</s-table-header>
                <s-table-header>Actions</s-table-header>
              </s-table-header-row>
              <s-table-body>
                {filteredVendors.map((v) => (
                  <s-table-row key={v.id}>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small-100" alignItems="center">
                        <s-text fontWeight="semibold">{v.name}</s-text>
                        {v.sample && <s-badge tone="info">Sample</s-badge>}
                        {v.isPrivate && <s-badge tone="success">Private CSV</s-badge>}
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>{v.category}</s-table-cell>
                    <s-table-cell>{Number(v.diamondCount || 0).toLocaleString()}</s-table-cell>
                    <s-table-cell>
                      <s-switch
                        checked={v.storeActive}
                        disabled={isBusy}
                        onChange={(e) =>
                          fetcher.submit(
                            {
                              intent: "toggle_vendor",
                              vendorId: v.id,
                              enable: String(
                                Boolean(e.currentTarget?.checked ?? e.target?.checked),
                              ),
                            },
                            { method: "post" },
                          )
                        }
                      />
                    </s-table-cell>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small-100">
                        {v.isPrivate && v.hasFeedUrl && (
                          <s-button
                            size="slim"
                            variant="secondary"
                            disabled={isBusy}
                            aria-label="Sync feed"
                            title="Sync feed"
                            onClick={() =>
                              fetcher.submit(
                                { intent: "sync_vendor", vendorId: v.id },
                                { method: "post" },
                              )
                            }
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="23 4 23 10 17 10" />
                              <polyline points="1 20 1 14 7 14" />
                              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                            </svg>
                          </s-button>
                        )}
                        {v.isPrivate && (
                          <s-button
                            size="slim"
                            tone="critical"
                            variant="tertiary"
                            disabled={isBusy}
                            aria-label="Delete feed"
                            title="Delete feed"
                            onClick={() =>
                              fetcher.submit(
                                { intent: "delete_vendor", vendorId: v.id },
                                { method: "post" },
                              )
                            }
                          >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                          </s-button>
                        )}
                        {isVendorMarkupEligible(v) && (
                          <s-button
                            size="slim"
                            variant={
                              pricingScope === `vendor:${v.id}` ? "primary" : "secondary"
                            }
                            onClick={() => openMarkupModal(`vendor:${v.id}`)}
                          >
                            {pricingDraft.byVendor?.[v.id]?.marginPercent != null &&
                            pricingDraft.byVendor?.[v.id]?.marginPercent !== ""
                              ? `Markup (+${pricingDraft.byVendor[v.id].marginPercent}%)`
                              : "Markup"}
                          </s-button>
                        )}
                        {!v.isPrivate && !isVendorMarkupEligible(v) && (
                          <s-text color="subdued" fontSize="small">
                            —
                          </s-text>
                        )}
                      </s-stack>
                    </s-table-cell>
                  </s-table-row>
                ))}
              </s-table-body>
            </s-table>
          </s-stack>
        </s-section>
      </s-stack>
    </s-page>
  );
}
