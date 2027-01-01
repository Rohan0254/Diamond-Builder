import { useEffect, useMemo, useRef, useState } from "react";
import { useFetcher, useLoaderData, useRevalidator } from "react-router";
import { SaveBar, useAppBridge } from "@shopify/app-bridge-react";
import { InfoIconButton } from "../components/InfoIconButton.jsx";
import MarkupSettingsModal from "../components/MarkupSettingsModal.jsx";
import VendorDiamondsModal from "../components/VendorDiamondsModal.jsx";
import prisma from "../db.server.js";
import { authenticate } from "../shopify.server.js";
import {
  clearCategoryFacetsCache,
  getCategoryFacetsCached,
} from "../data/diamonds.js";
import { getActivePlanKey, getStoreEntitlements } from "../data/own-diamond-limits.js";
import { splitCsvIntoChunks } from "../lib/csv-chunker.js";
import { enforceMarkupPlanLimits } from "../lib/markup-tiers.js";
import { getMarkupLimitsForPlan, getPlan } from "../lib/plans.js";
import {
  attachVendorOwnerShops,
  getStoreSetting,
  hasVendorField,
  syncStoreSettingMetafield,
  updateMerchantStoneCenterConfig,
  updateStoreCustomization,
  writeVendorOwnerShop,
} from "../data/store-setting.js";
import {
  ALLOWED_STORE_SORTS,
  applyStorePricing,
  buildStoreFilterCatalog,
  DEFAULT_SHIPPING_DAYS,
  isVendorMarkupEligible,
  normalizeFilterConfig,
  normalizePricingConfig,
  normalizeShippingDays,
  normalizeVendorConfig,
  resolveEffectiveDeliveryDays,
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
      defaultOff: true,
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

  const [setting, vendors, entitlements, planKey] = await Promise.all([
    getStoreSetting(session.shop),
    loadScopedStoreVendors(session.shop),
    getStoreEntitlements(session.shop.toLowerCase()),
    getActivePlanKey(session.shop.toLowerCase()),
  ]);
  const planRecord = getPlan(planKey);
  const markupLimits = getMarkupLimitsForPlan(entitlements);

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

  const privateVendorIds = vendors.filter((v) => v.ownerShop).map((v) => v.id);
  const latestImportByVendor = new Map();
  if (privateVendorIds.length > 0) {
    const recentImports = await prisma.diamondImport.findMany({
      where: { vendorId: { in: privateVendorIds } },
      orderBy: { startedAt: "desc" },
      select: { vendorId: true, fileName: true, source: true },
      take: privateVendorIds.length * 4,
    });
    for (const imp of recentImports) {
      if (!latestImportByVendor.has(imp.vendorId)) {
        latestImportByVendor.set(imp.vendorId, imp);
      }
    }
  }

  return {
    shop: session.shop,
    stoneTypes: stoneTypes.map((st) => ({
      stoneKey: st.stoneKey,
      displayName: st.displayName,
    })),
    vendors: vendors.map((v) => {
      const latestImp = latestImportByVendor.get(v.id);
      return {
        id: v.id,
        name: v.name,
        vendorCode: v.vendorCode,
        stoneKey: v.stoneKey || resolveStoneType(v.category, stoneTypes).stoneKey,
        category: v.category,
        diamondCount: v.diamondCount || 0,
        feedUrl: v.ownerShop ? v.feedUrl || "" : "",
        hasFeedUrl: v.ownerShop ? Boolean(v.feedUrl) : false,
        lastFileName: latestImp?.fileName || null,
        sample: Boolean(v.sample),
        defaultOff: Boolean(v.defaultOff),
        isPrivate: Boolean(v.ownerShop),
        lastImportAt: v.lastImportAt ? v.lastImportAt.toISOString() : null,
        storeActive: activeIdSet.has(v.id),
        shippingDays:
          setting.vendorConfig?.shippingDaysByVendor?.[v.id] ?? DEFAULT_SHIPPING_DAYS,
      };
    }),
    vendorConfig: setting.vendorConfig,
    pricingConfig: setting.pricingConfig,
    filterConfig: setting.filterConfig,
    filterCatalog: buildStoreFilterCatalog(stoneTypes),
    liveFacetsByCategory,
    ownDiamondPlan: {
      percent: entitlements.ownInventoryPercent ?? 100,
      max: entitlements.ownInventoryMax ?? null,
    },
    planKey,
    planName: planRecord?.name || "Free",
    markupLimits,
    showDeliveryDate: Boolean(setting.customization?.showDeliveryDate),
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
  let admin;
  let session;
  try {
    ({ admin, session } = await authenticate.admin(request));
  } catch (error) {
    if (request.method === "POST" && error instanceof Response) {
      const status = error.status >= 400 ? error.status : 401;
      return json(
        {
          ok: false,
          error:
            status >= 500
              ? "Shopify could not validate this request. Refresh Stone Center and try again."
              : "Shopify session expired. Reopen Stone Center and retry the upload.",
        },
        { status },
      );
    }
    throw error;
  }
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
    const entitlements = await getStoreEntitlements(session.shop.toLowerCase());
    const markupLimits = getMarkupLimitsForPlan(entitlements);
    const pricingConfig = enforceMarkupPlanLimits(
      normalizePricingConfig(rawPricing),
      markupLimits,
    );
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

  if (intent === "toggle_delivery_date") {
    const enable = form.get("enable") === "true";
    const updated = await updateStoreCustomization({
      shop: session.shop,
      customization: { showDeliveryDate: enable },
    });
    await syncStoreSettingMetafield(admin, updated);
    return json({
      ok: true,
      intent,
      showDeliveryDate: enable,
      message: enable
        ? "Delivery date enabled on Diamond Detail Page."
        : "Delivery date hidden on Diamond Detail Page.",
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
        shippingDaysByVendor: setting.vendorConfig?.shippingDaysByVendor || {},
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
        shippingDaysByVendor: setting.vendorConfig?.shippingDaysByVendor || {},
      }),
    });
    clearCategoryFacetsCache();
    return json({
      ok: true,
      intent,
      message: enable ? "Sample diamonds enabled." : "Sample diamonds paused.",
    });
  }

  if (intent === "save_vendor_shipping" || intent === "update_vendor_settings") {
    const vendorId = String(form.get("vendorId") || "").trim();
    if (!OBJECT_ID.test(vendorId)) {
      return json({ ok: false, intent, error: "Invalid vendor ID." }, 400);
    }
    const rawDays = String(form.get("shippingDays") ?? "").trim();
    if (!rawDays) {
      return json({ ok: false, intent, error: "Shipping days cannot be blank." }, 400);
    }
    const days = normalizeShippingDays(rawDays);
    if (days == null) {
      return json(
        { ok: false, intent, error: "Shipping days must be a whole number of 1 or more." },
        400,
      );
    }

    const [setting, vendors] = await Promise.all([
      getStoreSetting(session.shop),
      loadScopedStoreVendors(session.shop),
    ]);
    const target = vendors.find((v) => v.id === vendorId);
    if (!target) {
      return json({ ok: false, intent, error: "Vendor not found." }, 404);
    }

    const nextShipping = {
      ...(setting.vendorConfig?.shippingDaysByVendor || {}),
      [vendorId]: days,
    };
    await updateMerchantStoneCenterConfig({
      admin,
      shop: session.shop,
      vendorConfig: normalizeVendorConfig({
        ...setting.vendorConfig,
        shippingDaysByVendor: nextShipping,
      }),
    });

    let importSummary = "";
    if (target.ownerShop) {
      const nextFeedUrl = String(form.get("feedUrl") ?? "").trim();
      const replaceCsvText = String(form.get("csvText") ?? "");
      const replaceFileName = String(form.get("fileName") ?? "").trim() || null;

      if (replaceCsvText.trim()) {
        try {
          const res = await executeVendorImport({
            vendorId,
            mode: "full_sync",
            source: "upload",
            csvText: replaceCsvText,
            fileName: replaceFileName,
          });
          importSummary = ` Replaced CSV (${res.imported} stones).`;
        } catch (error) {
          return json({ ok: false, intent, error: importErrorMessage(error) }, 400);
        }
      } else if (nextFeedUrl && nextFeedUrl !== String(target.feedUrl || "").trim()) {
        await prisma.vendor.update({
          where: { id: vendorId },
          data: { feedUrl: nextFeedUrl },
        });
        try {
          const res = await executeVendorImport({
            vendorId,
            mode: "full_sync",
            source: "url",
          });
          importSummary = ` Synced new URL (${res.imported} stones).`;
        } catch (error) {
          return json({ ok: false, intent, error: importErrorMessage(error) }, 400);
        }
      }
    }

    clearCategoryFacetsCache();
    return json({
      ok: true,
      intent,
      vendorId,
      shippingDays: days,
      message: importSummary
        ? `Settings saved (${days} days).${importSummary}`
        : `Shipping lead time saved (${days} days).`,
    });
  }

  if (intent === "import_csv_start") {
    const existingVendorId = String(form.get("vendorId") || "").trim();
    const name = String(form.get("name") || "").trim() || "My Store Inventory";
    const stoneKeyInput = String(form.get("stoneKey") || "natural").trim();
    const fileName = String(form.get("fileName") || "").trim() || null;
    const uploadToken = String(form.get("uploadToken") || "").trim();
    if (!OBJECT_ID.test(uploadToken)) {
      return json(
        { ok: false, intent, error: "Invalid upload session. Refresh and try again." },
        400,
      );
    }
    const rawShippingDays = String(form.get("shippingDays") ?? DEFAULT_SHIPPING_DAYS).trim();
    const days = normalizeShippingDays(rawShippingDays);
    if (days == null) {
      return json(
        { ok: false, intent, error: "Shipping days must be a whole number of 1 or more." },
        400,
      );
    }

    const domain = session.shop.toLowerCase();
    const stoneTypes = await getStoneTypes({ includeInactive: true });
    const stoneConfig = resolveStoneType(stoneKeyInput, stoneTypes);
    let vendorId = existingVendorId;
    let stoneKey = stoneConfig.stoneKey;

    if (existingVendorId) {
      if (!OBJECT_ID.test(existingVendorId)) {
        return json({ ok: false, intent, error: "Invalid vendor ID." }, 400);
      }
      const vendors = await loadScopedStoreVendors(session.shop);
      const target = vendors.find((v) => v.id === existingVendorId && v.ownerShop);
      if (!target) {
        return json({ ok: false, intent, error: "Private vendor not found." }, 404);
      }
      stoneKey = target.stoneKey || stoneKey;
    } else {
      // A stable vendor code makes a retried start request safe if the tunnel
      // drops its response after MongoDB has already created the vendor.
      const vendorCode = `CSV-${uploadToken.toUpperCase()}`;
      const supportsOwnerShop = hasVendorField("ownerShop");
      const vendorSelect = supportsOwnerShop ? { id: true, ownerShop: true } : { id: true };
      let created = await prisma.vendor.findUnique({
        where: { vendorCode },
        select: vendorSelect,
      });
      if (created) {
        const isOwnedByShop = supportsOwnerShop
          ? created.ownerShop === domain
          : (await loadScopedStoreVendors(session.shop)).some(
              (vendor) => vendor.id === created.id && vendor.ownerShop,
            );
        if (!isOwnedByShop) {
          return json(
            { ok: false, intent, error: "Upload session belongs to another store." },
            403,
          );
        }
        vendorId = created.id;
      } else {
        try {
          created = await prisma.vendor.create({
            data: {
              name,
              vendorCode,
              stoneKey: stoneConfig.stoneKey,
              category: stoneConfig.displayName,
              feedUrl: "",
              feedType: "Private CSV",
              enabled: true,
              sample: false,
              ...(supportsOwnerShop ? { ownerShop: domain } : {}),
            },
            select: vendorSelect,
          });
        } catch (error) {
          // Concurrent retry may win the unique vendorCode insert.
          created = await prisma.vendor.findUnique({
            where: { vendorCode },
            select: vendorSelect,
          });
          if (!created) throw error;
        }
        if (!supportsOwnerShop) {
          await writeVendorOwnerShop(created.id, domain);
        }
        vendorId = created.id;
      }
    }

    let job = await prisma.diamondImport.findUnique({
      where: { id: uploadToken },
      select: { id: true, vendorId: true },
    });
    if (job && job.vendorId !== vendorId) {
      return json(
        { ok: false, intent, error: "Upload session does not match this feed." },
        409,
      );
    }
    if (job) {
      job = await prisma.diamondImport.update({
        where: { id: uploadToken },
        data: {
          status: "RUNNING",
          mode: "merge_update",
          stoneKey,
          source: "upload",
          fileName,
          error: null,
          completedAt: null,
        },
        select: { id: true },
      });
    } else {
      job = await prisma.diamondImport.create({
        data: {
          id: uploadToken,
          vendorId,
          status: "RUNNING",
          mode: "merge_update",
          stoneKey,
          source: "upload",
          fileName,
        },
        select: { id: true },
      });
    }

    return json({ ok: true, intent, vendorId, jobId: job.id, stoneKey });
  }

  if (intent === "import_csv_chunk") {
    const vendorId = String(form.get("vendorId") || "").trim();
    const jobId = String(form.get("jobId") || "").trim();
    const csvChunk = String(form.get("csvText") || "");
    const fileName = String(form.get("fileName") || "").trim() || null;
    if (!OBJECT_ID.test(vendorId) || !OBJECT_ID.test(jobId)) {
      return json({ ok: false, intent, error: "Invalid chunk upload target." }, 400);
    }
    if (!csvChunk.trim()) {
      return json({ ok: false, intent, error: "Empty CSV chunk." }, 400);
    }
    const vendors = await loadScopedStoreVendors(session.shop);
    const target = vendors.find((v) => v.id === vendorId && v.ownerShop);
    if (!target) {
      return json({ ok: false, intent, error: "Private vendor not found." }, 404);
    }
    try {
      const res = await executeVendorImport({
        vendorId,
        mode: "merge_update",
        source: "upload",
        csvText: csvChunk,
        fileName,
        existingImportJobId: jobId,
        skipFinalize: true,
      });
      return json({
        ok: true,
        intent,
        imported: res.imported || 0,
        insertedCount: res.insertedCount || 0,
        updatedCount: res.updatedCount || 0,
        skippedCount: res.skippedCount || 0,
      });
    } catch (error) {
      return json({ ok: false, intent, error: importErrorMessage(error) }, 400);
    }
  }

  if (intent === "import_csv_finish") {
    const vendorId = String(form.get("vendorId") || "").trim();
    const jobId = String(form.get("jobId") || "").trim();
    const rawShippingDays = String(form.get("shippingDays") ?? DEFAULT_SHIPPING_DAYS).trim();
    const days = normalizeShippingDays(rawShippingDays);
    if (!OBJECT_ID.test(vendorId) || !OBJECT_ID.test(jobId)) {
      return json({ ok: false, intent, error: "Invalid import job." }, 400);
    }
    if (days == null) {
      return json(
        { ok: false, intent, error: "Shipping days must be a whole number of 1 or more." },
        400,
      );
    }
    const vendors = await loadScopedStoreVendors(session.shop);
    const target = vendors.find((v) => v.id === vendorId && v.ownerShop);
    if (!target) {
      return json({ ok: false, intent, error: "Private vendor not found." }, 404);
    }
    const job = await prisma.diamondImport.findUnique({
      where: { id: jobId },
      select: { vendorId: true },
    });
    if (!job || job.vendorId !== vendorId) {
      return json({ ok: false, intent, error: "Import job not found for this feed." }, 404);
    }
    const totalActive = await prisma.diamond.count({
      where: { vendorId, status: 1 },
    });
    const now = new Date();
    await Promise.all([
      prisma.vendor.update({
        where: { id: vendorId },
        data: { diamondCount: totalActive, lastImportAt: now },
      }),
      prisma.diamondImport.update({
        where: { id: jobId },
        data: { status: "COMPLETED", imported: totalActive, completedAt: now },
      }),
    ]);
    const [setting, scopedVendors] = await Promise.all([
      getStoreSetting(session.shop),
      loadScopedStoreVendors(session.shop),
    ]);
    const currentActive = resolveScopedVendorsForShop(
      scopedVendors,
      setting.vendorConfig,
      session.shop,
    );
    const nextSet = new Set(currentActive.map((vendor) => vendor.id));
    nextSet.add(vendorId);
    await updateMerchantStoneCenterConfig({
      admin,
      shop: session.shop,
      vendorConfig: normalizeVendorConfig({
        mode: "custom",
        enabledVendorIds: [...nextSet],
        disabledVendorIds: scopedVendors
          .map((vendor) => vendor.id)
          .filter((id) => !nextSet.has(id)),
        shippingDaysByVendor: {
          ...(setting.vendorConfig?.shippingDaysByVendor || {}),
          [vendorId]: days,
        },
      }),
    });
    clearCategoryFacetsCache();
    return json({
      ok: true,
      intent,
      vendorId,
      totalActive,
      message: `Imported ${totalActive.toLocaleString()} stones into ${target.name}.`,
    });
  }

  if (intent === "preview_csv" || intent === "import_csv") {
    const name = String(form.get("name") || "").trim() || "My Store Inventory";
    const stoneKeyInput = String(form.get("stoneKey") || "natural").trim();
    const feedUrl = String(form.get("feedUrl") || "").trim();
    let csvText = String(form.get("csvText") || "");
    const fileName = String(form.get("fileName") || "").trim() || null;
    const rawShippingDays = form.has("shippingDays")
      ? String(form.get("shippingDays") ?? "").trim()
      : String(DEFAULT_SHIPPING_DAYS);
    if (intent === "import_csv") {
      if (!rawShippingDays) {
        return json({ ok: false, error: "Shipping days cannot be blank." }, 400);
      }
      if (normalizeShippingDays(rawShippingDays) == null) {
        return json(
          { ok: false, error: "Shipping days must be a whole number of 1 or more." },
          400,
        );
      }
    }
    const parsedShippingDays =
      normalizeShippingDays(rawShippingDays) ?? DEFAULT_SHIPPING_DAYS;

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
        shippingDaysByVendor: {
          ...(setting.vendorConfig?.shippingDaysByVendor || {}),
          [created.id]: parsedShippingDays,
        },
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
    const nextShipping = { ...(setting.vendorConfig?.shippingDaysByVendor || {}) };
    delete nextShipping[vendorId];
    await updateMerchantStoneCenterConfig({
      admin,
      shop: session.shop,
      vendorConfig: normalizeVendorConfig({
        mode: setting.vendorConfig?.mode || "all",
        enabledVendorIds: nextActive.map((v) => v.id),
        disabledVendorIds: remaining
          .map((v) => v.id)
          .filter((id) => !nextActive.some((a) => a.id === id)),
        shippingDaysByVendor: nextShipping,
      }),
    });
    clearCategoryFacetsCache();
    return json({ ok: true, intent, message: `Deleted ${target.name}.` });
  }

  if (intent === "list_vendor_diamonds") {
    const vendorId = String(form.get("vendorId") || "").trim();
    if (!OBJECT_ID.test(vendorId)) {
      return json({ ok: false, intent, error: "Invalid vendor ID." }, 400);
    }
    const page = Math.max(1, Number.parseInt(String(form.get("page") || "1"), 10) || 1);
    const pageSize = Math.min(
      50,
      Math.max(1, Number.parseInt(String(form.get("pageSize") || "24"), 10) || 24),
    );
    const q = String(form.get("q") || "").trim();

    const [setting, vendors] = await Promise.all([
      getStoreSetting(session.shop),
      loadScopedStoreVendors(session.shop),
    ]);
    const target = vendors.find((v) => v.id === vendorId);
    if (!target) {
      return json({ ok: false, intent, error: "Vendor not found." }, 404);
    }

    const where = { vendorId, status: 1 };
    if (q) {
      where.OR = [
        { stockId: { contains: q, mode: "insensitive" } },
        { shape: { contains: q, mode: "insensitive" } },
        { reportNo: { contains: q, mode: "insensitive" } },
        { gemType: { contains: q, mode: "insensitive" } },
      ];
    }

    const skip = (page - 1) * pageSize;
    const [rows, totalCount] = await Promise.all([
      prisma.diamond.findMany({
        where,
        orderBy: [{ price: "asc" }, { id: "asc" }],
        skip,
        take: pageSize,
        select: {
          id: true,
          vendorId: true,
          stockId: true,
          stoneKey: true,
          shape: true,
          carats: true,
          color: true,
          intensity: true,
          gemType: true,
          clarity: true,
          cut: true,
          polish: true,
          symmetry: true,
          fluorescence: true,
          certificate: true,
          reportNo: true,
          price: true,
          image: true,
          maxDeliveryDays: true,
        },
      }),
      prisma.diamond.count({ where }),
    ]);

    const shippingDaysByVendor = normalizeVendorConfig(
      setting.vendorConfig,
    ).shippingDaysByVendor;
    const isPrivate = Boolean(target.ownerShop);
    const diamonds = rows.map((row) => {
      const base = {
        ...row,
        stoneKey: row.stoneKey || target.stoneKey,
        deliveryDays: resolveEffectiveDeliveryDays(row, shippingDaysByVendor),
      };
      return !isPrivate && setting.pricingConfig
        ? applyStorePricing(base, setting.pricingConfig)
        : base;
    });

    return json({
      ok: true,
      intent,
      vendorId,
      diamonds,
      totalCount,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
    });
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
      gridTemplateColumns="repeat(auto-fit, minmax(220px, 1fr))"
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
      <s-grid gridTemplateColumns="1fr 1fr" gap="small">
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
    markupLimits,
    showDeliveryDate,
  } = useLoaderData();
  const fetcher = useFetcher();
  const uploadFetcher = useFetcher();
  const revalidator = useRevalidator();
  const diamondsFetcher = useFetcher();
  const [viewingDiamondsVendor, setViewingDiamondsVendor] = useState(null);
  const [chunkProgress, setChunkProgress] = useState(null);
  const csvFileInputRef = useRef(null);
  const uploadTokenRef = useRef(null);
  const pendingUploadActionRef = useRef(null);
  const shopify = useAppBridge();

  const [activeCategory, setActiveCategory] = useState(stoneTypes[0]?.stoneKey);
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
  const [feedShippingDays, setFeedShippingDays] = useState(
    String(DEFAULT_SHIPPING_DAYS),
  );
  const [feedShippingError, setFeedShippingError] = useState("");
  const [csvText, setCsvText] = useState("");
  const [fileName, setFileName] = useState("");
  const [previewData, setPreviewData] = useState(null);
  const [previewTotalFileRows, setPreviewTotalFileRows] = useState(null);
  const [shippingModalOpen, setShippingModalOpen] = useState(false);
  const [editingShippingVendor, setEditingShippingVendor] = useState(null);
  const [shippingModalValue, setShippingModalValue] = useState(
    String(DEFAULT_SHIPPING_DAYS),
  );
  const [shippingModalError, setShippingModalError] = useState("");
  const [editFeedUrl, setEditFeedUrl] = useState("");
  const [replaceCsvText, setReplaceCsvText] = useState("");
  const [replaceFileName, setReplaceFileName] = useState("");
  const replaceFileInputRef = useRef(null);

  const openShippingModal = (vendor) => {
    setEditingShippingVendor(vendor);
    setShippingModalValue(
      String(vendor.shippingDays ?? DEFAULT_SHIPPING_DAYS),
    );
    setEditFeedUrl(String(vendor.feedUrl || ""));
    setReplaceCsvText("");
    setReplaceFileName("");
    setShippingModalError("");
    setShippingModalOpen(true);
  };

  const closeShippingModal = () => {
    setShippingModalOpen(false);
    setReplaceCsvText("");
    setReplaceFileName("");
    setShippingModalError("");
  };

  useEffect(() => {
    if (!shippingModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setShippingModalOpen(false);
        setShippingModalError("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shippingModalOpen]);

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
    } else if (
      (fetcher.data.intent === "save_vendor_shipping" ||
        fetcher.data.intent === "update_vendor_settings") &&
      fetcher.data.ok
    ) {
      setShippingModalOpen(false);
      setEditingShippingVendor(null);
      setReplaceCsvText("");
      setReplaceFileName("");
      setShippingModalError("");
    } else if (fetcher.data.intent === "import_csv" && fetcher.data.ok) {
      addFeedModalRef.current?.hideOverlay?.();
      setFeedName("");
      setFeedUrl("");
      setFeedShippingDays(String(DEFAULT_SHIPPING_DAYS));
      setFeedShippingError("");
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

  useEffect(() => {
    const pending = pendingUploadActionRef.current;
    if (!pending || uploadFetcher.state !== "idle") return;
    if (uploadFetcher.data === pending.previousData) return;

    pendingUploadActionRef.current = null;
    clearTimeout(pending.timeoutId);
    if (uploadFetcher.data && typeof uploadFetcher.data === "object") {
      pending.resolve(uploadFetcher.data);
    } else {
      pending.reject(new Error("The upload action returned no JSON data. Retry the same CSV."));
    }
  }, [uploadFetcher.data, uploadFetcher.state]);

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

  const filteredVendors = useMemo(
    () => vendors.filter((v) => v.stoneKey === activeCategory),
    [vendors, activeCategory],
  );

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

  const isBusy = fetcher.state !== "idle" || Boolean(chunkProgress);

  const runChunkedCsvUpload = async ({
    vendorId = "",
    name = "",
    stoneKey = "natural",
    shippingDays = String(DEFAULT_SHIPPING_DAYS),
    csvText: rawText,
    fileName: rawFileName = "",
  }) => {
    // Keep individual DB-backed requests short enough for the dev tunnel and
    // retain one token across retries so a lost response cannot create a
    // second vendor or import job.
    const split = splitCsvIntoChunks(rawText, 250_000);
    if (!split.chunks.length) {
      shopify?.toast?.show?.("CSV has no data rows to import.", { isError: true });
      return false;
    }
    const fingerprintPayload = JSON.stringify({
      vendorId,
      name,
      stoneKey,
      fileName: rawFileName,
      length: rawText.length,
      first: rawText.slice(0, 2048),
      last: rawText.slice(-2048),
    });
    let uploadFingerprint = `${vendorId}:${rawFileName}:${rawText.length}`;
    try {
      const fingerprint = await window.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(fingerprintPayload),
      );
      uploadFingerprint = Array.from(new Uint8Array(fingerprint), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
    } catch {
      // A file name, byte length and vendor still distinguish a pending retry.
    }
    let uploadSession =
      uploadTokenRef.current?.fingerprint === uploadFingerprint
        ? uploadTokenRef.current
        : null;
    if (!uploadSession) {
      try {
        const savedUpload = JSON.parse(
          window.sessionStorage.getItem("stone-center-pending-csv-upload") || "null",
        );
        if (savedUpload?.fingerprint === uploadFingerprint && OBJECT_ID.test(savedUpload.token)) {
          uploadSession = savedUpload;
        }
      } catch {
        // Continue with an in-memory token when session storage is unavailable.
      }
    }
    if (!uploadSession) {
      uploadSession = {
        fingerprint: uploadFingerprint,
        token: Array.from(
          window.crypto.getRandomValues(new Uint8Array(12)),
          (byte) => byte.toString(16).padStart(2, "0"),
        ).join(""),
      };
    }
    uploadTokenRef.current = uploadSession;
    const saveUploadSession = (session) => {
      uploadTokenRef.current = session;
      try {
        window.sessionStorage.setItem(
          "stone-center-pending-csv-upload",
          JSON.stringify(session),
        );
      } catch {
        // Upload remains retryable while this page stays open.
      }
    };
    saveUploadSession(uploadSession);

    const postIntent = async (payload, attempt = 1) => {
      const fd = new FormData();
      for (const [k, v] of Object.entries(payload)) {
        if (v != null) fd.append(k, String(v));
      }
      if (pendingUploadActionRef.current) {
        throw new Error("Another CSV upload request is still running.");
      }
      let data;
      try {
        data = await new Promise((resolve, reject) => {
          const pending = {
            previousData: uploadFetcher.data,
            resolve,
            reject,
            timeoutId: null,
          };
          pending.timeoutId = window.setTimeout(() => {
            if (pendingUploadActionRef.current === pending) {
              pendingUploadActionRef.current = null;
            }
            reject(new Error("The upload request timed out. Retry the same CSV."));
          }, 90_000);
          pendingUploadActionRef.current = pending;
          try {
            // React Router's fetcher handles embedded-app action requests and
            // their response protocol; a raw fetch can receive the app HTML shell.
            const submission = uploadFetcher.submit(fd, {
              method: "post",
              encType: "multipart/form-data",
            });
            submission?.catch?.((error) => {
              if (pendingUploadActionRef.current !== pending) return;
              pendingUploadActionRef.current = null;
              clearTimeout(pending.timeoutId);
              reject(error);
            });
          } catch (error) {
            clearTimeout(pending.timeoutId);
            pendingUploadActionRef.current = null;
            reject(error);
          }
        });
      } catch (error) {
        if (attempt < 4) {
          await new Promise((resolve) => setTimeout(resolve, 800 * attempt));
          return postIntent(payload, attempt + 1);
        }
        throw error;
      }
      if (!data?.ok) {
        throw new Error(data?.error || "The upload action failed without an error message.");
      }
      return data;
    };

    try {
      setChunkProgress({
        current: 0,
        total: split.chunks.length,
        rowsDone: 0,
        totalRows: split.totalRows,
      });

      const startPayload = {
        intent: "import_csv_start",
        ...(vendorId ? { vendorId } : {}),
        name,
        stoneKey,
        shippingDays,
        fileName: rawFileName,
      };
      let uploadToken = uploadSession.token;
      let started;
      try {
        started = await postIntent({ ...startPayload, uploadToken });
      } catch (error) {
        if (!String(error?.message || "").includes("Upload session does not match this feed.")) {
          throw error;
        }
        uploadSession = {
          fingerprint: uploadFingerprint,
          token: Array.from(
            window.crypto.getRandomValues(new Uint8Array(12)),
            (byte) => byte.toString(16).padStart(2, "0"),
          ).join(""),
        };
        uploadToken = uploadSession.token;
        saveUploadSession(uploadSession);
        started = await postIntent({ ...startPayload, uploadToken });
      }

      let rowsDone = 0;
      for (let i = 0; i < split.chunks.length; i += 1) {
        const chunk = split.chunks[i];
        try {
          await postIntent({
            intent: "import_csv_chunk",
            vendorId: started.vendorId,
            jobId: started.jobId,
            csvText: chunk.csvText,
            fileName: rawFileName,
          });
        } catch (chunkErr) {
          throw new Error(
            `Upload stopped at chunk ${i + 1} of ${split.chunks.length}, after ${rowsDone.toLocaleString()} rows: ${chunkErr?.message || "Upload error"}`,
          );
        }
        rowsDone += chunk.rowCount;
        setChunkProgress({
          current: i + 1,
          total: split.chunks.length,
          rowsDone,
          totalRows: split.totalRows,
        });
      }

      const finished = await postIntent({
        intent: "import_csv_finish",
        vendorId: started.vendorId,
        jobId: started.jobId,
        shippingDays,
      });
      setChunkProgress(null);
      uploadTokenRef.current = null;
      try {
        const savedUpload = JSON.parse(
          window.sessionStorage.getItem("stone-center-pending-csv-upload") || "null",
        );
        if (savedUpload?.token === uploadToken) {
          window.sessionStorage.removeItem("stone-center-pending-csv-upload");
        }
      } catch {
        // Session storage is optional; the upload has already completed.
      }
      revalidator.revalidate();
      shopify?.toast?.show?.(finished.message || "CSV import complete.");
      return true;
    } catch (err) {
      setChunkProgress(null);
      shopify?.toast?.show?.(err?.message || "Chunked CSV upload failed.", {
        isError: true,
      });
      return false;
    }
  };

  const handleCsvFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    uploadTokenRef.current = null;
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

  const activeMarkupRuleCount = stoneTypes.filter((st) => {
    const rule = savedNormalizedPricing.byCategory?.[st.stoneKey];
    if (!rule || rule.marginStatus === false) return false;
    return (
      (Array.isArray(rule.brackets) && rule.brackets.length > 0) ||
      (rule.marginPercent != null && Number(rule.marginPercent) > 0)
    );
  }).length;

  return (
    <s-page heading="Stone Center">
      <SaveBar id="wsc-stone-center-save-bar" open={pricingDirty}>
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
          <s-stack direction="inline" justifyContent="space-between" alignItems="center" gap="base" wrap>
            <s-stack direction="inline" gap="base large-300" wrap>
              <s-stack direction="block" gap="small-100">
                <s-text color="subdued" fontSize="small">Active Stones</s-text>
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
                <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                  <s-text color="subdued" fontSize="small">Markup Rules</s-text>
                  <InfoIconButton text="Categories with active runtime markup rules. CSV-uploaded private feeds use their own file pricing." />
                </div>
                <s-stack direction="inline" gap="small-100" alignItems="center">
                  <s-text fontSize="large" fontWeight="bold">
                    {activeMarkupRuleCount} / {stoneTypes.length}
                  </s-text>
                  <s-badge tone={activeMarkupRuleCount > 0 ? "success" : "neutral"}>
                    {activeMarkupRuleCount > 0 ? "Active" : "Off"}
                  </s-badge>
                </s-stack>
              </s-stack>
            </s-stack>

            <s-stack direction="inline" gap="small-100" alignItems="center" wrap>
              <s-switch
                label="Show delivery date on PDP"
                checked={Boolean(showDeliveryDate)}
                disabled={isBusy}
                onChange={(e) =>
                  fetcher.submit(
                    {
                      intent: "toggle_delivery_date",
                      enable: String(
                        Boolean(e.currentTarget?.checked ?? e.target?.checked),
                      ),
                    },
                    { method: "post" },
                  )
                }
              />
              <s-button variant="secondary" onClick={openFilterModal}>
                Filter Settings
              </s-button>
              <s-button variant="primary" onClick={openAddFeedModal}>
                Add CSV Feed
              </s-button>
            </s-stack>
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

            <s-grid gridTemplateColumns="repeat(auto-fit, minmax(220px, 1fr))" gap="base">
              <s-text-field
                label="CSV Feed URL (Optional)"
                value={feedUrl}
                placeholder="https://example.com/diamonds.csv"
                onInput={(e) => {
                  setFeedUrl(e.currentTarget?.value ?? e.target?.value ?? "");
                  setPreviewData(null);
                }}
              />
              <s-text-field
                label="Shipping Days"
                details="Base delivery days added to stones from this vendor."
                value={feedShippingDays}
                placeholder={String(DEFAULT_SHIPPING_DAYS)}
                error={feedShippingError || undefined}
                onInput={(e) => {
                  const nextVal = e.currentTarget?.value ?? e.target?.value ?? "";
                  setFeedShippingDays(nextVal);
                  if (feedShippingError) setFeedShippingError("");
                }}
              />
            </s-grid>

            <s-stack direction="block" gap="small-100">
              <s-text fontWeight="semibold" fontSize="small">
                Or Upload CSV File
              </s-text>
              <input
                ref={csvFileInputRef}
                type="file"
                accept=".csv"
                onChange={handleCsvFile}
                style={{ display: "none" }}
              />
              <s-stack direction="inline" gap="small" alignItems="center" wrap>
                <s-button
                  size="slim"
                  variant="secondary"
                  disabled={isBusy}
                  onClick={() => csvFileInputRef.current?.click()}
                >
                  <s-stack direction="inline" gap="small-100" alignItems="center">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                    <span>{fileName ? "Change CSV" : "Upload CSV"}</span>
                  </s-stack>
                </s-button>
                <s-text color="subdued" fontSize="small">
                  {fileName || "Accepts .csv files"}
                </s-text>
                {fileName && (
                  <s-button
                    size="slim"
                    variant="tertiary"
                    disabled={isBusy}
                    onClick={() => {
                      setFileName("");
                      setCsvText("");
                      setPreviewData(null);
                      setPreviewTotalFileRows(null);
                      if (csvFileInputRef.current) csvFileInputRef.current.value = "";
                    }}
                  >
                    Clear
                  </s-button>
                )}
              </s-stack>
            </s-stack>

            <s-stack direction="inline" gap="small" alignItems="center">
              <s-button
                variant="secondary"
                disabled={isBusy}
                onClick={() => {
                  const isSampled = csvText.length > 250_000;
                  const splitPreview = isSampled
                    ? splitCsvIntoChunks(csvText, 250_000)
                    : null;
                  setPreviewTotalFileRows(splitPreview ? splitPreview.totalRows : null);
                  const previewChunk = splitPreview
                    ? splitPreview.chunks[0]?.csvText || csvText
                    : csvText;
                  fetcher.submit(
                    {
                      intent: "preview_csv",
                      stoneKey: feedStoneKey,
                      feedUrl,
                      csvText: previewChunk,
                    },
                    { method: "post", encType: "multipart/form-data" },
                  );
                }}
              >
                Preview CSV
              </s-button>
              <s-button
                variant="primary"
                disabled={isBusy}
                onClick={async () => {
                  const trimmedDays = String(feedShippingDays ?? "").trim();
                  if (!trimmedDays) {
                    setFeedShippingError("Shipping days cannot be blank");
                    return;
                  }
                  if (normalizeShippingDays(trimmedDays) == null) {
                    setFeedShippingError("Enter a whole number of 1 or more");
                    return;
                  }
                  setFeedShippingError("");
                  // Show the tab the new feed will appear in.
                  setActiveCategory(feedStoneKey);
                  if (csvText.trim()) {
                    const ok = await runChunkedCsvUpload({
                      name: feedName,
                      stoneKey: feedStoneKey,
                      shippingDays: trimmedDays,
                      csvText,
                      fileName,
                    });
                    if (ok) {
                      addFeedModalRef.current?.hideOverlay?.();
                      setFeedName("");
                      setFeedUrl("");
                      setFeedShippingDays(String(DEFAULT_SHIPPING_DAYS));
                      setFeedShippingError("");
                      setCsvText("");
                      setFileName("");
                      setPreviewData(null);
                    }
                    return;
                  }
                  fetcher.submit(
                    {
                      intent: "import_csv",
                      name: feedName,
                      stoneKey: feedStoneKey,
                      feedUrl,
                      shippingDays: trimmedDays,
                      csvText,
                      fileName,
                    },
                    { method: "post", encType: "multipart/form-data" },
                  );
                }}
              >
                {chunkProgress
                  ? `Uploading ${Math.round((chunkProgress.rowsDone / Math.max(1, chunkProgress.totalRows)) * 100)}%…`
                  : "Import & Enable"}
              </s-button>
              <s-link href={`?downloadSample=${encodeURIComponent(feedStoneKey)}`} target="_blank">
                Download Sample CSV
              </s-link>
            </s-stack>

            {chunkProgress && (() => {
              const pct = Math.min(
                100,
                Math.round(
                  (chunkProgress.rowsDone / Math.max(1, chunkProgress.totalRows)) * 100,
                ),
              );
              return (
                <s-banner tone="info">
                  <s-stack direction="block" gap="small-100">
                    <s-stack direction="inline" justifyContent="space-between" alignItems="center">
                      <s-text fontWeight="semibold" fontSize="small">Uploading…</s-text>
                      <s-text fontWeight="semibold" fontSize="small">{pct}%</s-text>
                    </s-stack>
                    <div
                      style={{
                        width: "100%",
                        height: "6px",
                        borderRadius: "999px",
                        background: "#dbeafe",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: "100%",
                          borderRadius: "999px",
                          background: "#1d4ed8",
                          transition: "width 0.2s ease",
                        }}
                      />
                    </div>
                  </s-stack>
                </s-banner>
              );
            })()}

            {previewData && (
              <s-stack direction="block" gap="small">
                <s-banner tone={previewData.validRows > 0 ? "info" : "warning"}>
                  {previewTotalFileRows && previewTotalFileRows > previewData.totalRows
                    ? `Previewing first ${previewData.totalRows.toLocaleString()} of ${previewTotalFileRows.toLocaleString()} rows (${previewData.validRows.toLocaleString()} valid, ${previewData.skippedRows.toLocaleString()} skipped) for ${previewData.stoneDisplayName}.`
                    : `Found ${previewData.totalRows.toLocaleString()} rows (${previewData.validRows.toLocaleString()} valid, ${previewData.skippedRows.toLocaleString()} skipped) for ${previewData.stoneDisplayName}.`}
                </s-banner>

                {Array.isArray(previewData.missingRequiredHeaders) &&
                  previewData.missingRequiredHeaders.length > 0 && (
                    <s-banner tone="critical">
                      Missing required columns:{" "}
                      {previewData.missingRequiredHeaders.join(", ")}
                    </s-banner>
                  )}

                {Array.isArray(previewData.sampleNormalized) &&
                  previewData.sampleNormalized.length > 0 && (
                    <div
                      style={{
                        border: "1px solid #e5e7eb",
                        borderRadius: "8px",
                        overflow: "auto",
                        maxHeight: "260px",
                        background: "#ffffff",
                      }}
                    >
                      <table
                        style={{
                          width: "100%",
                          borderCollapse: "collapse",
                          fontSize: "12px",
                          color: "#303030",
                        }}
                      >
                        <thead>
                          <tr
                            style={{
                              background: "#f9fafb",
                              borderBottom: "1px solid #e5e7eb",
                              color: "#616161",
                              fontSize: "11px",
                              textAlign: "left",
                              position: "sticky",
                              top: 0,
                              zIndex: 1,
                            }}
                          >
                            <th style={{ padding: "8px 10px", fontWeight: 600 }}>Diamond</th>
                            <th style={{ padding: "8px 10px", fontWeight: 600 }}>Configuration</th>
                            <th style={{ padding: "8px 8px", fontWeight: 600 }}>Certificate</th>
                            <th style={{ padding: "8px 10px", fontWeight: 600, textAlign: "right" }}>
                              Price
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewData.sampleNormalized.map((row, idx) => {
                            const cert =
                              [row.certificate, row.reportNo].filter(Boolean).join(" ") || "—";
                            const specs = [
                              row.carats != null ? `${row.carats} ct` : null,
                              row.gemType || null,
                              row.intensity || null,
                              row.color ? `Color ${row.color}` : null,
                              row.clarity || null,
                              row.cut ? `Cut ${row.cut}` : null,
                              row.polish ? `Pol ${row.polish}` : null,
                              row.symmetry ? `Sym ${row.symmetry}` : null,
                              row.fluorescence ? `Flo ${row.fluorescence}` : null,
                            ].filter(Boolean);
                            const priceNum = Number(row.price);
                            const priceText = Number.isFinite(priceNum)
                              ? `$${priceNum.toLocaleString("en-US", {
                                  maximumFractionDigits: priceNum % 1 === 0 ? 0 : 2,
                                })}`
                              : "—";
                            return (
                              <tr
                                key={`${row.stockId || idx}-${idx}`}
                                style={{ borderBottom: "1px solid #f1f2f3" }}
                              >
                                <td style={{ padding: "7px 10px" }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: "160px" }}>
                                    {row.image ? (
                                      <img
                                        src={row.image}
                                        alt=""
                                        loading="lazy"
                                        style={{
                                          width: "32px",
                                          height: "32px",
                                          borderRadius: "6px",
                                          objectFit: "cover",
                                          border: "1px solid #e5e7eb",
                                          background: "#f9fafb",
                                          flexShrink: 0,
                                        }}
                                      />
                                    ) : (
                                      <span
                                        aria-hidden="true"
                                        style={{
                                          width: "32px",
                                          height: "32px",
                                          borderRadius: "6px",
                                          border: "1px solid #e5e7eb",
                                          background: "#f3f4f6",
                                          flexShrink: 0,
                                        }}
                                      />
                                    )}
                                    <div style={{ minWidth: 0 }}>
                                      <div style={{ fontWeight: 600, color: "#111827", whiteSpace: "nowrap" }}>
                                        {row.carats != null ? `${row.carats}ct ` : ""}
                                        {row.shape || row.gemType || "Stone"}
                                      </div>
                                      <div style={{ fontSize: "11px", color: "#6b7280", whiteSpace: "nowrap" }}>
                                        {row.stockId ? `SKU: ${row.stockId}` : "—"}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td style={{ padding: "7px 10px" }}>
                                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", maxWidth: "320px" }}>
                                    {specs.map((spec, sIdx) => (
                                      <span
                                        key={`${row.stockId || idx}-s-${sIdx}`}
                                        style={{
                                          padding: "2px 6px",
                                          borderRadius: "6px",
                                          background: "#f3f4f6",
                                          color: "#374151",
                                          fontSize: "11px",
                                          whiteSpace: "nowrap",
                                        }}
                                      >
                                        {spec}
                                      </span>
                                    ))}
                                  </div>
                                </td>
                                <td style={{ padding: "7px 8px", whiteSpace: "nowrap", color: "#4b5563" }}>
                                  {cert}
                                </td>
                                <td
                                  style={{
                                    padding: "7px 10px",
                                    whiteSpace: "nowrap",
                                    textAlign: "right",
                                    fontWeight: 600,
                                    fontVariantNumeric: "tabular-nums",
                                  }}
                                >
                                  {priceText}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
              </s-stack>
            )}
          </s-stack>
        </s-modal>

        <MarkupSettingsModal
          modalRef={markupModalRef}
          stoneTypes={stoneTypes}
          pricingConfig={pricingConfig}
          markupLimits={markupLimits}
          isSaving={isBusy}
          onClose={() => markupModalRef.current?.hideOverlay?.()}
          onSave={(nextPricing) =>
            fetcher.submit(
              {
                intent: "save_pricing",
                pricingJson: JSON.stringify(nextPricing),
              },
              { method: "post" },
            )
          }
        />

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

                <s-grid gridTemplateColumns="repeat(auto-fit, minmax(150px, 1fr))" gap="small" alignItems="end">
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

        {shippingModalOpen && (() => {
          const isPrivateFeed = Boolean(editingShippingVendor?.isPrivate);
          const isUrlFeed = isPrivateFeed && Boolean(editingShippingVendor?.hasFeedUrl);
          const savedShippingStr = String(
            editingShippingVendor?.shippingDays ?? DEFAULT_SHIPPING_DAYS,
          );
          const savedFeedUrl = String(editingShippingVendor?.feedUrl || "").trim();
          const trimmedShipping = String(shippingModalValue ?? "").trim();
          const trimmedUrl = String(editFeedUrl ?? "").trim();
          const shippingDirty = trimmedShipping !== savedShippingStr;
          const urlDirty = isUrlFeed && trimmedUrl !== "" && trimmedUrl !== savedFeedUrl;
          const csvDirty = isPrivateFeed && !isUrlFeed && Boolean(replaceCsvText.trim());
          const isModalDirty = shippingDirty || urlDirty || csvDirty;
          const handleReplaceCsvFile = (e) => {
            const file = e.target?.files?.[0];
            if (!file) return;
            uploadTokenRef.current = null;
            const reader = new FileReader();
            reader.onload = () => {
              setReplaceCsvText(String(reader.result || ""));
              setReplaceFileName(file.name);
              setShippingModalError("");
            };
            reader.readAsText(file);
          };
          const handleSaveShipping = async () => {
            if (!editingShippingVendor || !isModalDirty || isBusy) return;
            if (!trimmedShipping) {
              setShippingModalError("Shipping days cannot be blank");
              return;
            }
            const parsed = normalizeShippingDays(trimmedShipping);
            if (parsed == null) {
              setShippingModalError("Enter a whole number of 1 or more");
              return;
            }
            if (isUrlFeed && !trimmedUrl) {
              setShippingModalError("CSV feed URL cannot be blank");
              return;
            }
            setShippingModalError("");
            if (csvDirty) {
              const ok = await runChunkedCsvUpload({
                vendorId: editingShippingVendor.id,
                stoneKey: editingShippingVendor.stoneKey,
                shippingDays: String(parsed),
                csvText: replaceCsvText,
                fileName: replaceFileName,
              });
              if (ok) {
                setShippingModalOpen(false);
                setEditingShippingVendor(null);
                setReplaceCsvText("");
                setReplaceFileName("");
              }
              return;
            }
            const payload = {
              intent: "update_vendor_settings",
              vendorId: editingShippingVendor.id,
              shippingDays: String(parsed),
            };
            if (urlDirty) {
              payload.feedUrl = trimmedUrl;
            } else if (csvDirty) {
              payload.csvText = replaceCsvText;
              payload.fileName = replaceFileName;
            }
            fetcher.submit(payload, {
              method: "post",
              ...(csvDirty ? { encType: "multipart/form-data" } : {}),
            });
          };
          return (
            <div
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 1000,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "16px",
              }}
            >
              <button
                type="button"
                aria-label="Close shipping lead time modal"
                onClick={closeShippingModal}
                style={{
                  position: "fixed",
                  inset: 0,
                  border: "none",
                  background: "rgba(15, 23, 42, 0.36)",
                  cursor: "default",
                }}
              />
              <div
                id="wsc-shipping-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="wsc-shipping-modal-title"
                style={{
                  position: "relative",
                  zIndex: 1,
                  width: "100%",
                  maxWidth: isPrivateFeed ? "400px" : "360px",
                  background: "#ffffff",
                  borderRadius: "12px",
                  border: "1px solid #e3e3e3",
                  boxShadow: "0 12px 32px rgba(0, 0, 0, 0.14)",
                  overflow: "hidden",
                  fontFamily:
                    '-apple-system, BlinkMacSystemFont, "San Francisco", "Segoe UI", Roboto, sans-serif',
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    padding: "14px 16px",
                    borderBottom: "1px solid #ebebeb",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      minWidth: 0,
                    }}
                  >
                    <h2
                      id="wsc-shipping-modal-title"
                      style={{
                        margin: 0,
                        fontSize: "14px",
                        fontWeight: 600,
                        color: "#303030",
                        lineHeight: "20px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {isPrivateFeed ? "Feed Settings" : "Shipping Lead Time"}
                    </h2>
                    {editingShippingVendor?.name && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          background: "#f1f2f3",
                          color: "#616161",
                          fontSize: "11px",
                          fontWeight: 500,
                          lineHeight: "16px",
                          padding: "2px 8px",
                          borderRadius: "999px",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          maxWidth: "120px",
                        }}
                      >
                        {editingShippingVendor.name}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={closeShippingModal}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "24px",
                      height: "24px",
                      border: "none",
                      borderRadius: "6px",
                      background: "transparent",
                      color: "#616161",
                      fontSize: "18px",
                      lineHeight: 1,
                      cursor: "pointer",
                      flexShrink: 0,
                    }}
                  >
                    ×
                  </button>
                </div>

                <div style={{ padding: "16px" }}>
                  <label
                    htmlFor="wsc-shipping-days-input"
                    style={{
                      display: "block",
                      fontSize: "13px",
                      fontWeight: 500,
                      color: "#303030",
                      marginBottom: "6px",
                    }}
                  >
                    Shipping days
                  </label>
                  <div
                    style={{
                      position: "relative",
                      display: "flex",
                      alignItems: "center",
                    }}
                  >
                    <input
                      id="wsc-shipping-days-input"
                      type="number"
                      min="0"
                      step="1"
                      value={shippingModalValue}
                      placeholder={String(DEFAULT_SHIPPING_DAYS)}
                      onChange={(e) => {
                        setShippingModalValue(e.target.value);
                        if (shippingModalError) setShippingModalError("");
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSaveShipping();
                        }
                      }}
                      style={{
                        width: "100%",
                        height: "34px",
                        padding: "0 44px 0 10px",
                        borderRadius: "8px",
                        border: shippingModalError
                          ? "1px solid #d72c0d"
                          : "1px solid #c9cccf",
                        background: "#ffffff",
                        color: "#303030",
                        fontSize: "13px",
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                    />
                    <span
                      style={{
                        position: "absolute",
                        right: "10px",
                        fontSize: "12px",
                        color: "#8c9196",
                        pointerEvents: "none",
                        userSelect: "none",
                      }}
                    >
                      days
                    </span>
                  </div>
                  <p
                    style={{
                      margin: "6px 0 0",
                      fontSize: "12px",
                      lineHeight: "16px",
                      color: shippingModalError ? "#d72c0d" : "#616161",
                    }}
                  >
                    {shippingModalError ||
                      "Fallback delivery time when a stone has no individual lead time."}
                  </p>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      marginTop: "14px",
                      flexWrap: "nowrap",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "12px",
                        color: "#616161",
                        marginRight: "2px",
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                      }}
                    >
                      Presets
                    </span>
                    {[5, 10, 15, 20].map((presetDays) => {
                      const active =
                        trimmedShipping !== "" &&
                        Number(trimmedShipping) === presetDays;
                      return (
                        <button
                          key={presetDays}
                          type="button"
                          onClick={() => {
                            setShippingModalValue(String(presetDays));
                            setShippingModalError("");
                          }}
                          onMouseEnter={(e) => {
                            if (active) e.currentTarget.style.background = "#1a1a1a";
                            else e.currentTarget.style.background = "#f6f6f7";
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = active
                              ? "#303030"
                              : "#ffffff";
                          }}
                          style={{
                            flex: "1 1 0",
                            height: "28px",
                            padding: "0 6px",
                            borderRadius: "6px",
                            border: active
                              ? "1px solid #303030"
                              : "1px solid #d4d4d4",
                            background: active ? "#303030" : "#ffffff",
                            color: active ? "#ffffff" : "#303030",
                            fontSize: "12px",
                            fontWeight: 500,
                            cursor: "pointer",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {presetDays}d
                        </button>
                      );
                    })}
                  </div>

                  {isPrivateFeed && (
                    <div
                      style={{
                        marginTop: "14px",
                        paddingTop: "14px",
                        borderTop: "1px solid #ebebeb",
                      }}
                    >
                      {isUrlFeed ? (
                        <>
                          <label
                            htmlFor="wsc-edit-feed-url"
                            style={{
                              display: "block",
                              fontSize: "13px",
                              fontWeight: 500,
                              color: "#303030",
                              marginBottom: "6px",
                            }}
                          >
                            CSV feed URL
                          </label>
                          <input
                            id="wsc-edit-feed-url"
                            type="url"
                            value={editFeedUrl}
                            placeholder="https://example.com/diamonds.csv"
                            onChange={(e) => {
                              setEditFeedUrl(e.target.value);
                              if (shippingModalError) setShippingModalError("");
                            }}
                            style={{
                              width: "100%",
                              height: "34px",
                              padding: "0 10px",
                              borderRadius: "8px",
                              border: "1px solid #c9cccf",
                              background: "#ffffff",
                              color: "#303030",
                              fontSize: "12.5px",
                              outline: "none",
                              boxSizing: "border-box",
                            }}
                          />
                          <p
                            style={{
                              margin: "6px 0 0",
                              fontSize: "12px",
                              lineHeight: "16px",
                              color: "#616161",
                            }}
                          >
                            Updating the URL replaces stones on save.
                          </p>
                        </>
                      ) : (
                        <div>
                          <div
                            style={{
                              fontSize: "13px",
                              fontWeight: 500,
                              color: "#303030",
                              marginBottom: "6px",
                            }}
                          >
                            Replace CSV file
                          </div>
                          <input
                            ref={replaceFileInputRef}
                            type="file"
                            accept=".csv"
                            onChange={handleReplaceCsvFile}
                            style={{ display: "none" }}
                          />
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: "10px",
                              padding: "8px 10px",
                              borderRadius: "8px",
                              border: "1px dashed #c9cccf",
                              background: "#fafafa",
                            }}
                          >
                            <div style={{ minWidth: 0 }}>
                              <div
                                style={{
                                  fontSize: "12px",
                                  fontWeight: 500,
                                  color: replaceFileName ? "#111827" : "#4b5563",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {replaceFileName ||
                                  editingShippingVendor?.lastFileName ||
                                  "Uploaded CSV"}
                              </div>
                              <div style={{ fontSize: "11px", color: "#616161" }}>
                                {replaceFileName
                                  ? "Ready to replace on save"
                                  : "Replaces current snapshot in-place"}
                              </div>
                            </div>
                            <s-button
                              size="slim"
                              variant="secondary"
                              disabled={isBusy}
                              onClick={() => replaceFileInputRef.current?.click()}
                            >
                              <s-stack direction="inline" gap="small-100" alignItems="center">
                                <svg
                                  width="13"
                                  height="13"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="1.9"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                  <polyline points="17 8 12 3 7 8" />
                                  <line x1="12" y1="3" x2="12" y2="15" />
                                </svg>
                                <span>Re-upload CSV</span>
                              </s-stack>
                            </s-button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: "8px",
                    padding: "12px 16px",
                    borderTop: "1px solid #ebebeb",
                    background: "#fafafa",
                  }}
                >
                  <button
                    type="button"
                    onClick={closeShippingModal}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "#f6f6f7";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "#ffffff";
                    }}
                    style={{
                      height: "30px",
                      padding: "0 12px",
                      borderRadius: "8px",
                      border: "1px solid #d4d4d4",
                      background: "#ffffff",
                      color: "#303030",
                      fontSize: "12px",
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!isModalDirty || isBusy}
                    onClick={handleSaveShipping}
                    onMouseEnter={(e) => {
                      if (!isModalDirty || isBusy) return;
                      e.currentTarget.style.background = "#1a1a1a";
                    }}
                    onMouseLeave={(e) => {
                      if (!isModalDirty || isBusy) return;
                      e.currentTarget.style.background = "#303030";
                    }}
                    style={{
                      height: "30px",
                      padding: "0 14px",
                      borderRadius: "8px",
                      border: "1px solid transparent",
                      background:
                        !isModalDirty || isBusy ? "#e5e5e5" : "#303030",
                      color:
                        !isModalDirty || isBusy ? "#8c9196" : "#ffffff",
                      fontSize: "12px",
                      fontWeight: 500,
                      cursor:
                        !isModalDirty || isBusy ? "not-allowed" : "pointer",
                    }}
                  >
                    {isBusy ? (urlDirty || csvDirty ? "Syncing…" : "Saving…") : "Save"}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        <VendorDiamondsModal
          vendor={viewingDiamondsVendor}
          data={
            diamondsFetcher.data?.vendorId === viewingDiamondsVendor?.id
              ? diamondsFetcher.data
              : null
          }
          loading={diamondsFetcher.state !== "idle"}
          onClose={() => setViewingDiamondsVendor(null)}
          onQueryChange={(nextPage, q) => {
            if (!viewingDiamondsVendor) return;
            diamondsFetcher.submit(
              {
                intent: "list_vendor_diamonds",
                vendorId: viewingDiamondsVendor.id,
                page: String(nextPage),
                pageSize: "24",
                q: q || "",
              },
              { method: "post" },
            );
          }}
        />

        <s-section heading="Vendors & Sample Diamonds">
          <s-stack direction="block" gap="base">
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
                <s-table-header>Stones</s-table-header>
                <s-table-header>Actions</s-table-header>
                <s-table-header>Edit</s-table-header>
                <s-table-header>Storefront</s-table-header>
              </s-table-header-row>
              <s-table-body>
                {filteredVendors.map((v) => (
                  <s-table-row key={v.id}>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small-100" alignItems="center">
                        <s-text fontWeight="semibold">{v.name}</s-text>
                        {v.sample &&
                          String(v.name || "").trim().toLowerCase() !== "sample" && (
                            <s-badge tone="info">Sample</s-badge>
                          )}
                        {v.isPrivate && <s-badge tone="success">Private CSV</s-badge>}
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>
                      <s-button
                        size="slim"
                        variant="tertiary"
                        onClick={() => setViewingDiamondsVendor(v)}
                      >
                        <span
                          style={{
                            textDecoration: "underline",
                            textUnderlineOffset: "2px",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {Number(v.diamondCount || 0).toLocaleString()}
                        </span>
                      </s-button>
                    </s-table-cell>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small-100" alignItems="center">
                        {isVendorMarkupEligible(v) && (
                          <s-button
                            size="slim"
                            variant={
                              pricingScope === `vendor:${v.id}` ? "primary" : "tertiary"
                            }
                            onClick={() => openMarkupModal(`vendor:${v.id}`)}
                          >
                            {pricingDraft.byVendor?.[v.id]?.marginPercent != null &&
                            pricingDraft.byVendor?.[v.id]?.marginPercent !== ""
                              ? `Markup (+${pricingDraft.byVendor[v.id].marginPercent}%)`
                              : "Markup"}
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
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>
                      <s-stack direction="inline" gap="small-100" alignItems="center">
                        {v.isPrivate && v.hasFeedUrl && (
                          <s-button
                            size="slim"
                            variant="tertiary"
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
                        <s-button
                          size="slim"
                          variant="tertiary"
                          disabled={isBusy}
                          aria-label={
                            v.isPrivate
                              ? v.hasFeedUrl
                                ? "Edit shipping lead time or change CSV URL"
                                : "Edit shipping lead time or re-upload CSV"
                              : "Edit shipping lead time"
                          }
                          title={
                            v.isPrivate
                              ? v.hasFeedUrl
                                ? "Edit shipping lead time or change CSV URL"
                                : "Edit shipping lead time or re-upload CSV"
                              : "Edit shipping lead time"
                          }
                          onClick={() => openShippingModal(v)}
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </s-button>
                      </s-stack>
                    </s-table-cell>
                    <s-table-cell>
                      <s-switch
                        accessibilityLabel={`Toggle ${v.name} on storefront`}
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
