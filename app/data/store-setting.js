import process from "node:process";
import prisma from "../db.server.js";
import { normalizeEnabledCategories } from "../lib/storefront-categories.js";
import { normalizeStripStyle } from "../lib/byor-strips.js";
import { normalizeCustomization } from "../lib/storefront-customization.js";
import {
  normalizeFilterConfig,
  normalizePricingConfig,
  normalizeRingCollections,
  normalizeVendorConfig,
} from "../lib/store-config.js";

const GET_COLLECTIONS_QUERY = `#graphql
  query GetStoreCollections($first: Int!, $after: String) {
    collections(first: $first, after: $after, sortKey: TITLE) {
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        id
        title
        handle
        productsCount {
          count
        }
      }
    }
  }
`;

const GET_NODES_BY_IDS_QUERY = `#graphql
  query GetStoreNodesByIds($ids: [ID!]!) {
    nodes(ids: $ids) {
      __typename
      ... on Collection {
        id
        title
        handle
      }
      ... on Page {
        id
        title
        handle
      }
    }
  }
`;

const GET_SHOP_ID_QUERY = `#graphql
  query GetShopMetafieldOwner {
    shop {
      id
    }
  }
`;

const SET_SHOP_METAFIELD_MUTATION = `#graphql
  mutation SyncStoreSettingMetafield($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields {
        id
        namespace
        key
      }
      userErrors {
        field
        message
      }
    }
  }
`;

const GET_PREVIEW_CONTEXT_QUERY = `#graphql
  query GetPreviewContext($ids: [ID!]!) {
    shop {
      currencyCode
    }
    nodes(ids: $ids) {
      ... on Collection {
        products(first: 1) {
          nodes {
            id
            title
            vendor
            featuredMedia {
              preview {
                image {
                  url
                }
              }
            }
            variants(first: 10) {
              nodes {
                id
                title
                price
                availableForSale
              }
            }
          }
        }
      }
    }
  }
`;

const GET_MAIN_THEME_EMBED_QUERY = `#graphql
  query GetMainThemeEmbedStatus {
    themes(roles: [MAIN], first: 1) {
      nodes {
        id
        name
        files(filenames: ["config/settings_data.json"]) {
          nodes {
            filename
            body {
              ... on OnlineStoreThemeFileBodyText {
                content
              }
            }
          }
        }
      }
    }
  }
`;

export function toNumericId(gid) {
  if (typeof gid !== "string" || !gid) return "";
  const parts = gid.split("/");
  return parts[parts.length - 1] || "";
}

export function normalizeShop(shop) {
  if (typeof shop !== "string") return "";
  return shop.trim().toLowerCase().replace(/\/+$/, "");
}

export function getAppBaseUrl() {
  return (
    process.env.SHOPIFY_APP_URL ||
    process.env.RENDER_EXTERNAL_URL ||
    ""
  ).replace(/\/+$/, "");
}

export function serializeStoreSetting(record, shop = "") {
  const ringCollectionId = record?.ringCollectionId ?? "";
  const ringCollectionHandle = record?.ringCollectionHandle ?? "";
  const primaryFallback = ringCollectionId
    ? {
        id: ringCollectionId,
        numericId: record?.ringCollectionNumericId ?? toNumericId(ringCollectionId),
        handle: ringCollectionHandle,
        title: record?.ringCollectionTitle ?? "",
      }
    : null;
  const ringCollections = normalizeRingCollections(record?.ringCollections, primaryFallback);
  const primary = ringCollections.find((c) => c.isPrimary) || primaryFallback;
  const customization = normalizeCustomization(
    record?.customization,
    record?.stripStyle,
  );
  const resolvedId = primary?.id ?? "";
  const resolvedHandle = primary?.handle ?? "";
  return {
    shop: record?.shop ?? normalizeShop(shop),
    builderEnabled: record?.builderEnabled ?? true,
    stripStyle: customization.stripStyle,
    customization,
    ringCollectionId: resolvedId,
    ringCollectionNumericId: primary?.numericId ?? toNumericId(resolvedId),
    ringCollectionHandle: resolvedHandle,
    ringCollectionUrl: resolvedHandle
      ? `/collections/${resolvedHandle}`
      : "",
    ringCollectionTitle: primary?.title ?? "",
    ringCollections,
    enabledCategories: normalizeEnabledCategories(record?.enabledCategories),
    pages:
      record?.pages && typeof record.pages === "object" ? record.pages : {},
    vendorConfig: normalizeVendorConfig(record?.vendorConfig),
    filterConfig: normalizeFilterConfig(record?.filterConfig),
    pricingConfig: normalizePricingConfig(record?.pricingConfig),
    autoCreatePages: record?.autoCreatePages ?? true,
    pagesProvisionedAt: record?.pagesProvisionedAt?.toISOString?.() ?? null,
  };
}

