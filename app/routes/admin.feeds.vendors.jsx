import { useEffect, useState } from "react";
import { Form, Link, redirect, useActionData, useFetcher, useLoaderData, useNavigation } from "react-router";
import prisma from "../db.server";
import { requireStaff } from "../admin-auth.server";
import { PERMISSIONS } from "../lib/admin/roles";
import { formatDateTime, formatNumber } from "../lib/admin/format";
import AdminIcon from "../components/admin/AdminIcon.jsx";
import { clearCategoryFacetsCache } from "../data/diamonds";
import {
  attachVendorOwnerShops,
  hasVendorField,
  writeVendorOwnerShop,
} from "../data/store-setting";
import {
  DEFAULT_STONE_TYPES,
  generateSampleCsvForStoneType,
  resolveStoneKeyFromVendor,
  resolveStoneType,
  SHARED_FIELD_ALIASES,
} from "../lib/stone-types";
import { getStoneTypes } from "../stone-types.server";
import {
  executeVendorImport,
  importVendorCsv,
  previewVendorCsvImport,
} from "../vendor-import.server";

export const meta = () => [{ title: "Vendors · Diamond Builder Super Admin" }];

const PAGE_SIZE = 20;
const OBJECT_ID = /^[a-f\d]{24}$/i;
const FEED_TYPES = ["Global", "Custom", "Local"];
const CANONICAL_FIELDS = Object.keys(SHARED_FIELD_ALIASES);

function normalizeColumnMapInput(raw) {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return normalizeColumnMapInput(parsed);
    } catch {
      return {};
    }
  }
  if (typeof raw === "object" && !Array.isArray(raw)) {
    const clean = {};
    for (const [k, v] of Object.entries(raw)) {
      const key = String(k || "").trim();
      const val = String(v || "").trim();
      if (key && val) clean[key] = val;
    }
    return clean;
  }
  return {};
}

