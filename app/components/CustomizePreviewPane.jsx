/* eslint-disable react/prop-types -- internal admin preview component */
import { useState } from "react";
import { getThemeContrastColors } from "../lib/storefront-customization.js";

const SAMPLE_STONES = [
  { title: "0.52ct Round", spec: "D · VVS1 · Ex", cert: "GIA", price: "$6,850" },
  { title: "1.20ct Oval", spec: "E · VS1 · Ex", cert: "IGI", price: "$7,420" },
  { title: "1.50ct Emerald", spec: "F · VS1 · Ex", cert: "GIA", price: "$8,960" },
  { title: "1.03ct Pear", spec: "G · VS2 · Ex", cert: "IGI", price: "$6,750" },
  { title: "1.12ct Cushion", spec: "E · VVS2 · Ex", cert: "GIA", price: "$7,980" },
  { title: "1.25ct Princess", spec: "F · VS1 · Ex", cert: "GCAL", price: "$8,450" },
];

function previewTotals(previewState) {
  if (previewState === "empty") {
    return { hasD: false, hasS: false, activeStep: 1, total: "$0" };
  }
  if (previewState === "diamond") {
    return { hasD: true, hasS: false, activeStep: 2, total: "$6,850" };
  }
  return { hasD: true, hasS: true, activeStep: 3, total: "$8,100" };
}