function hasStoreSettingField(fieldName) {
  try {
    return Boolean(
      prisma?._runtimeDataModel?.models?.StoreSetting?.fields?.some?.(
        (f) => f.name === fieldName,
      ),
    );
  } catch {
    return false;
  }
}

async function readRawStoreSettingExtras(domain) {
  try {
    const res = await prisma.$runCommandRaw({
      find: "StoreSetting",
      filter: { shop: domain },
      projection: {
        stripStyle: 1,
        customization: 1,
        ringCollections: 1,
        vendorConfig: 1,
        filterConfig: 1,
        pricingConfig: 1,
      },
      limit: 1,
    });
    const doc = res?.cursor?.firstBatch?.[0];
    return {
      stripStyle: doc?.stripStyle ?? "1",
      customization: doc?.customization ?? null,
      ringCollections: doc?.ringCollections ?? null,
      vendorConfig: doc?.vendorConfig ?? null,
      filterConfig: doc?.filterConfig ?? null,
      pricingConfig: doc?.pricingConfig ?? null,
    };
  } catch {
    return {
      stripStyle: "1",
      customization: null,
      ringCollections: null,
      vendorConfig: null,
      filterConfig: null,
      pricingConfig: null,
    };
  }
}

async function writeRawStoreSettingFields(domain, fields) {
  await prisma.$runCommandRaw({
    update: "StoreSetting",
    updates: [
      {
        q: { shop: domain },
        u: { $set: fields },
      },
    ],
  });
}

async function hydrateAndSerializeSetting(record, domain) {
  if (!record) return serializeStoreSetting(null, domain);
  const missingStrip = record.stripStyle == null && !hasStoreSettingField("stripStyle");
  const missingCustom = record.customization == null && !hasStoreSettingField("customization");
  const missingRingCols = record.ringCollections == null && !hasStoreSettingField("ringCollections");
  const missingVendorCfg = record.vendorConfig == null && !hasStoreSettingField("vendorConfig");
  const missingFilterCfg = record.filterConfig == null && !hasStoreSettingField("filterConfig");
  const missingPricingCfg = record.pricingConfig == null && !hasStoreSettingField("pricingConfig");
  if (missingStrip || missingCustom || missingRingCols || missingVendorCfg || missingFilterCfg || missingPricingCfg) {
    const extras = await readRawStoreSettingExtras(domain);
    return serializeStoreSetting(
      {
        ...record,
        stripStyle: record.stripStyle ?? extras.stripStyle,
        customization: record.customization ?? extras.customization,
        ringCollections: record.ringCollections ?? extras.ringCollections,
        vendorConfig: record.vendorConfig ?? extras.vendorConfig,
        filterConfig: record.filterConfig ?? extras.filterConfig,
        pricingConfig: record.pricingConfig ?? extras.pricingConfig,
      },
      domain,
    );
  }
  return serializeStoreSetting(record, domain);
}

/** Reads StoreSetting for one shop, returning safe defaults if not yet saved. */
export async function getStoreSetting(shop) {
  const domain = normalizeShop(shop);
  if (!domain) return serializeStoreSetting(null, "");
  try {
    const record = await prisma.storeSetting.findUnique({
      where: { shop: domain },
    });
    return await hydrateAndSerializeSetting(record, domain);
  } catch (error) {
    console.error("[store-setting] Failed to read StoreSetting:", error);
    return serializeStoreSetting(null, domain);
  }
}

/**
 * Reads StoreSetting for public storefront requests: `null` when the shop has
 * never installed the app, and a throw when the read fails. `getStoreSetting`
 * falls back to defaults in both cases, and defaults have no markup, so using it
 * publicly would expose supplier prices.
 */
