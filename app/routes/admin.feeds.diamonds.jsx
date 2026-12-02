import { useEffect, useState } from "react";
import { Form, Link, redirect, useActionData, useLoaderData, useNavigation } from "react-router";
import prisma from "../db.server";
import { requireStaff } from "../admin-auth.server";
import { PERMISSIONS } from "../lib/admin/roles";
import { formatDateTime, formatNumber } from "../lib/admin/format";
import { diamondTitle } from "../features/diamonds/diamond-title";
import { clearCategoryFacetsCache } from "../data/diamonds";
import {
  resolveStoneKeyFromVendor,
  resolveStoneType,
  splitFancyColorAndIntensity,
} from "../lib/stone-types";
import { getStoneTypes } from "../stone-types.server";
import AdminIcon from "../components/admin/AdminIcon.jsx";

export const meta = () => [{ title: "Diamonds & Gemstones · Diamond Builder Super Admin" }];

const PAGE_SIZE_OPTIONS = [25, 50, 100];
const OBJECT_ID = /^[a-f\d]{24}$/i;
const SORT_FIELDS = {
  updatedAt: "updatedAt",
  price: "price",
  pricePerCarat: "pricePerCarat",
  carats: "carats",
  vendor: "vendorId",
  shape: "shape",
  color: "color",
  gemType: "gemType",
  cut: "cut",
  certificate: "certificate",
};
const COLUMNS_LIST = [
  ["stockId", "Stock ID"],
  ["reportNo", "Report No."],
  ["stoneKey", "Stone Type"],
  ["gemType", "Gem Type"],
  ["shape", "Shape"],
  ["carats", "Carats"],
  ["color", "Color"],
  ["intensity", "Intensity"],
  ["clarity", "Clarity"],
  ["cut", "Cut"],
  ["polish", "Polish"],
  ["symmetry", "Symmetry"],
  ["fluorescence", "Fluorescence"],
  ["certificate", "Certificate"],
  ["price", "Price"],
  ["pricePerCarat", "$/ct"],
  ["updatedAt", "Updated"],
];

const DEFAULT_VISIBLE_COLUMNS = [
  "stockId",
  "reportNo",
  "stoneKey",
  "gemType",
  "shape",
  "carats",
  "color",
  "intensity",
  "clarity",
  "price",
  "updatedAt",
];