function StripPreview({ draft, theme, previewState, mobile, startWith, onToggleStart }) {
  const { hasD, hasS, activeStep, total } = previewTotals(previewState);
  const p = draft.primaryColor;
  const pTxt = theme.primaryTextColor;
  const s = draft.secondaryColor;
  const sTxt = theme.secondaryTextColor;
  const sMuted = theme.secondaryMutedColor;
  const sBdr = theme.secondaryBorderColor;
  const a = draft.accentColor;
  const aTxt = theme.accentTextColor;
  const r = draft.radiusPx;
  const showTotal = draft.showLiveTotal;
  const stickyStyle = draft.stickyBar
    ? { position: "sticky", top: 0, zIndex: 5, boxShadow: "0 2px 8px rgba(0,0,0,0.08)" }
    : {};

  if (draft.stripStyle === "2") {
    return (
      <div
        style={{ ...stickyStyle, borderBottom: "1px solid #e5e7eb", background: "#fff", padding: mobile ? "8px" : "10px 14px" }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <div style={{ display: "inline-flex", background: s, padding: "3px", borderRadius: "999px", border: `1px solid ${sBdr}`, gap: "4px" }}>
            {[
              { idx: 1, label: hasD ? "✓ 0.52ct Round" : "1. Diamond", on: activeStep === 1 },
              { idx: 2, label: hasS ? "✓ Solitaire" : "2. Setting", on: activeStep === 2 },
              { idx: 3, label: mobile ? "3. Ring" : "3. Complete Ring", on: activeStep === 3 },
            ].map((pill) => (
              <span
                key={pill.idx}
                style={{
                  padding: mobile ? "4px 8px" : "4px 11px",
                  borderRadius: "999px",
                  fontSize: mobile ? "10px" : "11px",
                  fontWeight: pill.on ? 600 : 500,
                  background: pill.on ? p : "transparent",
                  color: pill.on ? pTxt : sTxt,
                }}
              >
                {pill.label}
              </span>
            ))}
          </div>
          {showTotal && (
            <span style={{ fontSize: "11px", color: "#4b5563" }}>
              Est. Total: <strong style={{ color: p === "#FFFFFF" || p === "#F8FAFC" ? "#111827" : p }}>{total}</strong>
            </span>
          )}
        </div>
      </div>
    );
  }

  if (draft.stripStyle === "3") {
    const slotStyle = (active) => ({
      border: `1.5px solid ${active ? a : sBdr}`,
      borderRadius: `${Math.min(r, 12)}px`,
      background: s,
      color: sTxt,
      padding: "8px 10px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "6px",
      fontSize: "11px",
    });

    return (
      <div style={{ ...stickyStyle, background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "10px 14px" }}>
        <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(3, minmax(0, 1fr))", gap: "8px" }}>
          <div style={slotStyle(activeStep === 1)}>
            <div>
              <div style={{ fontWeight: 600, color: sTxt }}>{hasD ? "0.52ct Round" : "1. Select Diamond"}</div>
              <div style={{ color: sMuted, fontSize: "10px" }}>{hasD ? (showTotal ? "$6,850" : "D · VVS1") : "Choose a stone"}</div>
            </div>
          </div>
          <div style={slotStyle(activeStep === 2)}>
            <div>
              <div style={{ fontWeight: 600, color: sTxt }}>{hasS ? "Classic Solitaire" : "2. Select Setting"}</div>
              <div style={{ color: sMuted, fontSize: "10px" }}>{hasS ? (showTotal ? "$1,250" : "18K Gold") : "Select band"}</div>
            </div>
          </div>
          <div style={slotStyle(false)}>
            <div>
              <div style={{ color: sMuted, fontSize: "10px" }}>{activeStep === 3 ? "3. Complete Ring" : "3. Ring Summary"}</div>
              <strong style={{ color: activeStep === 3 ? sTxt : sMuted, fontWeight: activeStep === 3 ? 700 : 500 }}>
                {showTotal ? (activeStep === 3 ? total : `Est. ${total}`) : activeStep === 3 ? "Ready" : "In progress"}
              </strong>
            </div>
            <span style={{ padding: "4px 9px", borderRadius: `${Math.min(r, 8)}px`, fontSize: "10px", fontWeight: 600, background: activeStep === 3 ? p : a, color: activeStep === 3 ? pTxt : aTxt }}>
              {activeStep === 3 ? "Review & Buy" : "Steps 1-2"}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (draft.stripStyle === "4") {
    return (
      <div style={{ ...stickyStyle, background: "#fff", borderBottom: "1px solid #e5e7eb", padding: mobile ? "0 10px" : "0 16px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: mobile ? "8px" : "16px" }}>
          {[
            { num: "01", label: "Diamond", sub: hasD ? "0.52ct Round" : "1,284 stones", active: activeStep === 1, done: hasD },
            { num: "02", label: "Setting", sub: hasS ? "Solitaire" : "Select band", active: activeStep === 2, done: hasS },
            { num: "03", label: "Complete", sub: showTotal ? total : "Summary", active: activeStep === 3, done: false },
          ].map((col) => (
            <div
              key={col.num}
              style={{
                padding: "10px 0",
                borderBottom: `2.5px solid ${col.active ? a : col.done ? p : "transparent"}`,
                fontSize: mobile ? "10px" : "11.5px",
              }}
            >
              <div style={{ fontWeight: col.active || col.done ? 600 : 500, color: col.active || col.done ? "#111827" : "#6b7280" }}>
                {col.num} / {col.label}
              </div>
              <div style={{ fontSize: "10px", color: "#6b7280", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {col.sub}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (draft.stripStyle === "5") {
    const startD = startWith === "diamond";
    return (
      <div style={{ ...stickyStyle, background: "#fff", borderBottom: "1px solid #e5e7eb", padding: "9px 14px" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", flexWrap: "wrap" }}>
            <strong style={{ color: "#111827" }}>1. {startD ? "Diamond" : "Setting"}</strong>
            <span style={{ color: "#9ca3af" }}>›</span>
            <span style={{ color: activeStep >= 2 ? "#111827" : "#6b7280", fontWeight: activeStep >= 2 ? 600 : 400 }}>
              2. {startD ? "Setting" : "Diamond"}
            </span>
            <span style={{ color: "#9ca3af" }}>›</span>
            <span style={{ color: activeStep === 3 ? a : "#6b7280", fontWeight: activeStep === 3 ? 700 : 500 }}>
              3. Complete{showTotal ? ` · ${total}` : ""}
            </span>
          </div>
          <div style={{ display: "inline-flex", background: s, padding: "2px", borderRadius: "999px", border: `1px solid ${sBdr}` }}>
            {[
              { id: "diamond", label: "Start w/ Diamond" },
              { id: "setting", label: "Start w/ Setting" },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => onToggleStart(btn.id)}
                style={{
                  border: "none",
                  cursor: "pointer",
                  padding: "4px 9px",
                  borderRadius: "999px",
                  fontSize: "10px",
                  fontWeight: 600,
                  background: startWith === btn.id ? p : "transparent",
                  color: startWith === btn.id ? pTxt : sTxt,
                }}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...stickyStyle, background: "#fff", borderBottom: "1px solid #e5e7eb" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {[
          { step: 1, num: "01", title: "Choose Diamond", sub: hasD ? `0.52ct${showTotal ? " · $6,850" : ""}` : "Select stone", done: hasD },
          { step: 2, num: "02", title: "Choose Setting", sub: hasS ? `Solitaire${showTotal ? " · $1,250" : ""}` : "Select band", done: hasS },
          { step: 3, num: "03", title: "Complete Ring", sub: showTotal ? `Total ${total}` : "Final review", done: false },
        ].map((cell, idx) => {
          const isActive = activeStep === cell.step;
          return (
            <div
              key={cell.num}
              style={{
                padding: mobile ? "8px 6px" : "10px 12px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                borderRight: idx < 2 ? "1px solid #e5e7eb" : "none",
                background: isActive ? "#fff" : s,
                color: isActive ? "#111827" : sTxt,
                boxShadow: isActive ? `inset 0 -2.5px 0 ${a}` : "none",
                minWidth: 0,
              }}
            >
              <span
                style={{
                  width: "22px",
                  height: "22px",
                  borderRadius: `${Math.min(r, 8)}px`,
                  background: cell.done ? a : isActive ? p : "#ffffff",
                  border: "1px solid #d1d5db",
                  color: cell.done ? aTxt : isActive ? pTxt : "#111827",
                  fontSize: "10px",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {cell.done ? "✓" : cell.num}
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: mobile ? "10px" : "11.5px", fontWeight: 600, color: isActive ? "#111827" : sTxt, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {cell.title}
                </div>
                <div style={{ fontSize: "10px", color: isActive ? "#6b7280" : sMuted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {cell.sub}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DetailReviewPreview({ draft, theme, mobile }) {
  const p = draft.primaryColor;
  const pTxt = theme.primaryTextColor;
  const s = draft.secondaryColor;
  const sTxt = theme.secondaryTextColor;
  const sMuted = theme.secondaryMutedColor;
  const sBdr = theme.secondaryBorderColor;
  const a = draft.accentColor;
  const aTxt = theme.accentTextColor;
  const r = draft.radiusPx;

  return (
    <div style={{ padding: mobile ? "10px" : "14px", background: "#fff", display: "grid", gridTemplateColumns: mobile ? "1fr" : "220px minmax(0, 1fr)", gap: "12px" }}>
      <div style={{ background: s, border: `1px solid ${sBdr}`, borderRadius: `${r}px`, padding: "12px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "170px", position: "relative" }}>
        <span style={{ position: "absolute", top: "8px", right: "8px", fontSize: "9px", fontWeight: 700, padding: "2px 7px", borderRadius: "999px", background: a, color: aTxt }}>
          GIA Certified
        </span>
        <svg width="68" height="68" viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r="38" fill="#fff" stroke={p} strokeWidth="2" />
          <polygon points="50,16 74,34 65,72 35,72 26,34" fill={s} stroke={a} strokeWidth="1.5" />
        </svg>
        <div style={{ marginTop: "8px", padding: "3px 9px", borderRadius: "999px", background: p, color: pTxt, fontSize: "9.5px", fontWeight: 600 }}>
          {draft.enable3DViewer ? "3D Interactive CAD View" : "Standard Photo View"}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <div>
          <div style={{ fontSize: "10px", fontWeight: 600, color: a, textTransform: "uppercase" }}>Natural Diamond · #WSC-8421</div>
          <div style={{ fontSize: "14px", fontWeight: 700, color: "#111827" }}>1.20ct Round Diamond</div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: "#111827", marginTop: "2px" }}>$6,850</div>
        </div>

        {draft.enableEngraving && (
          <div style={{ background: s, border: `1px solid ${sBdr}`, borderRadius: `${Math.min(r, 10)}px`, padding: "8px 10px", color: sTxt }}>
            <div style={{ fontSize: "10px", fontWeight: 600, marginBottom: "4px" }}>Complimentary Ring Engraving</div>
            <div style={{ background: "#fff", border: "1px solid #d1d5db", borderRadius: `${Math.min(r, 6)}px`, padding: "4px 8px", fontSize: "10px", color: "#6b7280" }}>
              Forever Yours ♡
            </div>
          </div>
        )}

        <div style={{ background: p, color: pTxt, borderRadius: `${Math.min(r, 10)}px`, padding: "8px 12px", textAlign: "center", fontSize: "11px", fontWeight: 600 }}>
          Select This Diamond
        </div>

        {draft.showVerifiedReviews && (
          <div style={{ background: s, border: `1px solid ${sBdr}`, borderRadius: `${Math.min(r, 10)}px`, padding: "8px 10px", color: sTxt }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "10px", fontWeight: 600 }}>
              <span>Verified Customer Review</span>
              <span style={{ color: a }}>★★★★★ 4.9/5</span>
            </div>
            <div style={{ fontSize: "9.5px", color: sMuted, marginTop: "3px" }}>
              “Stunning brilliance and effortless ring pairing experience.”
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function CustomizePreviewPane({
  draft,
  storefrontHost,
  previewState,
  onPreviewStateChange,
  previewSurface,
  onPreviewSurfaceChange,
  viewport,
  onViewportChange,
}) {
  const [startWith, setStartWith] = useState("diamond");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [previewCategory, setPreviewCategory] = useState("natural");

  const PREVIEW_CATEGORIES = [
    { id: "natural", label: "Natural Diamonds", title: "1,284 Natural Diamonds", colorLabel: "Color", colorChips: ["D", "E", "F", "G"] },
    { id: "lab", label: "Lab Grown Diamonds", title: "940 Lab Grown Diamonds", colorLabel: "Color", colorChips: ["D", "E", "F", "G"] },
    { id: "gemstones", label: "Gemstones", title: "412 Gemstones", colorLabel: "Color (Gemstone)", colorChips: ["Blue", "Green", "Pink", "Red"] },
    { id: "colored", label: "Colored Diamonds", title: "728 Colored Diamonds", colorLabel: "Color", colorChips: ["Yellow", "Pink", "Blue", "D"] },
    { id: "naturalColored", label: "Natural Colored Diamonds", title: "185 Natural Colored Diamonds", colorLabel: "Color", colorChips: ["Pink", "Yellow", "Blue", "Brown"] },
  ];
  const activeCatMeta = PREVIEW_CATEGORIES.find((c) => c.id === previewCategory) || PREVIEW_CATEGORIES[0];

  const mobile = viewport === "mobile";
  const theme = getThemeContrastColors(draft);
  const p = draft.primaryColor;
  const pTxt = theme.primaryTextColor;
  const s = draft.secondaryColor;
  const sTxt = theme.secondaryTextColor;
  const sMuted = theme.secondaryMutedColor;
  const sBdr = theme.secondaryBorderColor;
  const a = draft.accentColor;
  const aTxt = theme.accentTextColor;
  const r = draft.radiusPx;
  const btnRad = Math.min(r, 10);

  const cards = SAMPLE_STONES.slice(0, mobile ? 4 : 6).map((stone) => (
    <div
      key={stone.title}
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: `${r}px`,
        background: "#fff",
        padding: "9px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          position: "relative",
          height: mobile ? "76px" : "88px",
          background: s,
          borderRadius: `${Math.max(2, r - 4)}px`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: "8px",
        }}
      >
        <span style={{ position: "absolute", top: "5px", left: "5px", fontSize: "8px", fontWeight: 700, padding: "2px 6px", borderRadius: "999px", background: a, color: aTxt }}>
          {stone.cert}
        </span>
        {draft.enable3DViewer && (
          <span style={{ position: "absolute", bottom: "5px", left: "5px", fontSize: "8px", fontWeight: 600, padding: "1px 5px", borderRadius: "999px", background: p, color: pTxt }}>
            3D
          </span>
        )}
        {draft.showCompareOnCards && (
          <span style={{ position: "absolute", top: "5px", right: "5px", fontSize: "8px", fontWeight: 600, padding: "2px 5px", borderRadius: "999px", background: "#fff", border: "1px solid #e5e7eb", color: "#111827" }}>
            ⇄
          </span>
        )}
        <svg width="34" height="34" viewBox="0 0 100 100" fill="none">
          <circle cx="50" cy="50" r="36" fill="#fff" stroke={p} strokeWidth="2" />
          <polygon points="50,18 72,36 64,72 36,72 28,36" fill={s} stroke={a} strokeWidth="1.4" />
        </svg>
      </div>
      <div>
        <div style={{ fontSize: "11px", fontWeight: 600, color: "#111827" }}>{stone.title}</div>
        <div style={{ fontSize: "9.5px", color: "#6b7280", marginTop: "2px" }}>{stone.spec}</div>
        <div style={{ fontSize: "11.5px", fontWeight: 700, color: "#111827", margin: "4px 0 7px" }}>{stone.price}</div>
        <div
          style={{
            background: p,
            color: pTxt,
            border: "1px solid rgba(0,0,0,0.08)",
            borderRadius: `${btnRad}px`,
            textAlign: "center",
            padding: "5px",
            fontSize: "10px",
            fontWeight: 600,
          }}
        >
          Choose Diamond
        </div>
      </div>
    </div>
  ));

  return (
    <div className="wsc-ed-preview-card">
      <div className="wsc-ed-preview-toolbar">
        <div className="wsc-ed-seg">
          {[
            { id: "catalog", label: "Catalog" },
            { id: "detail", label: "Detail & Review" },
          ].map((sf) => (
            <button
              key={sf.id}
              type="button"
              onClick={() => onPreviewSurfaceChange(sf.id)}
              className={`wsc-ed-seg-btn ${previewSurface === sf.id ? "is-active" : ""}`}
            >
              {sf.label}
            </button>
          ))}
        </div>

        <div className="wsc-ed-seg">
          {[
            { id: "empty", label: "Empty" },
            { id: "diamond", label: "Diamond" },
            { id: "complete", label: "Complete" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPreviewStateChange(opt.id)}
              className={`wsc-ed-seg-btn ${previewState === opt.id ? "is-active" : ""}`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="wsc-ed-seg">
          {[
            { id: "desktop", label: "Desktop" },
            { id: "mobile", label: "375px" },
          ].map((vp) => (
            <button
              key={vp.id}
              type="button"
              onClick={() => onViewportChange(vp.id)}
              className={`wsc-ed-seg-btn ${viewport === vp.id ? "is-active" : ""}`}
            >
              {vp.label}
            </button>
          ))}
        </div>
      </div>

      <div className="wsc-ed-preview-mat">
        <div className={`wsc-ed-browser ${mobile ? "is-mobile" : ""}`}>
          <div className="wsc-ed-browser-bar">
            <span className="wsc-ed-dots">
              <i />
              <i />
              <i />
            </span>
            <span className="wsc-ed-url">{storefrontHost}</span>
          </div>

          <div className="wsc-ed-canvas">
            <StripPreview
              draft={draft}
              theme={theme}
              previewState={previewState}
              mobile={mobile}
              startWith={startWith}
              onToggleStart={setStartWith}
            />

            {previewSurface === "detail" ? (
              <DetailReviewPreview draft={draft} theme={theme} mobile={mobile} />
            ) : (
              <div style={{ padding: mobile ? "10px" : "14px", background: "#fff" }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginBottom: "10px" }}>
                  {PREVIEW_CATEGORIES.map((cat) => {
                    const isCatActive = cat.id === previewCategory;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setPreviewCategory(cat.id)}
                        style={{
                          padding: "4px 9px",
                          borderRadius: "999px",
                          fontSize: "9.5px",
                          fontWeight: 600,
                          border: isCatActive ? `1px solid ${p}` : "1px solid #d1d5db",
                          background: isCatActive ? p : "#ffffff",
                          color: isCatActive ? pTxt : "#374151",
                          cursor: "pointer",
                        }}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
                {mobile ? (
                  <div style={{ marginBottom: "10px", border: `1px solid ${sBdr}`, borderRadius: `${r}px`, overflow: "hidden" }}>
                    <button
                      type="button"
                      onClick={() => setMobileFilterOpen((v) => !v)}
                      style={{ width: "100%", border: "none", padding: "7px 10px", background: s, color: sTxt, fontSize: "11px", fontWeight: 600, display: "flex", justifyContent: "space-between", cursor: "pointer" }}
                    >
                      <span>Unified Filter Box</span>
                      <span>{mobileFilterOpen ? "−" : "+"}</span>
                    </button>
                    {mobileFilterOpen && (
                      <div style={{ padding: "8px", background: "#fff", borderTop: "1px solid #e5e7eb", fontSize: "10px", color: "#4b5563" }}>
                        Shape · Carat · Color · Clarity · Price Range
                      </div>
                    )}
                  </div>
                ) : draft.filterLayout === "side" ? (
                  <div style={{ display: "grid", gridTemplateColumns: "155px minmax(0, 1fr)", gap: "12px" }}>
                    <aside style={{ background: s, color: sTxt, borderRadius: `${r}px`, border: `1px solid ${sBdr}`, padding: "10px" }}>
                      <div style={{ fontSize: "10px", fontWeight: 700, textTransform: "uppercase", marginBottom: "8px", color: sTxt }}>
                        Side Filters
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "4px", marginBottom: "10px" }}>
                        {["Rnd", "Ovl", "Emr", "Pr"].map((sh, i) => (
                          <span key={sh} style={{ padding: "4px 2px", textAlign: "center", fontSize: "9px", borderRadius: `${Math.min(r, 6)}px`, background: "#ffffff", border: i === 0 ? `1.5px solid ${p}` : "1px solid #e5e7eb", color: "#111827", fontWeight: 600 }}>
                            {sh}
                          </span>
                        ))}
                      </div>
                      <div style={{ fontSize: "10px", fontWeight: 600, marginBottom: "5px", color: sTxt }}>Price (USD)</div>
                      <div style={{ position: "relative", height: "4px", borderRadius: "999px", background: "rgba(128,128,128,0.28)", marginBottom: "12px" }}>
                        <div style={{ position: "absolute", left: "18%", width: "54%", height: "100%", background: a, borderRadius: "999px" }} />
                        <span style={{ position: "absolute", left: "16%", top: "-3px", width: "9px", height: "9px", borderRadius: "999px", background: "#fff", border: `2px solid ${a}` }} />
                        <span style={{ position: "absolute", left: "69%", top: "-3px", width: "9px", height: "9px", borderRadius: "999px", background: "#fff", border: `2px solid ${a}` }} />
                      </div>
                      <div style={{ fontSize: "10px", fontWeight: 600, marginBottom: "4px", color: sTxt }}>{activeCatMeta.colorLabel}</div>
                      <div style={{ display: "flex", gap: "3px", flexWrap: "wrap" }}>
                        {activeCatMeta.colorChips.map((c, i) => (
                          <span key={c} style={{ padding: "2px 5px", fontSize: "9px", borderRadius: "4px", background: i === 2 ? p : "#ffffff", color: i === 2 ? pTxt : "#111827" }}>
                            {c}
                          </span>
                        ))}
                      </div>
                      <div style={{ marginTop: "8px", fontSize: "9px", color: sMuted }}>More Filters · Apply ›</div>
                    </aside>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <strong style={{ fontSize: "12.5px" }}>{activeCatMeta.title}</strong>
                        {draft.showCompareOnCards && (
                          <span style={{ fontSize: "10px", padding: "3px 8px", borderRadius: `${Math.min(r, 8)}px`, background: s, color: sTxt, border: `1px solid ${sBdr}` }}>
                            Compare (0)
                          </span>
                        )}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px" }}>{cards}</div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ padding: "10px", background: s, color: sTxt, border: `1px solid ${sBdr}`, borderRadius: `${r}px`, marginBottom: "10px", display: "flex", flexDirection: "column", gap: "6px" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "1.6fr 1fr", gap: "6px" }}>
                        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "6px" }}>
                          <div style={{ fontSize: "8.5px", fontWeight: 700, textTransform: "uppercase", color: "#111827", marginBottom: "4px" }}>Shape</div>
                          <div style={{ display: "flex", gap: "3px", flexWrap: "wrap" }}>
                            {["Rnd", "Ovl", "Emr", "Pear", "Prn"].map((sh, idx) => (
                              <span key={sh} style={{ padding: "2px 6px", fontSize: "8.5px", borderRadius: `${Math.min(r, 6)}px`, background: idx === 0 ? s : "#fff", border: `1px solid ${idx === 0 ? a : "#e5e7eb"}`, color: "#111827", fontWeight: idx === 0 ? 700 : 500 }}>
                                {sh}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "6px" }}>
                          <div style={{ fontSize: "8.5px", fontWeight: 700, textTransform: "uppercase", color: "#111827", marginBottom: "5px" }}>Price (USD)</div>
                          <div style={{ position: "relative", height: "4px", borderRadius: "999px", background: "#e5e7eb", marginBottom: "6px" }}>
                            <div style={{ position: "absolute", left: "15%", width: "60%", height: "100%", background: a, borderRadius: "999px" }} />
                          </div>
                          <div style={{ display: "flex", gap: "3px" }}>
                            {["<5K", "5-10K", "10K+"].map((pr) => (
                              <span key={pr} style={{ fontSize: "7.5px", padding: "1px 4px", border: "1px solid #e5e7eb", borderRadius: "4px", color: "#4b5563" }}>{pr}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "6px" }}>
                        {["Carat (ct)", previewCategory === "gemstones" ? "Color · Gemstone" : "Color · DB Driven", "Clarity"].map((lbl) => (
                          <div key={lbl} style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 6)}px`, padding: "4px 6px", fontSize: "8px", fontWeight: 600, color: "#374151" }}>
                            {lbl}
                          </div>
                        ))}
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "8.5px" }}>
                        <span style={{ color: sMuted }}>More Filters · Reset All</span>
                        <span style={{ padding: "3px 8px", borderRadius: `${Math.min(r, 6)}px`, background: p, color: pTxt, fontWeight: 600 }}>View Diamonds →</span>
                      </div>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <strong style={{ fontSize: "12.5px" }}>{activeCatMeta.title}</strong>
                      {draft.showCompareOnCards && (
                        <span style={{ fontSize: "10px", padding: "3px 8px", borderRadius: `${Math.min(r, 8)}px`, background: s, color: sTxt, border: `1px solid ${sBdr}` }}>
                          Compare (0)
                        </span>
                      )}
                    </div>
                  </>
                )}

                {(mobile || draft.filterLayout === "upper") && (
                  <div style={{ display: "grid", gridTemplateColumns: mobile ? "repeat(2, minmax(0, 1fr))" : "repeat(3, minmax(0, 1fr))", gap: "8px" }}>
                    {cards}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