export async function getInstalledStoreSetting(shop) {
  const domain = normalizeShop(shop);
  if (!domain) return null;
  const record = await prisma.storeSetting.findUnique({ where: { shop: domain } });
  return record ? hydrateAndSerializeSetting(record, domain) : null;
}

/** Creates the initial StoreSetting row on install if absent (idempotent). */
export async function ensureStoreSetting(shop) {
  const domain = normalizeShop(shop);
  if (!domain) return null;
  try {
    const record = await prisma.storeSetting.upsert({
      where: { shop: domain },
      update: {},
      create: {
        shop: domain,
        builderEnabled: true,
        autoCreatePages: true,
        pages: {},
      },
    });
    return await hydrateAndSerializeSetting(record, domain);
  } catch (error) {
    console.error("[store-setting] Failed to ensure StoreSetting:", error);
    return null;
  }
}

/** Saves the primary Ring Collection (by ID), builderEnabled toggle, visible categories, and optional customization/stripStyle. */
export async function upsertStoreSetting({
  shop,
  ringCollection,
  ringCollections,
  builderEnabled = true,
  enabledCategories,
  stripStyle,
  customization,
}) {
  const domain = normalizeShop(shop);
  if (!domain) throw new Error("Missing shop domain.");

  const normalizedRingCols = normalizeRingCollections(
    Array.isArray(ringCollections) ? ringCollections : undefined,
    ringCollection?.id ? ringCollection : null,
  );
  const primaryCol = normalizedRingCols.find((c) => c.isPrimary) || ringCollection || null;
  const collectionId = primaryCol?.id || null;
  const data = {
    builderEnabled: Boolean(builderEnabled),
    ringCollectionId: collectionId,
    ringCollectionNumericId: collectionId ? toNumericId(collectionId) : null,
    ringCollectionHandle: primaryCol?.handle || null,
    ringCollectionTitle: primaryCol?.title || null,
  };
  if (hasStoreSettingField("ringCollections")) {
    data.ringCollections = normalizedRingCols;
  }
  if (enabledCategories && typeof enabledCategories === "object") {
    data.enabledCategories = normalizeEnabledCategories(enabledCategories);
  }

  const hasCustomPatch = customization && typeof customization === "object";
  const hasExplicitStrip = stripStyle !== undefined && stripStyle !== null && String(stripStyle).trim() !== "";
  const normalizedStrip = hasExplicitStrip ? normalizeStripStyle(stripStyle) : null;
  if (normalizedStrip && hasStoreSettingField("stripStyle")) {
    data.stripStyle = normalizedStrip;
  }

  const record = await prisma.storeSetting.upsert({
    where: { shop: domain },
    update: data,
    create: {
      shop: domain,
      autoCreatePages: true,
      pages: {},
      enabledCategories: normalizeEnabledCategories(enabledCategories),
      ...data,
    },
  });

  const hydrated = await hydrateAndSerializeSetting(record, domain);
  const rawExtrasToSave = {};
  if (!hasStoreSettingField("ringCollections")) {
    rawExtrasToSave.ringCollections = normalizedRingCols;
  }
  if (normalizedStrip || hasCustomPatch) {
    const updatedCustom = normalizeCustomization(
      {
        ...hydrated.customization,
        ...(hasCustomPatch ? customization : {}),
        ...(normalizedStrip ? { stripStyle: normalizedStrip } : {}),
      },
      normalizedStrip || hydrated.stripStyle,
    );
    if (!hasStoreSettingField("stripStyle") || !hasStoreSettingField("customization")) {
      rawExtrasToSave.stripStyle = updatedCustom.stripStyle;
      rawExtrasToSave.customization = updatedCustom;
    } else {
      await prisma.storeSetting.update({
        where: { shop: domain },
        data: { stripStyle: updatedCustom.stripStyle, customization: updatedCustom },
      });
    }
    if (Object.keys(rawExtrasToSave).length > 0) {
      await writeRawStoreSettingFields(domain, rawExtrasToSave);
    }
    return {
      ...hydrated,
      ringCollections: normalizedRingCols,
      stripStyle: updatedCustom.stripStyle,
      customization: updatedCustom,
    };
  }
  if (Object.keys(rawExtrasToSave).length > 0) {
    await writeRawStoreSettingFields(domain, rawExtrasToSave);
  }
  return { ...hydrated, ringCollections: normalizedRingCols };
}

