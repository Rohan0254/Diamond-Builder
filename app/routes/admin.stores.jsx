import { useEffect, useState } from "react";
import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import prisma from "../db.server";
import { requireStaff } from "../admin-auth.server";
import { PERMISSIONS } from "../lib/admin/roles";
import { formatNumber } from "../lib/admin/format";
import { ensureInstallBackfill } from "../installs.server";
import { clearCategoryFacetsCache } from "../data/diamonds";
import {
  attachVendorOwnerShops,
  hasVendorField,
  updateShopStoreSettingsFromAdmin,
} from "../data/store-setting";
import { getStoneTypes } from "../stone-types.server";
import {
  ALLOWED_STORE_SORTS,
  ROUND_OFF_MODES,
  getVisibleStoreFilterChips,
  groupVendorsByProvider,
  normalizeFilterConfig,
  normalizePricingConfig,
  normalizeVendorConfig,
  resolveScopedVendorsForShop,
} from "../lib/store-config";
import AdminIcon from "../components/admin/AdminIcon.jsx";

export const meta = () => [{ title: "Store Setting · Diamond Builder Super Admin" }];

const PAGE_SIZE = 25;

async function readStoreSettingMapForShops(shops) {
  if (!shops.length) return new Map();
  const map = new Map();
  try {
    const res = await prisma.$runCommandRaw({
      find: "StoreSetting",
      filter: { shop: { $in: shops } },
      projection: {
        shop: 1,
        builderEnabled: 1,
        ringCollectionTitle: 1,
        vendorConfig: 1,
        filterConfig: 1,
        pricingConfig: 1,
      },
    });
    for (const doc of res?.cursor?.firstBatch || []) {
      if (doc?.shop) map.set(String(doc.shop).toLowerCase(), doc);
    }
  } catch (err) {
    console.warn("[admin.stores] Could not batch-load StoreSetting extras:", err?.message);
  }
  return map;
}

