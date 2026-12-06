import { useEffect, useMemo, useRef, useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { SaveBar, useAppBridge } from "@shopify/app-bridge-react";
import prisma from "../db.server.js";
import { authenticate } from "../shopify.server.js";
import { clearCategoryFacetsCache } from "../data/diamonds.js";
import {
  attachVendorOwnerShops,
  getStoreSetting,
  hasVendorField,
  updateMerchantStoneCenterConfig,
  writeVendorOwnerShop,
} from "../data/store-setting.js";
import {
  BRACKET_MODES,
  COMPARE_AT_MODES,
  FORMULA_MODES,
  MARKUP_PRESETS,
  ROUND_OFF_MODES,
  evaluatePricingBreakdown,
  isVendorMarkupEligible,
  normalizePricingConfig,
  normalizeVendorConfig,
  resolveScopedVendorsForShop,
} from "../lib/store-config.js";
import {
  generateSampleCsvForStoneType,
  resolveStoneType,
} from "../lib/stone-types.js";
import { getStoneTypes } from "../stone-types.server.js";
import {
  executeVendorImport,
  importVendorCsv,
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

  const [setting, vendors] = await Promise.all([
    getStoreSetting(session.shop),
    loadScopedStoreVendors(session.shop),
  ]);

  const activeVendors = resolveScopedVendorsForShop(
    vendors,
    setting.vendorConfig,
    session.shop,
  );
  const activeIdSet = new Set(activeVendors.map((v) => v.id));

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
  };
};

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") || "");
  const domain = session.shop.toLowerCase();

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

    const importResult = await executeVendorImport({
      vendorId: created.id,
      mode: "full_sync",
      source: feedUrl && !fileName ? "url" : "upload",
      csvText: feedUrl && !fileName ? null : csvText,
      fileName,
    });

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
    const res = await importVendorCsv(vendorId, { mode: "full_sync" });
    clearCategoryFacetsCache();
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