/**
 * Updates store-level Vendor feeds, Filter visibility/bounds, and Read-time Pricing presets
 * from Super Admin (`/admin/stores`), and best-effort syncs the Shop Metafield if online/offline auth exists.
 */
export async function updateShopStoreSettingsFromAdmin({
  shop,
  vendorConfig,
  filterConfig,
  pricingConfig,
}) {
  const domain = normalizeShop(shop);
  if (!domain) throw new Error("Missing shop domain.");

  await ensureStoreSetting(domain);
  const patch = {};
  if (vendorConfig !== undefined) patch.vendorConfig = normalizeVendorConfig(vendorConfig);
  if (filterConfig !== undefined) patch.filterConfig = normalizeFilterConfig(filterConfig);
  if (pricingConfig !== undefined) patch.pricingConfig = normalizePricingConfig(pricingConfig);

  if (Object.keys(patch).length > 0) {
    const canPrismaWrite = Object.keys(patch).every((k) => hasStoreSettingField(k));
    if (canPrismaWrite) {
      await prisma.storeSetting.update({ where: { shop: domain }, data: patch });
    } else {
      await writeRawStoreSettingFields(domain, patch);
    }
  }

  const saved = await getStoreSetting(domain);

  try {
    const { unauthenticated } = await import("../shopify.server.js");
    const ctx = await unauthenticated.admin(domain);
    if (ctx?.admin) {
      await syncStoreSettingMetafield(ctx.admin, saved);
    }
  } catch {
    // Offline Shopify token may be absent or rotated; MongoDB StoreSetting remains authoritative.
  }

  return saved;
}

/**
 * Updates merchant-controlled Stone Center settings (`vendorConfig` & `pricingConfig`)
 * and syncs the Shop Metafield using the authenticated merchant `admin` client.
 */
export async function updateMerchantStoneCenterConfig({
  admin,
  shop,
  vendorConfig,
  pricingConfig,
  filterConfig,
}) {
  const domain = normalizeShop(shop);
  if (!domain) throw new Error("Missing shop domain.");

  await ensureStoreSetting(domain);
  const patch = {};
  if (vendorConfig !== undefined) patch.vendorConfig = normalizeVendorConfig(vendorConfig);
  if (pricingConfig !== undefined) patch.pricingConfig = normalizePricingConfig(pricingConfig);
  if (filterConfig !== undefined) patch.filterConfig = normalizeFilterConfig(filterConfig);

  if (Object.keys(patch).length > 0) {
    const canPrismaWrite = Object.keys(patch).every((k) => hasStoreSettingField(k));
    if (canPrismaWrite) {
      await prisma.storeSetting.update({ where: { shop: domain }, data: patch });
    } else {
      await writeRawStoreSettingFields(domain, patch);
    }
  }

  const saved = await getStoreSetting(domain);
  if (admin) {
    await syncStoreSettingMetafield(admin, saved);
  }
  return saved;
}

/** Updates full Storefront Customization payload alongside `stripStyle` safely. */
export async function updateStoreCustomization({ shop, customization }) {
  const domain = normalizeShop(shop);
  if (!domain) throw new Error("Missing shop domain.");

  const current = await getStoreSetting(domain);
  const nextCustom = normalizeCustomization(
    { ...current.customization, ...(customization && typeof customization === "object" ? customization : {}) },
    current.stripStyle,
  );
  const canUseTypedFields =
    hasStoreSettingField("stripStyle") && hasStoreSettingField("customization");

  if (canUseTypedFields) {
    try {
      const record = await prisma.storeSetting.upsert({
        where: { shop: domain },
        update: {
          stripStyle: nextCustom.stripStyle,
          customization: nextCustom,
        },
        create: {
          shop: domain,
          builderEnabled: true,
          stripStyle: nextCustom.stripStyle,
          customization: nextCustom,
          autoCreatePages: true,
          pages: {},
        },
      });
      return hydrateAndSerializeSetting(record, domain);
    } catch (error) {
      const msg = String(error?.message || "");
      if (!msg.includes("stripStyle") && !msg.includes("customization")) throw error;
    }
  }

  const baseRecord = await prisma.storeSetting.upsert({
    where: { shop: domain },
    update: {},
    create: {
      shop: domain,
      builderEnabled: true,
      autoCreatePages: true,
      pages: {},
    },
  });
  await writeRawStoreSettingFields(domain, {
    stripStyle: nextCustom.stripStyle,
    customization: nextCustom,
  });

  return serializeStoreSetting(
    { ...baseRecord, stripStyle: nextCustom.stripStyle, customization: nextCustom },
    domain,
  );
}

