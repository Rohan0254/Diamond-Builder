/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";

function fmtUsd(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

function DiamondThumb({ src, alt }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        style={{
          width: "44px",
          height: "44px",
          borderRadius: "8px",
          background: "#f4f5f7",
          border: "1px solid #e5e7eb",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#9ca3af",
          flexShrink: 0,
        }}
        aria-hidden="true"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polygon points="6 3 18 3 22 9 12 21 2 9 6 3" />
          <line x1="2" y1="9" x2="22" y2="9" />
          <polyline points="12 21 8.5 9 6 3" />
          <polyline points="12 21 15.5 9 18 3" />
        </svg>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt || "Diamond"}
      loading="lazy"
      onError={() => setFailed(true)}
      style={{
        width: "44px",
        height: "44px",
        borderRadius: "8px",
        objectFit: "cover",
        border: "1px solid #e5e7eb",
        background: "#f9fafb",
        flexShrink: 0,
        display: "block",
      }}
    />
  );
}

export default function VendorDiamondsModal({
  vendor,
  data,
  loading,
  onClose,
  onQueryChange,
}) {
  const [searchInput, setSearchInput] = useState("");
  const page = Number(data?.page || 1);
  const pageSize = Number(data?.pageSize || 24);
  const totalCount = Number(data?.totalCount ?? vendor?.diamondCount ?? 0);
  const totalPages = Math.max(1, Number(data?.totalPages || Math.ceil(totalCount / pageSize)));
  const diamonds = Array.isArray(data?.diamonds) ? data.diamonds : [];

  useEffect(() => {
    setSearchInput("");
  }, [vendor?.id]);

  useEffect(() => {
    if (!vendor) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [vendor, onClose]);

  useEffect(() => {
    if (!vendor) return undefined;
    const timer = setTimeout(() => {
      onQueryChange(1, searchInput.trim());
    }, 280);
    return () => clearTimeout(timer);
    // Only re-run when vendor or search text changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendor?.id, searchInput]);

  if (!vendor) return null;

  const startIdx = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(totalCount, page * pageSize);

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
        aria-label="Close diamonds list modal"
        onClick={onClose}
        style={{
          position: "fixed",
          inset: 0,
          border: "none",
          background: "rgba(15, 23, 42, 0.4)",
          cursor: "default",
        }}
      />
      <div
        id="wsc-vendor-diamonds-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wsc-vendor-diamonds-title"
        style={{
          position: "relative",
          zIndex: 1,
          width: "100%",
          maxWidth: "980px",
          maxHeight: "86vh",
          display: "flex",
          flexDirection: "column",
          background: "#ffffff",
          borderRadius: "12px",
          border: "1px solid #e3e3e3",
          boxShadow: "0 16px 40px rgba(0, 0, 0, 0.16)",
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
            gap: "12px",
            padding: "14px 18px",
            borderBottom: "1px solid #ebebeb",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <h2
              id="wsc-vendor-diamonds-title"
              style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: "#303030" }}
            >
              {vendor.name}
            </h2>
            <span
              style={{
                padding: "2px 8px",
                borderRadius: "999px",
                background: "#f1f2f3",
                color: "#616161",
                fontSize: "11.5px",
                fontWeight: 500,
              }}
            >
              {vendor.category}
            </span>
            <span
              style={{
                padding: "2px 8px",
                borderRadius: "999px",
                background: "#eef2ff",
                color: "#3730a3",
                fontSize: "11.5px",
                fontWeight: 600,
              }}
            >
              {totalCount.toLocaleString()} {totalCount === 1 ? "stone" : "stones"}
            </span>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "6px",
              border: "none",
              background: "transparent",
              color: "#616161",
              fontSize: "20px",
              lineHeight: 1,
              cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>

        <div
          style={{
            padding: "10px 18px",
            borderBottom: "1px solid #f1f2f3",
            background: "#fafafa",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "10px",
            flexShrink: 0,
          }}
        >
          <div style={{ position: "relative", flex: "1 1 280px", maxWidth: "360px" }}>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by SKU, shape, report #..."
              style={{
                width: "100%",
                height: "32px",
                padding: searchInput ? "0 28px 0 10px" : "0 10px",
                borderRadius: "8px",
                border: "1px solid #c9cccf",
                background: "#ffffff",
                color: "#303030",
                fontSize: "12.5px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />
            {searchInput && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchInput("")}
                style={{
                  position: "absolute",
                  right: "6px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  border: "none",
                  background: "transparent",
                  color: "#616161",
                  fontSize: "15px",
                  cursor: "pointer",
                  padding: "0 4px",
                }}
              >
                ×
              </button>
            )}
          </div>
          {loading && (
            <span style={{ fontSize: "12px", color: "#616161" }}>Loading…</span>
          )}
        </div>

        <div style={{ flex: 1, overflowY: "auto", overflowX: "auto" }}>
          {data?.error ? (
            <div style={{ padding: "32px 18px", textAlign: "center", color: "#b91c1c", fontSize: "13px" }}>
              {data.error}
            </div>
          ) : !loading && diamonds.length === 0 ? (
            <div style={{ padding: "36px 18px", textAlign: "center", color: "#616161", fontSize: "13px" }}>
              No diamonds match your search.
            </div>
          ) : (
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "12.5px",
                color: "#303030",
              }}
            >
              <thead>
                <tr
                  style={{
                    background: "#f9fafb",
                    borderBottom: "1px solid #e5e7eb",
                    textAlign: "left",
                    color: "#616161",
                    fontSize: "11.5px",
                    position: "sticky",
                    top: 0,
                    zIndex: 1,
                  }}
                >
                  <th style={{ padding: "9px 14px", fontWeight: 600 }}>Diamond</th>
                  <th style={{ padding: "9px 12px", fontWeight: 600 }}>Configuration</th>
                  <th style={{ padding: "9px 12px", fontWeight: 600 }}>Certificate</th>
                  <th style={{ padding: "9px 12px", fontWeight: 600, textAlign: "right" }}>Price</th>
                  <th style={{ padding: "9px 14px", fontWeight: 600, textAlign: "right" }}>Shipping</th>
                </tr>
              </thead>
              <tbody>
                {diamonds.map((d) => {
                  const specs = [
                    d.carats != null ? `${d.carats} ct` : null,
                    d.gemType || null,
                    d.intensity || null,
                    d.color ? `Color ${d.color}` : null,
                    d.clarity || null,
                    d.cut ? `Cut ${d.cut}` : null,
                    d.polish ? `Pol ${d.polish}` : null,
                    d.symmetry ? `Sym ${d.symmetry}` : null,
                    d.fluorescence ? `Flo ${d.fluorescence}` : null,
                  ].filter(Boolean);
                  const certLabel = [d.certificate, d.reportNo].filter(Boolean).join(" ") || "—";
                  return (
                    <tr
                      key={d.id}
                      style={{
                        borderBottom: "1px solid #f1f2f3",
                        opacity: loading ? 0.65 : 1,
                      }}
                    >
                      <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: "200px" }}>
                          <DiamondThumb
                            src={d.image}
                            alt={`${d.carats || ""}ct ${d.shape || "Diamond"}`}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, color: "#111827" }}>
                              {d.carats != null ? `${d.carats} ct ` : ""}
                              {d.shape || d.gemType || "Diamond"}
                            </div>
                            <div style={{ fontSize: "11.5px", color: "#616161", marginTop: "2px" }}>
                              {d.stockId ? `SKU: ${d.stockId}` : "—"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "10px 12px" }}>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", maxWidth: "360px" }}>
                          {specs.map((spec, idx) => (
                            <span
                              key={`${d.id}-s-${idx}`}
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
                      <td style={{ padding: "10px 12px", whiteSpace: "nowrap", color: "#4b5563" }}>
                        {certLabel}
                      </td>
                      <td
                        style={{
                          padding: "10px 12px",
                          whiteSpace: "nowrap",
                          textAlign: "right",
                          fontWeight: 600,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {fmtUsd(d.price)}
                      </td>
                      <td
                        style={{
                          padding: "10px 14px",
                          whiteSpace: "nowrap",
                          textAlign: "right",
                          color: "#4b5563",
                        }}
                      >
                        {d.deliveryDays} {d.deliveryDays === 1 ? "day" : "days"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            padding: "11px 18px",
            borderTop: "1px solid #ebebeb",
            background: "#fafafa",
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: "12px", color: "#616161" }}>
            {totalCount === 0
              ? "0 stones"
              : `Showing ${startIdx.toLocaleString()}–${endIdx.toLocaleString()} of ${totalCount.toLocaleString()}`}
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => onQueryChange(page - 1, searchInput.trim())}
              style={{
                height: "28px",
                padding: "0 10px",
                borderRadius: "6px",
                border: "1px solid #d4d4d4",
                background: page <= 1 || loading ? "#f3f4f6" : "#ffffff",
                color: page <= 1 || loading ? "#9ca3af" : "#303030",
                fontSize: "12px",
                fontWeight: 500,
                cursor: page <= 1 || loading ? "not-allowed" : "pointer",
              }}
            >
              Previous
            </button>
            <span style={{ fontSize: "12px", color: "#4b5563", whiteSpace: "nowrap" }}>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => onQueryChange(page + 1, searchInput.trim())}
              style={{
                height: "28px",
                padding: "0 10px",
                borderRadius: "6px",
                border: "1px solid #d4d4d4",
                background: page >= totalPages || loading ? "#f3f4f6" : "#ffffff",
                color: page >= totalPages || loading ? "#9ca3af" : "#303030",
                fontSize: "12px",
                fontWeight: 500,
                cursor: page >= totalPages || loading ? "not-allowed" : "pointer",
              }}
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