export const loader = async ({ request }) => {
  await requireStaff(request, PERMISSIONS.VENDORS_MANAGE);
  await ensureInstallBackfill();

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
  const statusFilter = url.searchParams.get("status") ?? "INSTALLED";
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const editVendorsShop = (url.searchParams.get("editVendors") ?? "").trim().toLowerCase();
  const editFiltersShop = (url.searchParams.get("editFilters") ?? "").trim().toLowerCase();

  const where = {
    ...(statusFilter && statusFilter !== "all" ? { status: statusFilter } : {}),
    ...(q
      ? {
          OR: [
            { shop: { contains: q, mode: "insensitive" } },
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const supportsVendorOwnerShop = hasVendorField("ownerShop");
  const [installations, totalCount, rawAllVendors, stoneTypes] = await Promise.all([
    prisma.shopInstallation.findMany({
      where,
      orderBy: [{ lastEventAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        shop: true,
        name: true,
        status: true,
        installedAt: true,
      },
    }),
    prisma.shopInstallation.count({ where }),
    prisma.vendor.findMany({
      where: { enabled: true },
      orderBy: [{ name: "asc" }, { stoneKey: "asc" }],
      select: {
        id: true,
        name: true,
        vendorCode: true,
        stoneKey: true,
        category: true,
        diamondCount: true,
        enabled: true,
        defaultOff: true,
        sample: true,
        ...(supportsVendorOwnerShop ? { ownerShop: true } : {}),
      },
      take: 250,
    }),
    getStoneTypes({ includeInactive: true }),
  ]);

  const allVendors = supportsVendorOwnerShop
    ? rawAllVendors
    : await attachVendorOwnerShops(rawAllVendors);

  const shopDomains = installations.map((row) => String(row.shop).toLowerCase());
  const [storeSettingMap, subscriptions] = await Promise.all([
    readStoreSettingMapForShops(shopDomains),
    shopDomains.length
      ? prisma.appSubscription.findMany({
          where: { shop: { in: shopDomains }, status: "ACTIVE" },
          select: { shop: true, planKey: true, planName: true },
        })
      : Promise.resolve([]),
  ]);

  const subByShop = new Map(subscriptions.map((s) => [String(s.shop).toLowerCase(), s]));

  const rows = installations.map((inst) => {
    const domain = String(inst.shop).toLowerCase();
    const rawSetting = storeSettingMap.get(domain) || null;
    const vendorConfig = normalizeVendorConfig(rawSetting?.vendorConfig);
    const filterConfig = normalizeFilterConfig(rawSetting?.filterConfig, stoneTypes);
    const pricingConfig = normalizePricingConfig(rawSetting?.pricingConfig);
    const activeVendors = resolveScopedVendorsForShop(allVendors, vendorConfig, domain);
    const providerGroups = groupVendorsByProvider(allVendors, vendorConfig, stoneTypes, domain);
    const enabledProviderNames = providerGroups
      .filter((g) => g.enabledCount > 0)
      .map((g) => (g.enabledCount === g.vendors.length ? g.name : `${g.name} (${g.enabledCount}/${g.vendors.length})`));

    const filterChips = getVisibleStoreFilterChips(filterConfig, stoneTypes);
    const sub = subByShop.get(domain);

    return {
      shop: domain,
      name: inst.name || domain,
      installStatus: inst.status,
      planLabel: sub?.planName || sub?.planKey || "Free",
      builderEnabled: rawSetting?.builderEnabled ?? true,
      ringCollectionTitle: rawSetting?.ringCollectionTitle || null,
      vendorConfig,
      filterConfig,
      pricingConfig,
      activeVendorCount: activeVendors.length,
      totalAvailableVendors: allVendors.filter((v) => !v.ownerShop || v.ownerShop.toLowerCase() === domain).length,
      enabledProviderNames,
      providerGroups,
      filterChips,
    };
  });

  const modalVendorStore = editVendorsShop
    ? rows.find((r) => r.shop === editVendorsShop) || null
    : null;
  const modalFilterStore = editFiltersShop
    ? rows.find((r) => r.shop === editFiltersShop) || null
    : null;

  return {
    rows,
    totalCount,
    page,
    pageSize: PAGE_SIZE,
    filters: { q, status: statusFilter },
    modalVendorStore,
    modalFilterStore,
  };
};

export const action = async ({ request }) => {
  await requireStaff(request, PERMISSIONS.VENDORS_MANAGE);
  const form = await request.formData();
  const intent = String(form.get("intent") || "");
  const shop = String(form.get("shop") || "").trim().toLowerCase();
  const returnTo = String(form.get("returnTo") || "/admin/stores");

  if (!shop) {
    return { ok: false, error: "Missing shop domain." };
  }

  try {
    if (intent === "saveVendors") {
      const enabledIds = form.getAll("enabledVendorIds").map((v) => String(v).trim()).filter(Boolean);
      const allIds = form.getAll("allVendorIds").map((v) => String(v).trim()).filter(Boolean);
      const enabledSet = new Set(enabledIds);
      const disabledIds = allIds.filter((id) => !enabledSet.has(id));
      const mode = disabledIds.length === 0 ? "all" : "selected";
      const existingSetting = await prisma.storeSetting.findUnique({
        where: { shop },
        select: { vendorConfig: true },
      });
      const existingShipping =
        existingSetting?.vendorConfig &&
        typeof existingSetting.vendorConfig === "object" &&
        !Array.isArray(existingSetting.vendorConfig)
          ? existingSetting.vendorConfig.shippingDaysByVendor || {}
          : {};

      await updateShopStoreSettingsFromAdmin({
        shop,
        vendorConfig: {
          mode,
          enabledVendorIds: enabledIds,
          disabledVendorIds: disabledIds,
          shippingDaysByVendor: existingShipping,
        },
      });
      clearCategoryFacetsCache();
      return redirect(returnTo);
    }

    if (intent === "saveFilters") {
      const enabledFilters = new Set(form.getAll("enabledFilters").map((v) => String(v).trim()));
      const allFilterKeys = form.getAll("allFilterKeys").map((v) => String(v).trim()).filter(Boolean);
      const hiddenFilters = allFilterKeys.filter((k) => !enabledFilters.has(k));

      const defaultSort = String(form.get("defaultSort") || "price_asc");
      const maxPrice = form.get("maxPrice");
      const maxCarat = form.get("maxCarat");
      const maxDeliveryDays = form.get("maxDeliveryDays");
      const marginPercent = form.get("marginPercent");
      const roundoff = String(form.get("roundoff") || "none");

      await updateShopStoreSettingsFromAdmin({
        shop,
        filterConfig: {
          hiddenFilters,
          defaultSort,
          maxPrice: maxPrice ? Number(maxPrice) : null,
          maxCarat: maxCarat ? Number(maxCarat) : null,
          maxDeliveryDays: maxDeliveryDays ? Number(maxDeliveryDays) : null,
        },
        pricingConfig: {
          marginPercent: marginPercent ? Number(marginPercent) : 0,
          roundoff,
        },
      });
      clearCategoryFacetsCache();
      return redirect(returnTo);
    }

    if (intent === "resetDefaults") {
      await updateShopStoreSettingsFromAdmin({
        shop,
        vendorConfig: { mode: "all", enabledVendorIds: [], disabledVendorIds: [] },
        filterConfig: { hiddenFilters: [], defaultSort: "price_asc", maxPrice: null, maxCarat: null, maxDeliveryDays: null },
        pricingConfig: { marginPercent: 0, roundoff: "none" },
      });
      clearCategoryFacetsCache();
      return redirect(returnTo);
    }

    return { ok: false, error: "Unsupported action." };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Failed to save store settings.",
    };
  }
};

/* eslint-disable react/prop-types -- internal route modal subcomponent */
function ManageVendorsModal({ store, closeUrl, isBusy }) {
  const [expandedProviders, setExpandedProviders] = useState({});
  const [selectedIds, setSelectedIds] = useState(() => {
    const initial = new Set();
    for (const g of store.providerGroups) {
      for (const v of g.vendors) {
        if (v.enabled) initial.add(v.id);
      }
    }
    return initial;
  });

  useEffect(() => {
    const next = new Set();
    for (const g of store.providerGroups) {
      for (const v of g.vendors) {
        if (v.enabled) next.add(v.id);
      }
    }
    setSelectedIds(next);
  }, [store]);

  const toggleGroup = (group, checked) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const v of group.vendors) {
        if (checked) next.add(v.id);
        else next.delete(v.id);
      }
      return next;
    });
  };

  const toggleSingle = (id, checked) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const allVendorIds = store.providerGroups.flatMap((g) => g.vendors.map((v) => v.id));

  return (
    <div className="sa-modal-backdrop">
      <div className="sa-modal sa-modal--wide" role="dialog" aria-modal="true" aria-labelledby="vendorModalTitle">
        <div className="sa-modal__header">
          <div>
            <p className="sa-modal__eyebrow">CONNECTED STORE VENDORS</p>
            <h2 id="vendorModalTitle">Manage vendors · {store.shop}</h2>
          </div>
          <Link className="sa-modal__close" to={closeUrl} aria-label="Close modal">
            ×
          </Link>
        </div>
        <div className="sa-modal__body">
          <Form method="post" className="sa-stack">
            <input type="hidden" name="intent" value="saveVendors" />
            <input type="hidden" name="shop" value={store.shop} />
            <input type="hidden" name="returnTo" value={closeUrl} />
            {allVendorIds.map((vid) => (
              <input key={vid} type="hidden" name="allVendorIds" value={vid} />
            ))}
            {[...selectedIds].map((vid) => (
              <input key={vid} type="hidden" name="enabledVendorIds" value={vid} />
            ))}

            {store.providerGroups.length === 0 ? (
              <div className="sa-empty">No enabled vendor feeds exist yet.</div>
            ) : (
              store.providerGroups.map((group) => {
                const enabledInGroup = group.vendors.filter((v) => selectedIds.has(v.id)).length;
                const allChecked = enabledInGroup === group.vendors.length;
                const isExpanded = Boolean(expandedProviders[group.providerKey]);

                return (
                  <div key={group.providerKey} className="sa-vendor-group">
                    <div className="sa-vendor-group__head">
                      <div className="sa-vendor-info">
                        <div
                          className="sa-vendor-avatar"
                          style={{ background: group.bg, color: group.color }}
                        >
                          {group.initials}
                        </div>
                        <div>
                          <div className="sa-primary">{group.name}</div>
                          <div className="sa-muted" style={{ fontSize: 12.5 }}>
                            {enabledInGroup}/{group.vendors.length} feeds ·{" "}
                            {formatNumber(group.totalDiamonds)} stones
                            {group.vendors.length > 1 && (
                              <>
                                {" "}
                                ·{" "}
                                <button
                                  type="button"
                                  className="sa-button sa-button--quiet sa-button--small"
                                  style={{ padding: "0 4px", minHeight: "auto" }}
                                  onClick={() =>
                                    setExpandedProviders((prev) => ({
                                      ...prev,
                                      [group.providerKey]: !prev[group.providerKey],
                                    }))
                                  }
                                >
                                  {isExpanded ? "Hide categories" : "Per-category toggles"}
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <label className="sa-switch" htmlFor={`switch-${group.providerKey}`}>
                        <span className="sa-visually-hidden">Toggle {group.name}</span>
                        <input
                          id={`switch-${group.providerKey}`}
                          type="checkbox"
                          checked={allChecked}
                          onChange={(e) => toggleGroup(group, e.target.checked)}
                        />
                        <span className="sa-switch__slider" />
                      </label>
                    </div>

                    {isExpanded && (
                      <div className="sa-vendor-sublist">
                        {group.vendors.map((v) => (
                          <label key={v.id} className="sa-vendor-subrow" htmlFor={`subvendor-${v.id}`}>
                            <span className="sa-vendor-category">
                              <span className={`sa-vendor-category__dot ${v.badgeClass}`} />
                              <span>
                                <strong>{v.stoneLabel}</strong>{" "}
                                <span className="sa-muted sa-mono">({v.vendorCode || v.stoneKey})</span>
                              </span>
                              <span className="sa-muted">· {formatNumber(v.diamondCount)}</span>
                            </span>
                            <input
                              id={`subvendor-${v.id}`}
                              type="checkbox"
                              aria-label={`${v.name} ${v.stoneLabel}`}
                              checked={selectedIds.has(v.id)}
                              onChange={(e) => toggleSingle(v.id, e.target.checked)}
                            />
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}

            <div className="sa-row" style={{ justifyContent: "flex-end", paddingTop: 8 }}>
              <Link className="sa-button" to={closeUrl}>
                Cancel
              </Link>
              <button type="submit" className="sa-button sa-button--primary" disabled={isBusy}>
                Save changes
              </button>
            </div>
          </Form>
        </div>
      </div>
    </div>
  );
}
/* eslint-enable react/prop-types */

export default function AdminStoresPage() {
  const {
    rows,
    totalCount,
    page,
    pageSize,
    filters,
    modalVendorStore,
    modalFilterStore,
  } = useLoaderData();
  const actionData = useActionData();
  const navigation = useNavigation();
  const isBusy = navigation.state !== "idle";

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const buildUrl = (overrides = {}) => {
    const params = new URLSearchParams();
    const merged = { ...filters, page, ...overrides };
    if (merged.q) params.set("q", merged.q);
    if (merged.status && merged.status !== "INSTALLED") params.set("status", merged.status);
    if (merged.page > 1) params.set("page", String(merged.page));
    if (merged.editVendors) params.set("editVendors", merged.editVendors);
    if (merged.editFilters) params.set("editFilters", merged.editFilters);
    const qs = params.toString();
    return qs ? `/admin/stores?${qs}` : "/admin/stores";
  };

  const baseReturnUrl = buildUrl({ editVendors: "", editFilters: "" });

  return (
    <>
      <header className="sa-topbar">
        <div>
          <h1 className="sa-title">Store Setting</h1>
          <p className="sa-subtitle">
            Control which vendor feeds, storefront filters, delivery caps, and read-time margin rules apply per connected store.
          </p>
        </div>
        <div className="sa-row">
          <Link className="sa-button" to="/admin/feeds/vendors">
            Global Vendor Feeds
          </Link>
        </div>
      </header>

      {actionData?.error && (
        <div className="sa-banner sa-banner--critical">
          <span className="sa-banner__title">Save failed</span>
          <span>{actionData.error}</span>
        </div>
      )}

      <section className="sa-card">
        <div className="sa-card__header">
          <h2 className="sa-card__title">
            Connected stores <span className="sa-muted">({formatNumber(totalCount)} results)</span>
          </h2>
        </div>

        <Form method="get" className="sa-filters" style={{ marginBottom: 16 }}>
          <label className="sa-field" style={{ flex: "1 1 320px" }}>
            <span className="sa-field__label">Search store URL</span>
            <input
              className="sa-input"
              name="q"
              defaultValue={filters.q}
              placeholder="Search store URL or name..."
            />
          </label>
          <label className="sa-field">
            <span className="sa-field__label">Install Status</span>
            <select className="sa-select" name="status" defaultValue={filters.status}>
              <option value="INSTALLED">Installed</option>
              <option value="all">All shops</option>
              <option value="UNINSTALLED">Uninstalled</option>
            </select>
          </label>
          <div className="sa-row">
            <button type="submit" className="sa-button sa-button--primary">
              Search
            </button>
            <Link className="sa-button" to="/admin/stores">
              Reset
            </Link>
          </div>
        </Form>

        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th style={{ width: "36%" }}>Store URL</th>
                <th style={{ width: "30%" }}>Vendors</th>
                <th>Filters &amp; Overrides</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="sa-table__empty">
                    No stores found.
                  </td>
                </tr>
              ) : (
                rows.map((store) => (
                  <tr key={store.shop}>
                    <td>
                      <div className="sa-store-url">
                        <div className="sa-store-icon">
                          <AdminIcon name="shops" size={18} />
                        </div>
                        <div>
                          <a
                            href={`https://${store.shop}`}
                            target="_blank"
                            rel="noreferrer"
                            className="sa-primary"
                            style={{ color: "inherit", textDecoration: "none" }}
                          >
                            {store.shop}
                          </a>
                          <div className="sa-row" style={{ gap: 6, marginTop: 4 }}>
                            <span
                              className={`sa-badge ${
                                store.installStatus === "INSTALLED"
                                  ? "sa-badge--positive"
                                  : "sa-badge--neutral"
                              }`}
                            >
                              {store.installStatus === "INSTALLED" ? "Installed" : store.installStatus}
                            </span>
                            <span className="sa-badge sa-badge--info">{store.planLabel}</span>
                            {!store.builderEnabled && (
                              <span className="sa-badge sa-badge--warning">Paused</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <Link
                        className="sa-vendor-btn"
                        to={buildUrl({ editVendors: store.shop })}
                      >
                        <span className="sa-count-pill">
                          {store.activeVendorCount}/{store.totalAvailableVendors}
                        </span>
                        <span>Manage vendors</span>
                        <span>&rsaquo;</span>
                      </Link>
                      <div className="sa-muted" style={{ fontSize: 12.5, marginTop: 6 }}>
                        {store.enabledProviderNames.length > 0
                          ? store.enabledProviderNames.join(", ")
                          : "No vendors enabled"}
                      </div>
                    </td>

                    <td>
                      <div className="sa-stack" style={{ gap: 8 }}>
                        <div className="sa-chips">
                          {store.filterChips.shownChips.map((chip) => (
                            <span key={chip.key} className="sa-chip">
                              {chip.label}
                            </span>
                          ))}
                          {store.filterChips.extraCount > 0 && (
                            <span className="sa-chip sa-chip--more">
                              +{store.filterChips.extraCount} more
                            </span>
                          )}
                          <Link
                            className="sa-button sa-button--small"
                            to={buildUrl({ editFilters: store.shop })}
                          >
                            Configure
                          </Link>
                        </div>
                        {(store.pricingConfig.marginPercent > 0 ||
                          store.filterConfig.maxDeliveryDays ||
                          store.filterConfig.maxPrice ||
                          store.filterConfig.maxCarat) && (
                          <div className="sa-muted" style={{ fontSize: 12 }}>
                            {[
                              store.pricingConfig.marginPercent > 0
                                ? `+${store.pricingConfig.marginPercent}% markup`
                                : "",
                              store.filterConfig.maxDeliveryDays
                                ? `≤ ${store.filterConfig.maxDeliveryDays}d delivery`
                                : "",
                              store.filterConfig.maxPrice
                                ? `Max $${formatNumber(store.filterConfig.maxPrice)}`
                                : "",
                              store.filterConfig.maxCarat
                                ? `Max ${store.filterConfig.maxCarat}ct`
                                : "",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="sa-pagination">
            <span className="sa-muted">
              Page {page} of {totalPages}
            </span>
            <div className="sa-row">
              {page > 1 && (
                <Link className="sa-button sa-button--small" to={buildUrl({ page: page - 1 })}>
                  Previous
                </Link>
              )}
              {page < totalPages && (
                <Link className="sa-button sa-button--small" to={buildUrl({ page: page + 1 })}>
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </section>

      {modalVendorStore && (
        <ManageVendorsModal
          store={modalVendorStore}
          closeUrl={baseReturnUrl}
          isBusy={isBusy}
        />
      )}

      {modalFilterStore && (
        <div className="sa-modal-backdrop">
          <div className="sa-modal sa-modal--wide" role="dialog" aria-modal="true" aria-labelledby="filterModalTitle">
            <div className="sa-modal__header">
              <div>
                <p className="sa-modal__eyebrow">STOREFRONT FILTERS &amp; PRICING</p>
                <h2 id="filterModalTitle">Configure · {modalFilterStore.shop}</h2>
              </div>
              <Link className="sa-modal__close" to={baseReturnUrl} aria-label="Close modal">
                ×
              </Link>
            </div>
            <div className="sa-modal__body">
              <Form method="post" className="sa-stack">
                <input type="hidden" name="intent" value="saveFilters" />
                <input type="hidden" name="shop" value={modalFilterStore.shop} />
                <input type="hidden" name="returnTo" value={baseReturnUrl} />

                <div>
                  <div className="sa-field__label" style={{ marginBottom: 8 }}>
                    Visible Storefront Filters
                  </div>
                  <div className="sa-grid-2" style={{ gap: 8 }}>
                    {modalFilterStore.filterChips.allFilters.map((f) => (
                      <label key={f.key} className="sa-row" style={{ gap: 8 }}>
                        <input type="hidden" name="allFilterKeys" value={f.key} />
                        <input
                          type="checkbox"
                          name="enabledFilters"
                          value={f.key}
                          defaultChecked={f.enabled}
                        />
                        <span>{f.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Default Sort Order</span>
                    <select
                      className="sa-select"
                      name="defaultSort"
                      defaultValue={modalFilterStore.filterConfig.defaultSort}
                    >
                      {ALLOWED_STORE_SORTS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Max Delivery Days Cap</span>
                    <input
                      className="sa-input"
                      type="number"
                      min="1"
                      max="60"
                      name="maxDeliveryDays"
                      placeholder="No cap"
                      defaultValue={modalFilterStore.filterConfig.maxDeliveryDays ?? ""}
                    />
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Max Wholesale Price Cap (USD)</span>
                    <input
                      className="sa-input"
                      type="number"
                      min="1"
                      step="1"
                      name="maxPrice"
                      placeholder="Unlimited"
                      defaultValue={modalFilterStore.filterConfig.maxPrice ?? ""}
                    />
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Max Carat Cap</span>
                    <input
                      className="sa-input"
                      type="number"
                      min="0.1"
                      step="0.05"
                      name="maxCarat"
                      placeholder="Unlimited"
                      defaultValue={modalFilterStore.filterConfig.maxCarat ?? ""}
                    />
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Read-Time Markup (%)</span>
                    <input
                      className="sa-input"
                      type="number"
                      min="0"
                      max="500"
                      step="0.5"
                      name="marginPercent"
                      defaultValue={modalFilterStore.pricingConfig.marginPercent ?? 0}
                    />
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Price Rounding</span>
                    <select
                      className="sa-select"
                      name="roundoff"
                      defaultValue={modalFilterStore.pricingConfig.roundoff}
                    >
                      {ROUND_OFF_MODES.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="sa-row" style={{ justifyContent: "space-between", paddingTop: 8 }}>
                  <span className="sa-muted" style={{ fontSize: 12 }}>
                    Applied immediately on `/api/diamonds` without modifying MongoDB `Diamond` rows.
                  </span>
                  <div className="sa-row">
                    <Link className="sa-button" to={baseReturnUrl}>
                      Cancel
                    </Link>
                    <button type="submit" className="sa-button sa-button--primary" disabled={isBusy}>
                      Save configuration
                    </button>
                  </div>
                </div>
              </Form>

              <Form method="post" style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--sa-border)" }}>
                <input type="hidden" name="intent" value="resetDefaults" />
                <input type="hidden" name="shop" value={modalFilterStore.shop} />
                <input type="hidden" name="returnTo" value={baseReturnUrl} />
                <button type="submit" className="sa-button sa-button--small">
                  Reset store to global defaults
                </button>
              </Form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