/** Updates only the active BYOR strip design style (`"1"`..`"5"`) for a shop. */
export async function updateStoreStripStyle({ shop, stripStyle }) {
  return updateStoreCustomization({
    shop,
    customization: { stripStyle: normalizeStripStyle(stripStyle) },
  });
}

/** Persists ID-mapped storefront pages (`{ natural: { id, numericId, title, url }, ... }`). */
export async function saveProvisionedPages(shop, pagesMap) {
  const domain = normalizeShop(shop);
  if (!domain) return null;
  try {
    const now = new Date();
    const record = await prisma.storeSetting.upsert({
      where: { shop: domain },
      update: { pages: pagesMap, pagesProvisionedAt: now },
      create: {
        shop: domain,
        builderEnabled: true,
        autoCreatePages: true,
        pages: pagesMap,
        pagesProvisionedAt: now,
      },
    });
    return hydrateAndSerializeSetting(record, domain);
  } catch (error) {
    console.error("[store-setting] Failed to save provisioned pages:", error);
    return null;
  }
}

/**
 * Refreshes live handles, titles, and URLs from Shopify strictly by stored
 * Page IDs and Ring Collection ID (so renamed slugs always stay accurate).
 */
export async function refreshStoreSettingFromShopify(admin, shop) {
  const current = await getStoreSetting(shop);
  if (!admin?.graphql) return current;

  const ids = [];
  if (current.ringCollectionId) ids.push(current.ringCollectionId);
  for (const entry of Object.values(current.pages || {})) {
    if (entry?.id) ids.push(entry.id);
  }
  if (!ids.length) return current;

  try {
    const res = await admin.graphql(GET_NODES_BY_IDS_QUERY, {
      variables: { ids },
    });
    const payload = await res.json();
    const nodes = payload?.data?.nodes ?? [];
    const byId = new Map(nodes.filter(Boolean).map((n) => [n.id, n]));

    let changed = false;
    const updateData = {};

    if (current.ringCollectionId) {
      const col = byId.get(current.ringCollectionId);
      if (
        col &&
        (col.handle !== current.ringCollectionHandle ||
          col.title !== current.ringCollectionTitle)
      ) {
        updateData.ringCollectionHandle = col.handle;
        updateData.ringCollectionTitle = col.title;
        changed = true;
      }
    }

    const nextPages = { ...(current.pages || {}) };
    for (const [key, entry] of Object.entries(nextPages)) {
      if (!entry?.id) continue;
      const node = byId.get(entry.id);
      if (node) {
        const nextUrl = `/pages/${node.handle}`;
        if (nextUrl !== entry.url || node.title !== entry.title) {
          nextPages[key] = {
            id: node.id,
            numericId: toNumericId(node.id),
            title: node.title,
            url: nextUrl,
          };
          changed = true;
        }
      } else if (Array.isArray(payload?.data?.nodes) && !payload.errors) {
        // The merchant deleted this page: forget it, so the app creates it again.
        delete nextPages[key];
        changed = true;
      }
    }
    if (changed) {
      updateData.pages = nextPages;
      const updated = await prisma.storeSetting.update({
        where: { shop: normalizeShop(shop) },
        data: updateData,
      });
      const serialized = await hydrateAndSerializeSetting(updated, shop);
      await syncStoreSettingMetafield(admin, serialized);
      return serialized;
    }

    // Keep Shop Metafield appUrl aligned with active server / tunnel URL on Dashboard loads
    if (getAppBaseUrl()) {
      await syncStoreSettingMetafield(admin, current);
    }
  } catch (error) {
    console.error("[store-setting] Failed to refresh nodes by ID:", error);
  }

  return current;
}