function optFloat(val) {
  const s = String(val ?? "").trim();
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function optStr(val) {
  const s = String(val ?? "").trim();
  return s || null;
}

export const loader = async ({ request }) => {
  await requireStaff(request, PERMISSIONS.VENDORS_MANAGE);
  const url = new URL(request.url);
  const params = url.searchParams;

  const page = Math.max(1, Number(params.get("page")) || 1);
  const pageSize = PAGE_SIZE_OPTIONS.includes(Number(params.get("pageSize")))
    ? Number(params.get("pageSize"))
    : 25;
  const sort = SORT_FIELDS[params.get("sort")] ? params.get("sort") : "updatedAt";
  const direction = params.get("direction") === "asc" ? "asc" : "desc";
  const q = (params.get("q") ?? "").trim().slice(0, 120);
  const stockId = (params.get("stockId") ?? "").trim().slice(0, 120);
  const vendor = (params.get("vendor") ?? "").trim();
  const stoneKey = (params.get("stoneKey") ?? "").trim();
  const reportNo = (params.get("reportNo") ?? "").trim().slice(0, 120);
  const gemType = (params.get("gemType") ?? "").trim().slice(0, 80);
  const statusFilter = params.get("status") ?? "active";
  const editDiamondId = (params.get("editDiamond") ?? "").trim();

  const [vendors, stoneTypes] = await Promise.all([
    prisma.vendor.findMany({
      orderBy: [{ name: "asc" }],
      select: { id: true, name: true, vendorCode: true, category: true, stoneKey: true },
    }),
    getStoneTypes({ includeInactive: true }),
  ]);

  const stoneMap = new Map(stoneTypes.map((st) => [st.stoneKey, st]));
  const matchingVendors = stoneKey
    ? vendors.filter((v) => (v.stoneKey || resolveStoneKeyFromVendor(v, stoneTypes)) === stoneKey)
    : [];
  const matchingVendorIds = matchingVendors.map((v) => v.id);

  // Match search text dynamically against DB StoneTypeConfig names/categories
  const qLower = q.toLowerCase();
  const qMatchedStoneKeys = q
    ? stoneTypes
        .filter(
          (st) =>
            st.stoneKey.toLowerCase().includes(qLower) ||
            st.displayName.toLowerCase().includes(qLower) ||
            st.shortCode.toLowerCase() === qLower,
        )
        .map((st) => st.stoneKey)
    : [];

  const qSearchOr = q
    ? [
        { stockId: { contains: q, mode: "insensitive" } },
        { reportNo: { contains: q, mode: "insensitive" } },
        { shape: { contains: q, mode: "insensitive" } },
        { color: { contains: q, mode: "insensitive" } },
        { gemType: { contains: q, mode: "insensitive" } },
        { intensity: { contains: q, mode: "insensitive" } },
        { clarity: { contains: q, mode: "insensitive" } },
        { cut: { contains: q, mode: "insensitive" } },
        { certificate: { contains: q, mode: "insensitive" } },
        ...(qMatchedStoneKeys.length > 0 ? [{ stoneKey: { in: qMatchedStoneKeys } }] : []),
      ]
    : [];

  const where = {
    ...(statusFilter === "archived"
      ? { status: { not: 1 } }
      : statusFilter === "all"
        ? {}
        : { status: 1 }),
    ...(vendor && OBJECT_ID.test(vendor) ? { vendorId: vendor } : {}),
    ...(stoneKey
      ? {
          OR: [
            { stoneKey },
            ...(matchingVendorIds.length ? [{ vendorId: { in: matchingVendorIds } }] : []),
          ],
        }
      : {}),
    ...(stockId ? { stockId: { contains: stockId, mode: "insensitive" } } : {}),
    ...(reportNo ? { reportNo: { contains: reportNo, mode: "insensitive" } } : {}),
    ...(gemType ? { gemType: { contains: gemType, mode: "insensitive" } } : {}),
    ...(qSearchOr.length > 0 ? { AND: [{ OR: qSearchOr }] } : {}),
  };

  const [diamonds, totalCount, editDiamond] = await Promise.all([
    prisma.diamond.findMany({
      where,
      orderBy: [{ [SORT_FIELDS[sort]]: direction }, { id: "asc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        vendorId: true,
        stoneKey: true,
        stockId: true,
        status: true,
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
        updatedAt: true,
      },
    }),
    prisma.diamond.count({ where }),
    OBJECT_ID.test(editDiamondId)
      ? prisma.diamond.findUnique({ where: { id: editDiamondId } })
      : Promise.resolve(null),
  ]);

  const vendorMap = new Map(vendors.map((v) => [v.id, v]));
  const items = diamonds.map((d) => {
    const v = vendorMap.get(d.vendorId);
    const key = d.stoneKey || resolveStoneKeyFromVendor(v, stoneTypes);
    const st = stoneMap.get(key) || stoneTypes[0];
    return {
      ...d,
      stoneKey: key,
      stoneDisplayName: st?.displayName || v?.category || "Diamond",
      badgeClass: st?.badgeClass || "is-natural",
      vendorName: v ? `${v.name}${v.vendorCode ? ` (${v.vendorCode})` : ""}` : "Unknown",
      title: diamondTitle({ ...d, vendor: v }, st),
    };
  });

  return {
    items,
    totalCount,
    page,
    pageSize,
    sort,
    direction,
    filters: { q, stockId, vendor, stoneKey, reportNo, gemType, status: statusFilter },
    vendors,
    stoneTypes: stoneTypes.map((st) => ({
      stoneKey: st.stoneKey,
      displayName: st.displayName,
      shortCode: st.shortCode,
      detailMode: st.detailMode,
    })),
    editDiamond,
  };
};

export const action = async ({ request }) => {
  await requireStaff(request, PERMISSIONS.VENDORS_MANAGE);
  const form = await request.formData();
  const intent = String(form.get("intent") || "");
  const returnTo = String(form.get("returnTo") || "/admin/feeds/diamonds");

  if (intent === "updateDiamond") {
    const id = String(form.get("id") || "");
    if (!OBJECT_ID.test(id)) return { ok: false, error: "Invalid diamond ID." };

    const existing = await prisma.diamond.findUnique({
      where: { id },
      select: { id: true, vendorId: true, status: true },
    });
    if (!existing) return { ok: false, error: "Diamond record not found." };

    const stoneTypes = await getStoneTypes({ includeInactive: true });
    const stoneKey = resolveStoneType(String(form.get("stoneKey") || "natural"), stoneTypes).stoneKey;
    const stoneConfig = resolveStoneType(stoneKey, stoneTypes);

    const carats = optFloat(form.get("carats"));
    const rawPrice = optFloat(form.get("price"));
    let pricePerCarat = optFloat(form.get("pricePerCarat"));
    let price = rawPrice;
    if ((price == null || price <= 0) && pricePerCarat != null && carats != null && carats > 0) {
      price = Math.round(pricePerCarat * carats * 100) / 100;
    } else if (price != null && carats != null && carats > 0) {
      pricePerCarat = Math.round((price / carats) * 100) / 100;
    }

    const split = splitFancyColorAndIntensity(
      form.get("color"),
      form.get("intensity"),
      form.get("colorShade"),
      stoneConfig.valueMaps,
    );

    const nextStatus = Number(form.get("status")) === 2 ? 2.0 : 1.0;

    const patch = {
      stoneKey,
      status: nextStatus,
      shape: optStr(form.get("shape")),
      carats,
      color: split.color,
      intensity: split.intensity,
      colorShade: split.colorShade,
      gemType: optStr(form.get("gemType")),
      treatment: optStr(form.get("treatment")),
      clarity: optStr(form.get("clarity")),
      cut: optStr(form.get("cut")),
      polish: optStr(form.get("polish")),
      symmetry: optStr(form.get("symmetry")),
      fluorescence: optStr(form.get("fluorescence")),
      certificate: optStr(form.get("certificate")),
      reportNo: optStr(form.get("reportNo")),
      price,
      pricePerCarat,
      compareAtPrice: optFloat(form.get("compareAtPrice")),
      measurement: optStr(form.get("measurement")),
      table: optFloat(form.get("table")),
      depth: optFloat(form.get("depth")),
      lwRatio: optFloat(form.get("lwRatio")),
      image: optStr(form.get("image")),
      video: optStr(form.get("video")),
      pdf: optStr(form.get("pdf")),
    };

    if (Array.isArray(stoneConfig.clearOnImport)) {
      for (const fieldToClear of stoneConfig.clearOnImport) {
        if (fieldToClear in patch) patch[fieldToClear] = null;
      }
    }

    await prisma.diamond.update({ where: { id }, data: patch });

    if (existing.status !== nextStatus) {
      const activeCount = await prisma.diamond.count({
        where: { vendorId: existing.vendorId, status: 1 },
      });
      await prisma.vendor.update({
        where: { id: existing.vendorId },
        data: { diamondCount: activeCount },
      });
    }

    clearCategoryFacetsCache();
    return redirect(returnTo);
  }

  return { ok: false, error: "Unsupported action." };
};

export default function AdminDiamondsPage() {
  const {
    items,
    totalCount,
    page,
    pageSize,
    sort,
    direction,
    filters,
    vendors,
    stoneTypes,
    editDiamond,
  } = useLoaderData();
  const actionData = useActionData();
  const navigation = useNavigation();
  const isBusy = navigation.state !== "idle";

  const [visibleCols, setVisibleCols] = useState(DEFAULT_VISIBLE_COLUMNS);
  const [colsMenuOpen, setColsMenuOpen] = useState(false);

  // Local edit modal stoneKey state for responsive fields
  const [editStoneKey, setEditStoneKey] = useState(editDiamond?.stoneKey || "natural");
  useEffect(() => {
    setEditStoneKey(editDiamond?.stoneKey || "natural");
  }, [editDiamond?.id, editDiamond?.stoneKey]);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const pageUrl = (filterOverrides = {}, optOverrides = {}) => {
    const params = new URLSearchParams();
    const mergedFilters = { ...filters, ...filterOverrides };
    const nextSort = optOverrides.sort ?? sort;
    const nextDir = optOverrides.direction ?? direction;
    const nextPage = optOverrides.page ?? 1;
    const nextSize = optOverrides.pageSize ?? pageSize;

    if (mergedFilters.q) params.set("q", mergedFilters.q);
    if (mergedFilters.stockId) params.set("stockId", mergedFilters.stockId);
    if (mergedFilters.vendor) params.set("vendor", mergedFilters.vendor);
    if (mergedFilters.stoneKey) params.set("stoneKey", mergedFilters.stoneKey);
    if (mergedFilters.reportNo) params.set("reportNo", mergedFilters.reportNo);
    if (mergedFilters.gemType) params.set("gemType", mergedFilters.gemType);
    if (mergedFilters.status && mergedFilters.status !== "active") {
      params.set("status", mergedFilters.status);
    }
    if (nextSort !== "updatedAt") params.set("sort", nextSort);
    if (nextDir !== "desc") params.set("direction", nextDir);
    if (nextSize !== 25) params.set("pageSize", String(nextSize));
    if (nextPage > 1) params.set("page", String(nextPage));
    if (optOverrides.editDiamond) params.set("editDiamond", optOverrides.editDiamond);

    const qs = params.toString();
    return qs ? `/admin/feeds/diamonds?${qs}` : "/admin/feeds/diamonds";
  };

  const baseReturnUrl = pageUrl({}, { page });

  const renderCell = (colKey, diamond) => {
    switch (colKey) {
      case "stockId":
        return <span className="sa-mono">{diamond.stockId}</span>;
      case "reportNo":
        return diamond.pdf && diamond.reportNo ? (
          <a href={diamond.pdf} target="_blank" rel="noreferrer">
            {diamond.reportNo}
          </a>
        ) : (
          diamond.reportNo || "—"
        );
      case "stoneKey":
        return (
          <span className="sa-vendor-category">
            <span className={`sa-vendor-category__dot ${diamond.badgeClass}`} />
            <span>{diamond.stoneDisplayName}</span>
          </span>
        );
      case "gemType":
        return diamond.gemType || "—";
      case "color":
        return diamond.colorShade
          ? `${diamond.color || ""} (${diamond.colorShade})`
          : diamond.color || "—";
      case "intensity":
        return diamond.intensity || "—";
      case "price":
        return diamond.price != null ? `$${Number(diamond.price).toLocaleString()}` : "—";
      case "pricePerCarat":
        return diamond.pricePerCarat != null
          ? `$${Number(diamond.pricePerCarat).toLocaleString()}/ct`
          : "—";
      case "carats":
        return diamond.carats != null ? `${diamond.carats}ct` : "—";
      case "updatedAt":
        return formatDateTime(diamond.updatedAt);
      default:
        return diamond[colKey] || "—";
    }
  };

  return (
    <>
      <header className="sa-topbar">
        <div>
          <h1 className="sa-title">Diamonds &amp; Gemstones Catalog</h1>
          <p className="sa-subtitle">
            Browse standardized canonical inventory keys and edit individual stone key-pairs directly.
          </p>
        </div>
        <div className="sa-row">
          <Link className="sa-button" to="/admin/feeds/vendors">
            Manage Vendors &amp; Imports
          </Link>
        </div>
      </header>

      {actionData?.error && (
        <div className="sa-banner sa-banner--critical">
          <span className="sa-banner__title">Update failed</span>
          <span>{actionData.error}</span>
        </div>
      )}

      <section className="sa-card sa-diamond-filter-card">
        <Form method="get" className="sa-diamond-filters">
          <label className="sa-field">
            <span className="sa-field__label">Search</span>
            <input
              className="sa-input"
              name="q"
              defaultValue={filters.q}
              placeholder="Stock ID, report#, shape, color, gem type..."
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
            <span className="sa-field__label">Vendor</span>
            <select className="sa-select" name="vendor" defaultValue={filters.vendor}>
              <option value="">All vendors</option>
              {vendors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} {v.vendorCode ? `(${v.vendorCode})` : ""}
                </option>
              ))}
            </select>
          </label>
          <label className="sa-field">
            <span className="sa-field__label">Gem Type / Report#</span>
            <input
              className="sa-input"
              name="gemType"
              defaultValue={filters.gemType}
              placeholder="e.g. Sapphire, Ruby..."
            />
          </label>
          <div className="sa-diamond-filter-actions">
            <button type="submit" className="sa-button sa-button--primary">
              Filter
            </button>
            <Link className="sa-button" to="/admin/feeds/diamonds">
              Clear
            </Link>
          </div>
        </Form>
      </section>

      <section className="sa-card sa-diamond-inventory">
        <div className="sa-card__header">
          <div>
            <h2 className="sa-card__title">
              {formatNumber(totalCount)} stone{totalCount === 1 ? "" : "s"}
            </h2>
          </div>
          <div className="sa-row">
            <button
              type="button"
              className="sa-button sa-button--small"
              onClick={() => setColsMenuOpen((v) => !v)}
            >
              <AdminIcon name="columns" size={14} /> Columns ({visibleCols.length})
            </button>
            {["price", "carats", "updatedAt"].map((field) => {
              const active = sort === field;
              const nextDir = active && direction === "desc" ? "asc" : "desc";
              return (
                <Link
                  key={field}
                  className={`sa-button sa-button--small ${active ? "sa-button--primary" : ""}`}
                  to={pageUrl({}, { sort: field, direction: nextDir, page: 1 })}
                >
                  {field} {active ? (direction === "asc" ? "↑" : "↓") : ""}
                </Link>
              );
            })}
          </div>
        </div>

        {colsMenuOpen && (
          <div className="sa-card" style={{ marginBottom: 14, padding: 12, background: "#f8fafc" }}>
            <div className="sa-row" style={{ gap: 12 }}>
              {COLUMNS_LIST.map(([key, label]) => (
                <label key={key} className="sa-row" style={{ gap: 6, fontSize: 12.5 }}>
                  <input
                    type="checkbox"
                    checked={visibleCols.includes(key)}
                    onChange={(e) =>
                      setVisibleCols((curr) =>
                        e.target.checked
                          ? COLUMNS_LIST.map(([k]) => k).filter((k) => curr.includes(k) || k === key)
                          : curr.filter((k) => k !== key),
                      )
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th>Title &amp; Vendor</th>
                {COLUMNS_LIST.filter(([k]) => visibleCols.includes(k)).map(([key, label]) => (
                  <th key={key}>{label}</th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={visibleCols.length + 2} className="sa-table__empty">
                    No stones found for these filters.
                  </td>
                </tr>
              ) : (
                items.map((diamond) => (
                  <tr key={diamond.id}>
                    <td>
                      <div className="sa-primary">{diamond.title}</div>
                      <div className="sa-muted" style={{ fontSize: 12 }}>
                        {diamond.vendorName} {diamond.status !== 1 ? "· Archived" : ""}
                      </div>
                    </td>
                    {COLUMNS_LIST.filter(([k]) => visibleCols.includes(k)).map(([key]) => (
                      <td key={key} className="sa-nowrap">
                        {renderCell(key, diamond)}
                      </td>
                    ))}
                    <td className="sa-nowrap">
                      <Link
                        className="sa-button sa-button--small"
                        to={pageUrl({}, { page, editDiamond: diamond.id })}
                      >
                        <AdminIcon name="edit" size={14} /> Edit Keys
                      </Link>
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
              Page {page} of {totalPages} ({formatNumber(totalCount)} stones)
            </span>
            <div className="sa-row">
              {page > 1 && (
                <Link className="sa-button sa-button--small" to={pageUrl({}, { page: page - 1 })}>
                  Previous
                </Link>
              )}
              {page < totalPages && (
                <Link className="sa-button sa-button--small" to={pageUrl({}, { page: page + 1 })}>
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Edit Stone Key-Pairs Modal */}
      {editDiamond && (
        <div className="sa-modal-backdrop">
          <div className="sa-modal sa-modal--wide" role="dialog" aria-modal="true">
            <div className="sa-modal__header">
              <div>
                <p className="sa-modal__eyebrow">EDIT STONE KEY-PAIRS</p>
                <h2>{editDiamond.stockId}</h2>
              </div>
              <Link className="sa-modal__close" to={baseReturnUrl} aria-label="Close modal">
                ×
              </Link>
            </div>
            <div className="sa-modal__body">
              <Form method="post" className="sa-stack">
                <input type="hidden" name="intent" value="updateDiamond" />
                <input type="hidden" name="id" value={editDiamond.id} />
                <input type="hidden" name="returnTo" value={baseReturnUrl} />

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Stone Type (`stoneKey`)</span>
                    <select
                      className="sa-select"
                      name="stoneKey"
                      value={editStoneKey}
                      onChange={(e) => setEditStoneKey(e.target.value)}
                    >
                      {stoneTypes.map((st) => (
                        <option key={st.stoneKey} value={st.stoneKey}>
                          {st.displayName} ({st.stoneKey})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Catalog Status</span>
                    <select className="sa-select" name="status" defaultValue={editDiamond.status === 2 ? "2" : "1"}>
                      <option value="1">Active (status: 1)</option>
                      <option value="2">Archived / Hidden (status: 2)</option>
                    </select>
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Shape</span>
                    <input className="sa-input" name="shape" defaultValue={editDiamond.shape || ""} />
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Carats</span>
                    <input className="sa-input" name="carats" type="number" step="0.01" defaultValue={editDiamond.carats ?? ""} />
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Color (`color`)</span>
                    <input className="sa-input" name="color" defaultValue={editDiamond.color || ""} />
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Intensity (`intensity`)</span>
                    <input className="sa-input" name="intensity" placeholder="Fancy Intense, Fancy Vivid..." defaultValue={editDiamond.intensity || ""} />
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Gem Type (`gemType`)</span>
                    <input className="sa-input" name="gemType" placeholder="Sapphire, Emerald, Ruby..." defaultValue={editDiamond.gemType || ""} />
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Treatment / Color Shade</span>
                    <div className="sa-row">
                      <input className="sa-input" style={{ flex: 1 }} name="treatment" placeholder="Treatment (Heated, Unheated)" defaultValue={editDiamond.treatment || ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="colorShade" placeholder="Shade / Overtone" defaultValue={editDiamond.colorShade || ""} />
                    </div>
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Clarity / Cut</span>
                    <div className="sa-row">
                      <input className="sa-input" style={{ flex: 1 }} name="clarity" placeholder="Clarity" defaultValue={editDiamond.clarity || ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="cut" placeholder="Cut" defaultValue={editDiamond.cut || ""} />
                    </div>
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Polish / Symmetry / Fluorescence</span>
                    <div className="sa-row">
                      <input className="sa-input" style={{ flex: 1 }} name="polish" placeholder="Polish" defaultValue={editDiamond.polish || ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="symmetry" placeholder="Symmetry" defaultValue={editDiamond.symmetry || ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="fluorescence" placeholder="Fluor." defaultValue={editDiamond.fluorescence || ""} />
                    </div>
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Price (USD) / Price Per Carat / Compare At</span>
                    <div className="sa-row">
                      <input className="sa-input" style={{ flex: 1 }} name="price" type="number" step="0.01" placeholder="Price" defaultValue={editDiamond.price ?? ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="pricePerCarat" type="number" step="0.01" placeholder="$/ct" defaultValue={editDiamond.pricePerCarat ?? ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="compareAtPrice" type="number" step="0.01" placeholder="Compare $" defaultValue={editDiamond.compareAtPrice ?? ""} />
                    </div>
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Certificate / Report No.</span>
                    <div className="sa-row">
                      <input className="sa-input" style={{ flex: 1 }} name="certificate" placeholder="GIA / IGI" defaultValue={editDiamond.certificate || ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="reportNo" placeholder="Report #" defaultValue={editDiamond.reportNo || ""} />
                    </div>
                  </label>
                </div>

                <div className="sa-grid-2">
                  <label className="sa-field">
                    <span className="sa-field__label">Dimensions (Meas / Table% / Depth% / LW)</span>
                    <div className="sa-row">
                      <input className="sa-input" style={{ flex: 1.4 }} name="measurement" placeholder="8.2 * 8.2 * 5.0" defaultValue={editDiamond.measurement || ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="table" type="number" step="0.1" placeholder="Table%" defaultValue={editDiamond.table ?? ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="depth" type="number" step="0.1" placeholder="Depth%" defaultValue={editDiamond.depth ?? ""} />
                      <input className="sa-input" style={{ flex: 1 }} name="lwRatio" type="number" step="0.01" placeholder="L/W" defaultValue={editDiamond.lwRatio ?? ""} />
                    </div>
                  </label>
                  <label className="sa-field">
                    <span className="sa-field__label">Media URLs (Image / Video / PDF)</span>
                    <div className="sa-stack" style={{ gap: 6 }}>
                      <input className="sa-input" name="image" placeholder="Image URL" defaultValue={editDiamond.image || ""} />
                      <input className="sa-input" name="video" placeholder="Video URL" defaultValue={editDiamond.video || ""} />
                      <input className="sa-input" name="pdf" placeholder="PDF URL" defaultValue={editDiamond.pdf || ""} />
                    </div>
                  </label>
                </div>

                <div className="sa-row" style={{ justifyContent: "flex-end", paddingTop: 8 }}>
                  <Link className="sa-button" to={baseReturnUrl}>
                    Cancel
                  </Link>
                  <button type="submit" className="sa-button sa-button--primary" disabled={isBusy}>
                    Save Stone Key-Pairs
                  </button>
                </div>
              </Form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