export default function StoneCenterPage() {
  const { stoneTypes, vendors, pricingConfig } = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();

  const [activeCategory, setActiveCategory] = useState("all");
  const [showAddFeed, setShowAddFeed] = useState(false);
  const [showAdvancedPricing, setShowAdvancedPricing] = useState(false);
  const markupModalRef = useRef(null);

  const [pricingScope, setPricingScope] = useState("default");
  const [pricingDraft, setPricingDraft] = useState(() =>
    normalizePricingConfig(pricingConfig),
  );
  const [simPrice, setSimPrice] = useState("1000");
  const [simCarat, setSimCarat] = useState("1.20");

  const openMarkupModal = (scope = "default") => {
    setPricingScope(scope);
    markupModalRef.current?.showOverlay?.();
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
    if (!fetcher.data) return;
    if (fetcher.data.intent === "preview_csv" && fetcher.data.preview) {
      setPreviewData(fetcher.data.preview);
    } else if (fetcher.data.intent === "save_pricing" && fetcher.data.ok) {
      markupModalRef.current?.hideOverlay?.();
    } else if (fetcher.data.intent === "import_csv" && fetcher.data.ok) {
      setShowAddFeed(false);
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
    if (activeCategory === "all") return vendors;
    return vendors.filter((v) => v.stoneKey === activeCategory);
  }, [vendors, activeCategory]);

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
    setFileName(file.name);
    setPreviewData(null);
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ""));
    reader.readAsText(file);
  };

  return (
    <s-page heading="Stone Center">
      <s-button
        slot="primary-action"
        variant="primary"
        onClick={() => setShowAddFeed((v) => !v)}
      >
        {showAddFeed ? "Close CSV Importer" : "Add CSV Feed"}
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
        <s-grid gridTemplateColumns="repeat(auto-fit, minmax(200px, 1fr))" gap="base">
          <s-section>
            <s-stack direction="block" gap="small-100">
              <s-text color="subdued" fontSize="small">Active Store Stones</s-text>
              <s-text fontSize="large" fontWeight="bold">
                {totalActiveStones.toLocaleString()}
              </s-text>
            </s-stack>
          </s-section>
          <s-section>
            <s-stack direction="block" gap="small-100">
              <s-text color="subdued" fontSize="small">Active Vendors</s-text>
              <s-text fontSize="large" fontWeight="bold">
                {activeVendorCount} / {vendors.length}
              </s-text>
            </s-stack>
          </s-section>
          <s-section>
            <s-stack direction="block" gap="small-100">
              <s-text color="subdued" fontSize="small">Store Markup</s-text>
              <s-text fontSize="large" fontWeight="bold">
                +{Number(pricingConfig?.marginPercent || 0)}% ({savedNormalizedPricing.roundoff})
              </s-text>
            </s-stack>
          </s-section>
        </s-grid>

        {showAddFeed && (
          <s-section heading="Add Private CSV Feed">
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
                    Or Upload CSV File {fileName ? `(${fileName})` : ""}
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
                      { method: "post" },
                    )
                  }
                >
                  Preview CSV
                </s-button>
                <s-button
                  variant="primary"
                  disabled={isBusy}
                  onClick={() =>
                    fetcher.submit(
                      {
                        intent: "import_csv",
                        name: feedName,
                        stoneKey: feedStoneKey,
                        feedUrl,
                        csvText,
                        fileName,
                      },
                      { method: "post" },
                    )
                  }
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
          </s-section>
        )}

        <s-section heading="Retail Pricing & Markup">
          <s-stack direction="inline" justifyContent="space-between" alignItems="center">
            <s-stack direction="block" gap="small-100">
              <s-text>
                Store Default: <strong>+{Number(savedNormalizedPricing.marginPercent || 0)}%</strong>{" "}
                ({savedNormalizedPricing.formulaMode}, rounding: {savedNormalizedPricing.roundoff})
              </s-text>
              <s-text color="subdued" fontSize="small">
                Custom rules: {Object.keys(savedNormalizedPricing.byCategory || {}).length} categories ·{" "}
                {Object.keys(savedNormalizedPricing.byVendor || {}).length} vendors. Click{" "}
                <strong>Markup</strong> on any supplier row or configure store-wide rules.
              </s-text>
            </s-stack>
            <s-button variant="secondary" onClick={() => openMarkupModal("default")}>
              Configure Pricing
            </s-button>
          </s-stack>
        </s-section>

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
            <s-banner tone="info">
              Markup adds your profit margin on top of supplier wholesale prices. Storefront prices update immediately without changing the supplier feed.
            </s-banner>

            <s-stack direction="inline" gap="small-100" alignItems="center">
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
              <s-text-field
                label={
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
                details="Example: 20% turns a $1,000 stone into $1,200 on your store."
                onInput={(e) => {
                  const val = e.currentTarget?.value ?? e.target?.value ?? "";
                  updateActiveScopeRule({
                    marginPercent: pricingScope === "default" ? val || "0" : val,
                  });
                }}
              />

              <s-select
                label="Round Retail Prices"
                value={activeScopeRule.roundoff || (pricingScope === "default" ? "none" : "inherit")}
                details="Optional clean rounding for customer-facing prices."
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

        <s-section heading="Vendors & Sample Diamonds">
          <s-stack direction="block" gap="base">
            <s-stack direction="inline" gap="small-100" alignItems="center">
              <s-button
                size="slim"
                variant={activeCategory === "all" ? "primary" : "secondary"}
                onClick={() => setActiveCategory("all")}
              >
                All ({vendors.length})
              </s-button>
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
                            onClick={() =>
                              fetcher.submit(
                                { intent: "sync_vendor", vendorId: v.id },
                                { method: "post" },
                              )
                            }
                          >
                            Sync
                          </s-button>
                        )}
                        {v.isPrivate && (
                          <s-button
                            size="slim"
                            tone="critical"
                            variant="tertiary"
                            disabled={isBusy}
                            onClick={() =>
                              fetcher.submit(
                                { intent: "delete_vendor", vendorId: v.id },
                                { method: "post" },
                              )
                            }
                          >
                            Delete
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
                            Managed feed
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