/** Fetches all collections from the Shopify store (capped safely at 500). */
export async function fetchAllShopifyCollections(admin) {
  if (!admin?.graphql) return [];
  const all = [];
  let after = null;
  let pages = 0;

  try {
    while (pages < 5) {
      const response = await admin.graphql(GET_COLLECTIONS_QUERY, {
        variables: { first: 100, after },
      });
      const payload = await response.json();
      const connection = payload?.data?.collections;
      const nodes = connection?.nodes ?? [];

      for (const node of nodes) {
        all.push({
          id: node.id,
          numericId: toNumericId(node.id),
          title: node.title,
          handle: node.handle,
          url: `/collections/${node.handle}`,
          productsCount: node.productsCount?.count ?? 0,
        });
      }

      if (
        !connection?.pageInfo?.hasNextPage ||
        !connection?.pageInfo?.endCursor
      ) {
        break;
      }
      after = connection.pageInfo.endCursor;
      pages += 1;
    }
  } catch (error) {
    console.error(
      "[store-setting] Failed to fetch Shopify collections:",
      error,
    );
  }

  return all;
}

/** The `diamond_builder.store_setting` payload read by `dr-builder.liquid` and the Customize live preview. */
export function buildStorefrontSettingPayload(setting) {
  const customization = normalizeCustomization(
    setting.customization,
    setting.stripStyle,
  );
  return {
    appUrl: getAppBaseUrl(),
    builderEnabled: Boolean(setting.builderEnabled),
    stripStyle: customization.stripStyle,
    customization,
    ringCollectionId: setting.ringCollectionId || "",
    ringCollectionNumericId:
      setting.ringCollectionNumericId ||
      toNumericId(setting.ringCollectionId),
    ringCollectionHandle: setting.ringCollectionHandle || "",
    ringCollectionUrl: setting.ringCollectionUrl || "",
    ringCollectionTitle: setting.ringCollectionTitle || "",
    ringCollections: Array.isArray(setting.ringCollections)
      ? setting.ringCollections
      : [],
    enabledCategories: normalizeEnabledCategories(setting.enabledCategories),
    filterConfig: normalizeFilterConfig(setting.filterConfig),
    pages: setting.pages || {},
  };
}

/** Shop currency and one real ring setting for the Customize live preview (`ringProduct: null` if none). */
export async function getPreviewStorefrontContext(admin, ringCollectionId) {
  const fallback = { currency: "USD", ringProduct: null };
  if (!admin?.graphql) return fallback;
  try {
    const res = await admin.graphql(GET_PREVIEW_CONTEXT_QUERY, {
      variables: { ids: ringCollectionId ? [ringCollectionId] : [] },
    });
    const { data } = await res.json();
    const product = data?.nodes?.[0]?.products?.nodes?.[0];
    return {
      currency: data?.shop?.currencyCode || fallback.currency,
      ringProduct: product
        ? {
            id: Number(toNumericId(product.id)),
            title: product.title,
            vendor: product.vendor,
            image: product.featuredMedia?.preview?.image?.url || "",
            variants: product.variants.nodes.map((v) => ({
              id: Number(toNumericId(v.id)),
              title: v.title,
              price: Number(v.price),
              available: v.availableForSale,
            })),
          }
        : null,
    };
  } catch (error) {
    console.error("[store-setting] Failed to load preview context:", error);
    return fallback;
  }
}

/**
 * Syncs ID-first StoreSetting JSON (including dynamic appUrl, Page IDs + live URLs,
 * and Ring Collection ID + live URL) into Shopify Shop Metafield `diamond_builder.store_setting`.
 */
export async function syncStoreSettingMetafield(admin, setting) {
  if (!admin?.graphql || !setting) {
    return { ok: false, error: "Missing admin client or setting" };
  }

  try {
    const shopRes = await admin.graphql(GET_SHOP_ID_QUERY);
    const shopData = await shopRes.json();
    const shopId = shopData?.data?.shop?.id;
    if (!shopId)
      return { ok: false, error: "Could not resolve Shopify Shop ID" };

    const value = JSON.stringify(buildStorefrontSettingPayload(setting));

    const res = await admin.graphql(SET_SHOP_METAFIELD_MUTATION, {
      variables: {
        metafields: [
          {
            ownerId: shopId,
            namespace: "diamond_builder",
            key: "store_setting",
            type: "json",
            value,
          },
        ],
      },
    });
    const payload = await res.json();
    const userErrors = payload?.data?.metafieldsSet?.userErrors ?? [];
    if (userErrors.length) {
      return { ok: false, error: userErrors.map((e) => e.message).join(", ") };
    }
    return { ok: true };
  } catch (error) {
    console.error("[store-setting] Failed to sync shop metafield:", error);
    return { ok: false, error: error?.message || "Metafield sync failed" };
  }
}