export const loader = async ({ request }) => {
  await requireStaff(request, PERMISSIONS.VENDORS_MANAGE);
  const url = new URL(request.url);
  const stoneTypes = await getStoneTypes({ includeInactive: true });

  // Direct sample CSV download for any StoneTypeConfig
  const sampleStoneKey = url.searchParams.get("downloadSample");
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

  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const query = (url.searchParams.get("q") ?? "").trim();
  const stoneKeyFilter = (url.searchParams.get("stoneKey") ?? "").trim();
  const statusFilter = url.searchParams.get("status") ?? "";

  const where = {
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" } },
            { vendorCode: { contains: query, mode: "insensitive" } },
            { category: { contains: query, mode: "insensitive" } },
            { feedUrl: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(stoneKeyFilter ? { stoneKey: stoneKeyFilter } : {}),
    ...(statusFilter === "enabled" ? { enabled: true } : statusFilter === "disabled" ? { enabled: false } : {}),
  };

  const supportsVendorOwnerShop = hasVendorField("ownerShop");
  const [rawVendors, totalCount, viewVendor, rawEditVendor, importVendor] = await Promise.all([
    prisma.vendor.findMany({
      where,
      orderBy: [{ stoneKey: "asc" }, { name: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        vendorCode: true,
        stoneKey: true,
        category: true,
        diamondCount: true,
        feedUrl: true,
        feedType: true,
        columnMap: true,
        enabled: true,
        ...(supportsVendorOwnerShop ? { ownerShop: true } : {}),
        lastImportAt: true,
        currentImportJobId: true,
      },
    }),
    prisma.vendor.count({ where }),
    OBJECT_ID.test(url.searchParams.get("viewVendor") || "")
      ? prisma.vendor.findUnique({ where: { id: url.searchParams.get("viewVendor") } })
      : Promise.resolve(null),
    OBJECT_ID.test(url.searchParams.get("editVendor") || "")
      ? prisma.vendor.findUnique({ where: { id: url.searchParams.get("editVendor") } })
      : Promise.resolve(null),
    OBJECT_ID.test(url.searchParams.get("importVendor") || "")
      ? prisma.vendor.findUnique({ where: { id: url.searchParams.get("importVendor") } })
      : Promise.resolve(null),
  ]);

  const vendors = supportsVendorOwnerShop
    ? rawVendors
    : await attachVendorOwnerShops(rawVendors);
  const editVendor =
    !rawEditVendor || supportsVendorOwnerShop
      ? rawEditVendor
      : (await attachVendorOwnerShops([rawEditVendor]))[0];

  const activeVendorIds = [...new Set([
    ...vendors.map((v) => v.id),
    ...(viewVendor ? [viewVendor.id] : []),
  ])];

  const recentImports = activeVendorIds.length
    ? await prisma.diamondImport.findMany({
        where: { vendorId: { in: activeVendorIds } },
        orderBy: { startedAt: "desc" },
        take: 40,
        select: {
          id: true,
          vendorId: true,
          status: true,
          mode: true,
          source: true,
          fileName: true,
          totalRows: true,
          imported: true,
          insertedCount: true,
          updatedCount: true,
          skippedCount: true,
          archivedCount: true,
          warnings: true,
          error: true,
          startedAt: true,
          completedAt: true,
        },
      })
    : [];

  const latestImportByVendor = {};
  const viewVendorImports = [];
  for (const job of recentImports) {
    if (!latestImportByVendor[job.vendorId]) latestImportByVendor[job.vendorId] = job;
    if (viewVendor && job.vendorId === viewVendor.id && viewVendorImports.length < 6) {
      viewVendorImports.push(job);
    }
  }

  const stripFeedUrl = (v) => {
    if (!v) return null;
    const { feedUrl: _hiddenFeedUrl, ...rest } = v;
    return { ...rest, hasFeedUrl: Boolean(_hiddenFeedUrl) };
  };

  return {
    vendors: vendors.map(stripFeedUrl),
    totalCount,
    page,
    pageSize: PAGE_SIZE,
    filters: { q: query, stoneKey: stoneKeyFilter, status: statusFilter },
    stoneTypes: stoneTypes.map((s) => ({
      stoneKey: s.stoneKey,
      displayName: s.displayName,
      shortLabel: s.shortLabel,
      shortCode: s.shortCode,
      badgeClass: s.badgeClass,
      detailMode: s.detailMode,
      vendorCategories: s.vendorCategories,
      requiredOnImport: s.requiredOnImport,
      clearOnImport: s.clearOnImport,
    })),
    modalMode: url.searchParams.get("modal") || "",
    viewVendor: stripFeedUrl(viewVendor),
    editVendor: stripFeedUrl(editVendor),
    importVendor: stripFeedUrl(importVendor),
    latestImportByVendor,
    viewVendorImports,
  };
};

export const action = async ({ request }) => {
  await requireStaff(request, PERMISSIONS.VENDORS_MANAGE);
  const form = await request.formData();
  const intent = String(form.get("intent") || "");
  const returnTo = String(form.get("returnTo") || "/admin/feeds/vendors");
  const stoneTypes = await getStoneTypes({ includeInactive: true });

  if (intent === "previewCsv") {
    const vendorId = String(form.get("vendorId") || "");
    const csvText = String(form.get("csvText") || "");
    const mode = String(form.get("mode") || "full_sync");
    const columnMapOverride = normalizeColumnMapInput(form.get("columnMap"));
    try {
      const preview = await previewVendorCsvImport({
        vendorId: OBJECT_ID.test(vendorId) ? vendorId : null,
        csvText,
        columnMapOverride,
        mode,
      });
      return { intent: "previewCsv", ...preview };
    } catch (error) {
      return {
        intent: "previewCsv",
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  if (intent === "runSmartImport") {
    const vendorId = String(form.get("vendorId") || "");
    const mode = form.get("mode") === "merge_update" ? "merge_update" : "full_sync";
    const source = form.get("source") === "upload" ? "upload" : "url";
    const fileName = String(form.get("fileName") || "").trim() || null;
    const csvText = source === "upload" ? String(form.get("csvText") || "") : null;
    const columnMapOverride = normalizeColumnMapInput(form.get("columnMap"));
    const saveColumnMap = form.get("saveColumnMap") === "1";

    if (!OBJECT_ID.test(vendorId)) {
      return { intent: "runSmartImport", ok: false, error: "Invalid vendor selected." };
    }
    if (source === "upload" && !csvText?.trim()) {
      return { intent: "runSmartImport", ok: false, error: "Please upload or paste a CSV file before importing." };
    }

    try {
      const result = await executeVendorImport({
        vendorId,
        mode,
        source,
        fileName,
        csvText,
        columnMapOverride,
        saveColumnMap,
      });
      return { intent: "runSmartImport", ...result };
    } catch (error) {
      return {
        intent: "runSmartImport",
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  if (intent === "create" || intent === "update") {
    const id = String(form.get("id") || "");
    const name = String(form.get("name") || "").trim();
    const vendorCode = String(form.get("vendorCode") || "").trim() || null;
    const stoneKeyInput = String(form.get("stoneKey") || "").trim();
    const resolvedConfig = resolveStoneType(stoneKeyInput || "natural", stoneTypes);
    const category = String(form.get("category") || "").trim() || resolvedConfig.displayName;
    const feedUrl = String(form.get("feedUrl") || "").trim();
    const feedType = String(form.get("feedType") || "Global").trim();
    const columnMap = normalizeColumnMapInput(form.get("columnMap"));
    const ownerShop = String(form.get("ownerShop") || "").trim().toLowerCase() || null;
    const enabled = form.get("enabled") === "on" || form.get("enabled") === "true";

    if (!name) return { intent, ok: false, error: "Vendor name is required." };

    const supportsVendorOwnerShop = hasVendorField("ownerShop");
    const data = {
      name,
      vendorCode,
      stoneKey: resolvedConfig.stoneKey,
      category,
      ...(intent === "create" || feedUrl ? { feedUrl } : {}),
      feedType,
      columnMap,
      ...(supportsVendorOwnerShop ? { ownerShop } : {}),
      enabled,
    };

    try {
      if (intent === "create") {
        const created = await prisma.vendor.create({ data, select: { id: true } });
        if (!supportsVendorOwnerShop && ownerShop) {
          await writeVendorOwnerShop(created.id, ownerShop);
        }
      } else if (OBJECT_ID.test(id)) {
        await prisma.vendor.update({ where: { id }, data });
        if (!supportsVendorOwnerShop) {
          await writeVendorOwnerShop(id, ownerShop);
        }
      }
      clearCategoryFacetsCache();
      return redirect(returnTo);
    } catch (error) {
      return {
        intent,
        ok: false,
        error: error instanceof Error ? error.message : "Could not save vendor.",
      };
    }
  }

  if (intent === "toggle") {
    const id = String(form.get("id") || "");
    const enabled = form.get("enabled") === "true";
    if (OBJECT_ID.test(id)) {
      await prisma.vendor.update({ where: { id }, data: { enabled } });
      clearCategoryFacetsCache();
    }
    return { intent: "toggle", ok: true };
  }

  if (intent === "importUrl") {
    const id = String(form.get("id") || "");
    if (OBJECT_ID.test(id)) {
      const jobId = await importVendorCsv(id, { mode: "full_sync" });
      return { intent: "importUrl", ok: true, jobId };
    }
  }

  if (intent === "delete") {
    const id = String(form.get("id") || "");
    if (OBJECT_ID.test(id)) {
      await prisma.diamond.deleteMany({ where: { vendorId: id } });
      await prisma.diamondImport.deleteMany({ where: { vendorId: id } });
      await prisma.vendor.delete({ where: { id } });
      clearCategoryFacetsCache();
    }
    return redirect(returnTo);
  }

  return { ok: false, error: "Unsupported action." };
};

// eslint-disable-next-line react/prop-types
function KeyPairMapperEditor({ value, onChange }) {
  const [pairs, setPairs] = useState(() => {
    const obj = value && typeof value === "object" ? value : {};
    const entries = Object.entries(obj);
    return entries.length > 0 ? entries : [["", ""]];
  });

  const syncPairs = (nextPairs) => {
    setPairs(nextPairs);
    const obj = {};
    for (const [csvCol, canonical] of nextPairs) {
      const c = String(csvCol || "").trim();
      const k = String(canonical || "").trim();
      if (c && k) obj[c] = k;
    }
    onChange(obj);
  };

  return (
    <div className="sa-stack" style={{ gap: 8 }}>
      <div className="sa-row" style={{ justifyContent: "space-between" }}>
        <span className="sa-field__label">Vendor Column Key-Pair Mapping (CSV Header -&gt; Canonical Field)</span>
        <button
          type="button"
          className="sa-button sa-button--small"
          onClick={() => syncPairs([...pairs, ["", "color"]])}
        >
          + Add Mapping
        </button>
      </div>
      {pairs.map(([csvCol, canonical], idx) => (
        <div key={idx} className="sa-keypair-row">
          <input
            type="text"
            className="sa-input"
            placeholder="CSV header (e.g. Hue, Pol, Variety)"
            value={csvCol}
            onChange={(e) => {
              const next = pairs.map((p, i) => (i === idx ? [e.target.value, p[1]] : p));
              syncPairs(next);
            }}
          />
          <select
            className="sa-select"
            value={canonical}
            onChange={(e) => {
              const next = pairs.map((p, i) => (i === idx ? [p[0], e.target.value] : p));
              syncPairs(next);
            }}
          >
            <option value="">Select target key...</option>
            {CANONICAL_FIELDS.map((fieldKey) => (
              <option key={fieldKey} value={fieldKey}>
                {fieldKey}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="sa-button sa-button--small sa-button--critical"
            aria-label="Remove mapping"
            onClick={() => {
              const next = pairs.filter((_, i) => i !== idx);
              syncPairs(next.length ? next : [["", ""]]);
            }}
          >
            ×
          </button>
        </div>
      ))}
      <span className="sa-field__hint">
        Optional overrides: auto-detector already recognizes standard aliases ({`colore -> color, pol -> polish, variety -> gemType, fancy_intensity -> intensity`}).
      </span>
    </div>
  );
}

export default function AdminVendorsPage() {
  const {
    vendors,
    totalCount,
    page,
    pageSize,
    filters,
    stoneTypes,
    modalMode,
    viewVendor,
    editVendor,
    importVendor,
    latestImportByVendor,
    viewVendorImports,
  } = useLoaderData();
  const actionData = useActionData();
  const previewFetcher = useFetcher();
  const importFetcher = useFetcher();
  const navigation = useNavigation();
  const isBusy = navigation.state !== "idle";

  const stoneMap = new Map(stoneTypes.map((s) => [s.stoneKey, s]));
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const buildUrl = (overrides = {}) => {
    const params = new URLSearchParams();
    const merged = { ...filters, page, ...overrides };
    if (merged.q) params.set("q", merged.q);
    if (merged.stoneKey) params.set("stoneKey", merged.stoneKey);
    if (merged.status) params.set("status", merged.status);
    if (merged.page > 1) params.set("page", String(merged.page));
    if (merged.modal) params.set("modal", merged.modal);
    if (merged.viewVendor) params.set("viewVendor", merged.viewVendor);
    if (merged.editVendor) params.set("editVendor", merged.editVendor);
    if (merged.importVendor) params.set("importVendor", merged.importVendor);
    const qs = params.toString();
    return qs ? `/admin/feeds/vendors?${qs}` : "/admin/feeds/vendors";
  };

  const baseReturnUrl = buildUrl({ modal: "", viewVendor: "", editVendor: "", importVendor: "" });

  // Vendor create/edit modal state
  const activeVendorForm = modalMode === "create" ? {} : editVendor;
  const [formStoneKey, setFormStoneKey] = useState(
    () =>
      activeVendorForm?.stoneKey ||
      resolveStoneKeyFromVendor(activeVendorForm || stoneTypes[0], stoneTypes),
  );
  const [formCategory, setFormCategory] = useState(
    () =>
      activeVendorForm?.category ||
      stoneMap.get(formStoneKey)?.displayName ||
      DEFAULT_STONE_TYPES[0].displayName,
  );
  const [formColumnMap, setFormColumnMap] = useState(() =>
    normalizeColumnMapInput(activeVendorForm?.columnMap),
  );

  useEffect(() => {
    const nextVendor = modalMode === "create" ? null : editVendor;
    const key = nextVendor?.stoneKey || resolveStoneKeyFromVendor(nextVendor, stoneTypes);
    setFormStoneKey(key);
    setFormCategory(nextVendor?.category || stoneMap.get(key)?.displayName || "Natural Diamonds");
    setFormColumnMap(normalizeColumnMapInput(nextVendor?.columnMap));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalMode, editVendor?.id]);

  // Smart CSV Import Modal state
  const [importMode, setImportMode] = useState("full_sync");
  const [importSource, setImportSource] = useState("upload");
  const [csvText, setCsvText] = useState("");
  const [fileName, setFileName] = useState("");
  const [importColumnMap, setImportColumnMap] = useState({});
  const [saveColumnMap, setSaveColumnMap] = useState(true);

  useEffect(() => {
    if (importVendor) {
      setImportMode("full_sync");
      setImportSource(importVendor.feedUrl && !csvText ? "upload" : "upload");
      setCsvText("");
      setFileName("");
      setImportColumnMap(normalizeColumnMapInput(importVendor.columnMap));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [importVendor?.id]);

  const handleCsvFileUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result || ""));
    };
    reader.readAsText(file);
  };

  const triggerPreview = () => {
    if (!importVendor || !csvText.trim()) return;
    previewFetcher.submit(
      {
        intent: "previewCsv",
        vendorId: importVendor.id,
        mode: importMode,
        csvText,
        columnMap: JSON.stringify(importColumnMap),
      },
      { method: "post" },
    );
  };

  const triggerSmartImport = () => {
    if (!importVendor) return;
    importFetcher.submit(
      {
        intent: "runSmartImport",
        vendorId: importVendor.id,
        mode: importMode,
        source: importSource,
        fileName,
        csvText,
        columnMap: JSON.stringify(importColumnMap),
        saveColumnMap: saveColumnMap ? "1" : "0",
      },
      { method: "post" },
    );
  };

  const previewResult = previewFetcher.data?.intent === "previewCsv" ? previewFetcher.data : null;
  const importResult = importFetcher.data?.intent === "runSmartImport" ? importFetcher.data : null;

  return (
    <>
      <header className="sa-topbar">
        <div>
          <h1 className="sa-title">Vendors &amp; Smart Importer</h1>
          <p className="sa-subtitle">
            Manage supplier feeds, DB-driven stone type rules, column key-pair mappings, and CSV syncs.
          </p>
        </div>
        <div className="sa-row">
          <Link className="sa-button sa-button--primary" to={buildUrl({ modal: "create" })}>
            + Add Vendor
          </Link>
        </div>
      </header>

      {actionData?.error && (
        <div className="sa-banner sa-banner--critical">
          <span className="sa-banner__title">Action failed</span>
          <span>{actionData.error}</span>
        </div>
      )}

      {actionData?.intent === "importUrl" && actionData?.ok && (
        <div className="sa-banner sa-banner--positive">
          <span className="sa-banner__title">Feed sync started</span>
          <span>Background import job `{actionData.jobId}` is syncing active inventory cleanly.</span>
        </div>
      )}

      <section className="sa-card">
        <Form method="get" className="sa-filters">
          <label className="sa-field" style={{ flex: "1 1 220px" }}>
            <span className="sa-field__label">Search vendors</span>
            <input
              className="sa-input"
              name="q"
              defaultValue={filters.q}
              placeholder="Name, code, category, feed URL..."
            />
          </label>
          <label className="sa-field">
            <span className="sa-field__label">Stone Type</span>
            <select className="sa-select" name="stoneKey" defaultValue={filters.stoneKey}>
              <option value="">All types</option>
              {stoneTypes.map((st) => (
                <option key={st.stoneKey} value={st.stoneKey}>
                  {st.displayName} ({st.shortCode})
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span className="sa-field__label">Status</span>
            <select className="sa-select" name="status" defaultValue={filters.status}>
              <option value="">All</option>
              <option value="enabled">Enabled</option>
              <option value="disabled">Disabled</option>
            </select>
          </label>
          <div className="sa-row">
            <button type="submit" className="sa-button sa-button--primary">
              Apply
            </button>
            <Link className="sa-button" to="/admin/feeds/vendors">
              Reset
            </Link>
          </div>
        </Form>
      </section>

      <section className="sa-card">
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th>Vendor</th>
                <th>Stone Type</th>
                <th>Feed Type</th>
                <th>Active Stones</th>
                <th>Latest Sync</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {vendors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="sa-table__empty">
                    No vendors match these filters.
                  </td>
                </tr>
              ) : (
                vendors.map((vendor) => {
                  const key = vendor.stoneKey || resolveStoneKeyFromVendor(vendor, stoneTypes);
                  const st = stoneMap.get(key) || stoneTypes[0];
                  const latest = latestImportByVendor[vendor.id];
                  const isRunning = Boolean(vendor.currentImportJobId);

                  return (
                    <tr key={vendor.id}>
                      <td>
                        <div className="sa-primary">{vendor.name}</div>
                        <div className="sa-muted sa-mono">
                          {vendor.vendorCode || "—"} · {vendor.category}
                        </div>
                      </td>
                      <td>
                        <span className="sa-vendor-category">
                          <span className={`sa-vendor-category__dot ${st?.badgeClass || "is-natural"}`} />
                          <span>{st?.displayName || vendor.category}</span>
                        </span>
                      </td>
                      <td>{vendor.feedType}</td>
                      <td className="sa-nowrap">
                        <Link to={`/admin/feeds/diamonds?vendor=${encodeURIComponent(vendor.id)}`}>
                          <strong>{formatNumber(vendor.diamondCount)}</strong>
                        </Link>
                      </td>
                      <td>
                        {latest ? (
                          <div className="sa-stack" style={{ gap: 2 }}>
                            <span
                              className={`sa-badge ${
                                latest.status === "SUCCESS"
                                  ? "sa-badge--positive"
                                  : latest.status === "FAILED"
                                    ? "sa-badge--critical"
                                    : "sa-badge--info"
                              }`}
                            >
                              {latest.status} ({latest.mode || "full_sync"})
                            </span>
                            <span className="sa-muted" style={{ fontSize: 12 }}>
                              +{latest.insertedCount || 0} new / ~{latest.updatedCount || 0} upd /{" "}
                              {latest.skippedCount || 0} skip
                            </span>
                          </div>
                        ) : vendor.lastImportAt ? (
                          <span>{formatDateTime(vendor.lastImportAt)}</span>
                        ) : (
                          <span className="sa-muted">Never synced</span>
                        )}
                      </td>
                      <td>
                        <Form method="post" style={{ display: "inline" }}>
                          <input type="hidden" name="intent" value="toggle" />
                          <input type="hidden" name="id" value={vendor.id} />
                          <input type="hidden" name="enabled" value={vendor.enabled ? "false" : "true"} />
                          <button
                            type="submit"
                            className={`sa-status-pill ${vendor.enabled ? "is-enabled" : "is-disabled"}`}
                            style={{ border: 0, cursor: "pointer" }}
                          >
                            <i />
                            {vendor.enabled ? "Enabled" : "Disabled"}
                          </button>
                        </Form>
                      </td>
                      <td className="sa-nowrap">
                        <div className="sa-row" style={{ gap: 6 }}>
                          <Link
                            className="sa-button sa-button--small sa-button--primary"
                            to={buildUrl({ importVendor: vendor.id })}
                            title="Smart CSV Upload, Preview & Key-Pair Update"
                          >
                            Smart Import
                          </Link>
                          <Form method="post" style={{ display: "inline" }}>
                            <input type="hidden" name="intent" value="importUrl" />
                            <input type="hidden" name="id" value={vendor.id} />
                            <button
                              type="submit"
                              className="sa-button sa-button--small"
                              disabled={!vendor.hasFeedUrl || isRunning || isBusy}
                              title="Sync from Feed URL"
                            >
                              <AdminIcon name="refresh" size={14} />
                              {isRunning ? "Running..." : "Sync URL"}
                            </button>
                          </Form>
                          <Link
                            className="sa-button sa-button--small"
                            to={buildUrl({ viewVendor: vendor.id })}
                            aria-label={`View ${vendor.name}`}
                          >
                            <AdminIcon name="view" size={14} />
                          </Link>
                          <Link
                            className="sa-button sa-button--small"
                            to={buildUrl({ editVendor: vendor.id })}
                            aria-label={`Edit ${vendor.name}`}
                          >
                            <AdminIcon name="edit" size={14} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="sa-pagination">
            <span className="sa-muted">
              Page {page} of {totalPages} ({formatNumber(totalCount)} vendors)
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

      {/* Create / Edit Vendor Modal */}
      {(modalMode === "create" || editVendor) && (
        <div className="sa-modal-backdrop">
          <div className="sa-modal sa-modal--wide" role="dialog" aria-modal="true">
            <div className="sa-modal__header">
              <div>
                <p className="sa-modal__eyebrow">{editVendor ? "EDIT VENDOR FEED" : "NEW VENDOR FEED"}</p>
                <h2>{editVendor ? `Edit ${editVendor.name}` : "Add Vendor Feed"}</h2>
              </div>
              <Link className="sa-modal__close" to={baseReturnUrl} aria-label="Close modal">
                ×
              </Link>
            </div>
            <div className="sa-modal__body">
              <Form method="post" className="sa-stack">
                <input type="hidden" name="intent" value={editVendor ? "update" : "create"} />
                {editVendor && <input type="hidden" name="id" value={editVendor.id} />}
                <input type="hidden" name="returnTo" value={baseReturnUrl} />
                <input type="hidden" name="columnMap" value={JSON.stringify(formColumnMap)} />

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Vendor Name *</span>
                    <input
                      className="sa-input"
                      name="name"
                      required
                      defaultValue={editVendor?.name || ""}
                    />
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Vendor Code</span>
                    <input
                      className="sa-input"
                      name="vendorCode"
                      placeholder="e.g. NVD-GEM, SAM-NCD"
                      defaultValue={editVendor?.vendorCode || ""}
                    />
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Stone Type Config (DB Key)</span>
                    <select
                      className="sa-select"
                      name="stoneKey"
                      value={formStoneKey}
                      onChange={(e) => {
                        const nextKey = e.target.value;
                        setFormStoneKey(nextKey);
                        const cfg = stoneMap.get(nextKey);
                        if (cfg && !editVendor) setFormCategory(cfg.displayName);
                      }}
                    >
                      {stoneTypes.map((st) => (
                        <option key={st.stoneKey} value={st.stoneKey}>
                          {st.displayName} ({st.stoneKey})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Category Display Label</span>
                    <input
                      className="sa-input"
                      name="category"
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                    />
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Feed Type</span>
                    <select className="sa-select" name="feedType" defaultValue={editVendor?.feedType || "Global"}>
                      {FEED_TYPES.map((ft) => (
                        <option key={ft} value={ft}>
                          {ft}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Enabled</span>
                    <label className="sa-row" style={{ minHeight: 34 }}>
                      <input
                        type="checkbox"
                        name="enabled"
                        defaultChecked={editVendor ? editVendor.enabled : true}
                      />
                      <span>Serve this vendor&apos;s inventory on storefront</span>
                    </label>
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Feed CSV URL</span>
                    <input
                      className="sa-input"
                      name="feedUrl"
                      placeholder={
                        editVendor?.hasFeedUrl
                          ? "Configured (hidden) — leave blank to keep"
                          : "https://supplier.example.com/feed.csv"
                      }
                      defaultValue=""
                    />
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Private Store Domain (optional)</span>
                    <input
                      className="sa-input"
                      name="ownerShop"
                      placeholder="Leave blank for global, or store.myshopify.com"
                      defaultValue={editVendor?.ownerShop || ""}
                    />
                  </label>
                </div>

                <KeyPairMapperEditor value={formColumnMap} onChange={setFormColumnMap} />

                <div className="sa-row" style={{ justifyContent: "space-between", paddingTop: 8 }}>
                  {editVendor ? (
                    <span className="sa-muted">
                      Active stones: {formatNumber(editVendor.diamondCount)}
                    </span>
                  ) : (
                    <span />
                  )}
                  <div className="sa-row">
                    <Link className="sa-button" to={baseReturnUrl}>
                      Cancel
                    </Link>
                    <button type="submit" className="sa-button sa-button--primary" disabled={isBusy}>
                      {editVendor ? "Save Changes" : "Create Vendor"}
                    </button>
                  </div>
                </div>
              </Form>

              {editVendor && (
                <Form
                  method="post"
                  style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--sa-border)" }}
                >
                  <input type="hidden" name="intent" value="delete" />
                  <input type="hidden" name="id" value={editVendor.id} />
                  <input type="hidden" name="returnTo" value={baseReturnUrl} />
                  <div className="sa-row" style={{ justifyContent: "space-between" }}>
                    <span className="sa-muted">
                      Deleting removes all synced diamonds &amp; import logs for this vendor.
                    </span>
                    <button type="submit" className="sa-button sa-button--critical sa-button--small">
                      Delete Vendor
                    </button>
                  </div>
                </Form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Intelligent CSV Upload / Preview / Key-Pair Update Modal */}
      {importVendor && (
        <div className="sa-modal-backdrop">
          <div className="sa-modal sa-modal--wide" role="dialog" aria-modal="true">
            <div className="sa-modal__header">
              <div>
                <p className="sa-modal__eyebrow">INTELLIGENT STONE IMPORTER</p>
                <h2>
                  Import / Update — {importVendor.name} (
                  {stoneMap.get(importVendor.stoneKey || resolveStoneKeyFromVendor(importVendor, stoneTypes))?.displayName ||
                    importVendor.category}
                  )
                </h2>
              </div>
              <Link className="sa-modal__close" to={baseReturnUrl} aria-label="Close modal">
                ×
              </Link>
            </div>
            <div className="sa-modal__body sa-stack">
              {importResult?.ok && (
                <div className="sa-banner sa-banner--positive">
                  <span className="sa-banner__title">Import Complete ({importResult.mode})</span>
                  <span>
                    Inserted <strong>{importResult.insertedCount}</strong> · Updated{" "}
                    <strong>{importResult.updatedCount}</strong> · Skipped{" "}
                    <strong>{importResult.skippedCount}</strong> · Archived{" "}
                    <strong>{importResult.archivedCount}</strong> · Active Catalog:{" "}
                    <strong>{formatNumber(importResult.diamondCount)}</strong>
                  </span>
                </div>
              )}
              {(importResult?.error || previewResult?.error) && (
                <div className="sa-banner sa-banner--critical">
                  <span className="sa-banner__title">Import Diagnostic Error</span>
                  <span>{importResult?.error || previewResult?.error}</span>
                </div>
              )}

              <div className="sa-grid-2">
                <label className="sa-field">
                  <span className="sa-field__label">Import Strategy</span>
                  <select
                    className="sa-select"
                    value={importMode}
                    onChange={(e) => setImportMode(e.target.value)}
                  >
                    <option value="full_sync">Full Sync (Upsert CSV + Archive Missing)</option>
                    <option value="merge_update">Key-Pair Merge Update (Update Only Mapped Columns)</option>
                  </select>
                </label>
                <label className="sa-field">
                  <span className="sa-field__label">Source</span>
                  <select
                    className="sa-select"
                    value={importSource}
                    onChange={(e) => setImportSource(e.target.value)}
                  >
                    <option value="upload">Upload / Paste CSV</option>
                    <option value="url" disabled={!importVendor.hasFeedUrl}>
                      Fetch Vendor Feed URL {importVendor.hasFeedUrl ? "" : "(None set)"}
                    </option>
                  </select>
                </label>
              </div>

              <div className="sa-row" style={{ justifyContent: "space-between" }}>
                <span className="sa-muted">
                  Need the exact canonical template for{" "}
                  <strong>{importVendor.stoneKey || resolveStoneKeyFromVendor(importVendor, stoneTypes)}</strong>?
                </span>
                <a
                  className="sa-button sa-button--small"
                  href={`/admin/feeds/vendors?downloadSample=${encodeURIComponent(
                    importVendor.stoneKey || resolveStoneKeyFromVendor(importVendor, stoneTypes),
                  )}`}
                >
                  Download Sample CSV
                </a>
              </div>

              {importSource === "upload" && (
                <>
                  <label className="sa-field">
                    <span className="sa-field__label">Choose CSV / TSV File</span>
                    <input
                      type="file"
                      accept=".csv,.tsv,.txt,text/csv"
                      className="sa-input"
                      onChange={handleCsvFileUpload}
                    />
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">
                      CSV Content {fileName ? `(${fileName})` : "(or paste CSV rows directly)"}
                    </span>
                    <textarea
                      className="sa-textarea sa-mono"
                      rows={5}
                      placeholder="stockId,shape,carats,color,intensity,gemType,clarity,price"
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                    />
                  </label>
                </>
              )}

              <KeyPairMapperEditor value={importColumnMap} onChange={setImportColumnMap} />

              <label className="sa-row">
                <input
                  type="checkbox"
                  checked={saveColumnMap}
                  onChange={(e) => setSaveColumnMap(e.target.checked)}
                />
                <span>Save custom column key-pair mapping on this vendor for future syncs</span>
              </label>

              {previewResult?.ok && (
                <div className="sa-card" style={{ padding: 14, background: "#f8fafc" }}>
                  <div className="sa-card__header" style={{ marginBottom: 8 }}>
                    <h3 className="sa-card__title">
                      Dry-Run Preview ({previewResult.validRows} ready / {previewResult.skippedRows} skipped)
                    </h3>
                    <span className="sa-badge sa-badge--info">{previewResult.stoneDisplayName}</span>
                  </div>
                  <div className="sa-stack" style={{ gap: 8, fontSize: 12.5 }}>
                    <div>
                      <strong>Detected Column Map:</strong>{" "}
                      {Object.entries(previewResult.mappedHeaders || {})
                        .map(([h, k]) => `${h} -> ${k}`)
                        .join(", ") || "None"}
                    </div>
                    {previewResult.unmappedHeaders?.length > 0 && (
                      <div className="sa-muted">
                        <strong>Ignored Unmapped Headers:</strong> {previewResult.unmappedHeaders.join(", ")}
                      </div>
                    )}
                    {previewResult.missingRequiredHeaders?.length > 0 && importMode === "full_sync" && (
                      <div style={{ color: "var(--sa-critical)" }}>
                        <strong>Missing Required Headers:</strong>{" "}
                        {previewResult.missingRequiredHeaders.join(", ")}
                      </div>
                    )}
                    {previewResult.warnings?.length > 0 && (
                      <details>
                        <summary style={{ cursor: "pointer", fontWeight: 600 }}>
                          {previewResult.warnings.length} normalization warning(s)
                        </summary>
                        <ul>
                          {previewResult.warnings.slice(0, 12).map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {previewResult.sampleNormalized?.length > 0 && (
                      <div className="sa-preview-scroll">
                        <table className="sa-table">
                          <thead>
                            <tr>
                              <th>stockId</th>
                              <th>stoneKey</th>
                              <th>shape</th>
                              <th>carats</th>
                              <th>color</th>
                              <th>intensity</th>
                              <th>gemType</th>
                              <th>clarity</th>
                              <th>price</th>
                            </tr>
                          </thead>
                          <tbody>
                            {previewResult.sampleNormalized.map((row, idx) => (
                              <tr key={idx}>
                                <td className="sa-mono">{row.stockId}</td>
                                <td>{row.stoneKey}</td>
                                <td>{row.shape || "—"}</td>
                                <td>{row.carats ?? "—"}</td>
                                <td>{row.color || "—"}</td>
                                <td>{row.intensity || "—"}</td>
                                <td>{row.gemType || "—"}</td>
                                <td>{row.clarity || "—"}</td>
                                <td>{row.price ?? "—"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="sa-row" style={{ justifyContent: "flex-end" }}>
                <Link className="sa-button" to={baseReturnUrl}>
                  Close
                </Link>
                {importSource === "upload" && (
                  <button
                    type="button"
                    className="sa-button"
                    disabled={!csvText.trim() || previewFetcher.state !== "idle"}
                    onClick={triggerPreview}
                  >
                    {previewFetcher.state !== "idle" ? "Analyzing..." : "Preview & Map Columns"}
                  </button>
                )}
                <button
                  type="button"
                  className="sa-button sa-button--primary"
                  disabled={
                    (importSource === "upload" && !csvText.trim()) ||
                    importFetcher.state !== "idle"
                  }
                  onClick={triggerSmartImport}
                >
                  {importFetcher.state !== "idle"
                    ? "Importing..."
                    : importMode === "merge_update"
                      ? "Apply Key-Pair Update"
                      : "Run Full Sync"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Vendor + Recent Import Audit Logs Modal */}
      {viewVendor && (
        <div className="sa-modal-backdrop">
          <div className="sa-modal sa-modal--wide" role="dialog" aria-modal="true">
            <div className="sa-modal__header">
              <div>
                <p className="sa-modal__eyebrow">VENDOR DETAILS</p>
                <h2>{viewVendor.name}</h2>
              </div>
              <Link className="sa-modal__close" to={baseReturnUrl} aria-label="Close modal">
                ×
              </Link>
            </div>
            <div className="sa-modal__body">
              <div className="sa-vendor-summary">
                <div>
                  <span className="sa-muted">Active Stones</span>
                  <strong>{formatNumber(viewVendor.diamondCount)}</strong>
                </div>
                <span className="sa-category-pill">
                  {viewVendor.stoneKey || resolveStoneKeyFromVendor(viewVendor, stoneTypes)} ·{" "}
                  {viewVendor.category}
                </span>
              </div>
              <dl className="sa-vendor-details">
                <div>
                  <dt>Vendor Code</dt>
                  <dd className="sa-mono">{viewVendor.vendorCode || "—"}</dd>
                </div>
                <div className="sa-vendor-details__url">
                  <dt>Feed URL</dt>
                  <dd>{viewVendor.hasFeedUrl ? "Configured (hidden for security)" : "—"}</dd>
                </div>
                <div>
                  <dt>Saved Column Map</dt>
                  <dd className="sa-mono">
                    {viewVendor.columnMap && Object.keys(viewVendor.columnMap).length > 0
                      ? JSON.stringify(viewVendor.columnMap)
                      : "Using DB StoneTypeConfig defaults"}
                  </dd>
                </div>
                <div>
                  <dt>Recent Import Runs</dt>
                  <dd>
                    {viewVendorImports.length === 0 ? (
                      <span className="sa-muted">No recorded runs yet.</span>
                    ) : (
                      <ul style={{ margin: 0, paddingLeft: 18 }}>
                        {viewVendorImports.map((run) => (
                          <li key={run.id} style={{ marginBottom: 6 }}>
                            <strong>{run.status}</strong> ({run.mode || "full_sync"}, {run.source || "url"}) ·{" "}
                            +{run.insertedCount || 0} ins / ~{run.updatedCount || 0} upd /{" "}
                            {run.skippedCount || 0} skip / {run.archivedCount || 0} arch ·{" "}
                            {formatDateTime(run.completedAt || run.startedAt)}
                            {run.error ? ` — Error: ${run.error}` : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                  </dd>
                </div>
              </dl>
              <div className="sa-vendor-view-actions sa-row">
                <Link
                  className="sa-button sa-button--primary"
                  to={buildUrl({ viewVendor: "", importVendor: viewVendor.id })}
                >
                  Open Smart Importer
                </Link>
                <Link className="sa-button" to={buildUrl({ viewVendor: "", editVendor: viewVendor.id })}>
                  Edit Vendor
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