/**
 * Resolves the merchant's primary public storefront origin (`https://domain`).
 */
export async function getStorefrontBaseUrl(shop) {
  const domain = normalizeShop(shop);
  if (!domain) return "";
  try {
    const profile = await prisma.shopProfile.findUnique({
      where: { shop: domain },
      select: { primaryDomain: true, primaryDomainHost: true },
    });
    if (profile?.primaryDomain && /^https?:\/\//i.test(profile.primaryDomain)) {
      return profile.primaryDomain.replace(/\/+$/, "");
    }
    const host = profile?.primaryDomainHost || domain;
    return `https://${host.replace(/^https?:\/\//i, "").replace(/\/+$/, "")}`;
  } catch {
    return `https://${domain}`;
  }
}

/**
 * Checks whether the `dr-builder` App Embed block is active on the store's MAIN theme.
 * Strips Shopify's leading comment block in `config/settings_data.json` before parsing.
 */
export async function checkThemeEmbedStatus(admin) {
  if (!admin?.graphql) {
    return { checked: false, enabled: false, themeName: "" };
  }

  try {
    const res = await admin.graphql(GET_MAIN_THEME_EMBED_QUERY);
    const payload = await res.json();
    const theme = payload?.data?.themes?.nodes?.[0];
    if (!theme) {
      return { checked: false, enabled: false, themeName: "" };
    }

    const rawContent = theme?.files?.nodes?.[0]?.body?.content;
    if (typeof rawContent !== "string" || !rawContent.trim()) {
      return {
        checked: true,
        enabled: false,
        themeName: theme.name || "Live Theme",
      };
    }

    // Shopify prefixes theme JSON files with a multiline /* ... */ auto-generated banner.
    const cleanJson = rawContent.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, "");
    const parsed = JSON.parse(cleanJson);
    const blocks = parsed?.current?.blocks;
    if (!blocks || typeof blocks !== "object") {
      return {
        checked: true,
        enabled: false,
        themeName: theme.name || "Live Theme",
      };
    }

    const active = Object.values(blocks).some(
      (block) =>
        block &&
        typeof block.type === "string" &&
        block.type.toLowerCase().includes("dr-builder") &&
        block.disabled !== true,
    );

    return {
      checked: true,
      enabled: active,
      themeName: theme.name || "Live Theme",
    };
  } catch (error) {
    console.error("[store-setting] Could not check theme embed status:", error);
    return { checked: false, enabled: false, themeName: "" };
  }
}

export function hasVendorField(fieldName) {
  try {
    return Boolean(
      prisma?._runtimeDataModel?.models?.Vendor?.fields?.some?.(
        (f) => f.name === fieldName,
      ),
    );
  } catch {
    return false;
  }
}

export async function attachVendorOwnerShops(vendors) {
  if (!Array.isArray(vendors) || vendors.length === 0) return [];
  if (hasVendorField("ownerShop")) return vendors;
  try {
    const res = await prisma.$runCommandRaw({
      find: "Vendor",
      filter: { ownerShop: { $exists: true, $ne: null } },
      projection: { _id: 1, ownerShop: 1 },
      limit: 500,
    });
    const map = new Map();
    for (const doc of res?.cursor?.firstBatch || []) {
      const id = doc?._id?.$oid || (doc?._id ? String(doc._id) : "");
      if (id && doc.ownerShop) map.set(id, doc.ownerShop);
    }
    return vendors.map((v) => ({
      ...v,
      ownerShop: map.get(String(v.id)) ?? null,
    }));
  } catch {
    return vendors.map((v) => ({ ...v, ownerShop: v.ownerShop ?? null }));
  }
}

export async function writeVendorOwnerShop(vendorId, ownerShop) {
  if (!vendorId || hasVendorField("ownerShop")) return;
  try {
    await prisma.$runCommandRaw({
      update: "Vendor",
      updates: [
        {
          q: { _id: { $oid: String(vendorId) } },
          u: { $set: { ownerShop: ownerShop || null } },
        },
      ],
    });
  } catch (err) {
    console.warn("[store-setting] Could not write Vendor.ownerShop:", err?.message);
  }
}
