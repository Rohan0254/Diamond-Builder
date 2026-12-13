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
  if (previewState === "empty" || previewState === "setting") {
    return { hasD: false, hasS: true, activeStep: 1, total: "$1,250" };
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

  const settingFirst = (draft.defaultStartWith || "diamond") === "setting";
  const diamondCell = { step: settingFirst ? 2 : 1, num: settingFirst ? "02" : "01", title: "Choose Diamond", sub: hasD ? `0.52ct${showTotal ? " · $6,850" : ""}` : "Select stone", done: hasD };
  const settingCell = { step: settingFirst ? 1 : 2, num: settingFirst ? "01" : "02", title: "Choose Setting", sub: hasS ? `Solitaire${showTotal ? " · $1,250" : ""}` : "Select band", done: hasS };

  return (
    <div style={{ ...stickyStyle, background: "#fff", borderBottom: "1px solid #e5e7eb" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
        {[
          settingFirst ? settingCell : diamondCell,
          settingFirst ? diamondCell : settingCell,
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

function DetailReviewPreview({ draft, theme, mobile, previewState = "diamond" }) {
  const [hlPart2d, setHlPart2d] = useState(null);
  const p = draft.primaryColor;
  const pTxt = theme.primaryTextColor;
  const s = draft.secondaryColor;
  const sTxt = theme.secondaryTextColor;
  const sMuted = theme.secondaryMutedColor;
  const sBdr = theme.secondaryBorderColor;
  const a = draft.accentColor;
  const aTxt = theme.accentTextColor;
  const r = draft.radiusPx;

  const show3d = Boolean(draft.enable3DViewer);
  const isSideGallery = (draft.detailGalleryLayout || "side") === "side" && !mobile;
  const structMode = (draft.diamondStructureView || "3d") === "2d" ? "2d" : "3d";
  const style3d = draft.diamond3dStyle || "crystal";
  const style2d = draft.diamond2dStyle || "blueprint";
  const styleLabels = {
    crystal: "Luxury Crystal Glass",
    dark_polish: "Dark Obsidian Polish",
    polish: "Brilliant Polish",
    blueprint: "Blueprint Wireframe",
  };
  const style2dMap = {
    blueprint: { label: "GIA Blueprint", isDark: false, bg: "#f8fafc", grid: "rgba(37,99,235,0.06)", stroke: "#0f172a", sub: "#475569", fill: "#e2e8f0", starFill: "#f1f5f9", tableFill: "#ffffff", dim: "#2563eb", dimText: "#0f172a", dimBg: "#ffffff", titleColor: "#334155", hlFill: "rgba(37,99,235,0.28)", hlStroke: "#2563eb", shaded: false },
    minimal: { label: "Luxury Minimalist", isDark: false, bg: "#faf8f5", grid: null, stroke: "#292524", sub: "#78716c", fill: "#efe8dc", starFill: "#f7f3ec", tableFill: "#fffdf9", dim: "#b08d57", dimText: "#292524", dimBg: "#faf8f5", titleColor: "#57534e", hlFill: "rgba(176,141,87,0.28)", hlStroke: "#9a743b", shaded: false },
    crystal: { label: "Crystal Shaded 2D", isDark: false, bg: "#f8fbff", grid: null, stroke: "#334155", sub: "#64748b", fill: "#cbd5e1", starFill: "#e0f2fe", tableFill: "#ffffff", dim: "#0284c7", dimText: "#0f172a", dimBg: "#ffffff", titleColor: "#334155", hlFill: "rgba(14,165,233,0.35)", hlStroke: "#0284c7", shaded: true },
    obsidian: { label: "Dark Obsidian", isDark: true, bg: "#0b0e14", grid: "rgba(255,255,255,0.035)", stroke: "#e2e8f0", sub: "#94a3b8", fill: "rgba(56,189,248,0.08)", starFill: "rgba(148,163,184,0.07)", tableFill: "rgba(226,232,240,0.12)", dim: "#38bdf8", dimText: "#f1f5f9", dimBg: "#111827", titleColor: "#cbd5e1", hlFill: "rgba(56,189,248,0.34)", hlStroke: "#38bdf8", shaded: false },
  };
  const active2d = style2dMap[style2d] || style2dMap.blueprint;
  const stylePalette = {
    crystal: { bg: "#ffffff", grid: "rgba(15,23,42,0.04)", fillA: "#ffffff", fillB: "#e0f2fe", stroke: "#64748b", opacity: 0.55, text: "#0f172a", chipBg: "#f8fafc", chipBorder: "#e2e8f0" },
    dark_polish: { bg: "#0e1117", grid: "rgba(255,255,255,0.035)", fillA: "#334155", fillB: "#0f172a", stroke: "#e2c799", opacity: 0.92, text: "#f8fafc", chipBg: "#151922", chipBorder: "#252b3b" },
    polish: { bg: "#ffffff", grid: "rgba(15,23,42,0.04)", fillA: "#ffffff", fillB: "#d4d4d8", stroke: "#94a3b8", opacity: 0.95, text: "#0f172a", chipBg: "#f8fafc", chipBorder: "#e2e8f0" },
    blueprint: { bg: "#ffffff", grid: "rgba(15,23,42,0.04)", fillA: "#ffffff", fillB: "#ffffff", stroke: "#1e293b", opacity: 1, text: "#0f172a", chipBg: "#f8fafc", chipBorder: "#e2e8f0" },
  }[style3d] || { bg: "#ffffff", grid: "rgba(15,23,42,0.04)", fillA: "#ffffff", fillB: "#e0f2fe", stroke: "#64748b", opacity: 0.55, text: "#0f172a", chipBg: "#f8fafc", chipBorder: "#e2e8f0" };

  const showSimilar = draft.showSimilarDiamonds !== false;
  const showRecent = draft.showRecentlyViewed !== false;
  const showRecentAct = draft.showRecentActivity !== false;
  const showExtras = draft.showDetailExtras !== false;
  const showRevSpecs = draft.showReviewSpecsAndPrice !== false;
  const showRevTime = draft.showReviewTimeline !== false;
  const showRevCombos = draft.showReviewCombos !== false;
  const showRevFaq = draft.showReviewFaq !== false;
  const startWithSetting = (draft.defaultStartWith || "diamond") === "setting";

  if (previewState === "setting" || previewState === "empty") {
    return (
      <div style={{ padding: mobile ? "10px" : "16px", background: "#fff", display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "1.15fr 1fr", gap: "14px", alignItems: "start" }}>
          <div style={{ border: "1px solid #e5e7eb", borderRadius: `${r}px`, background: "#f8fafc", padding: "14px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "190px", position: "relative" }}>
            {!startWithSetting ? (
              <span title="Paired Diamond" style={{ position: "absolute", top: "10px", left: "10px", width: "32px", height: "32px", borderRadius: "8px", background: "#fff", border: "1px solid #cbd5e1", boxShadow: "0 2px 6px rgba(15,23,42,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                  <polygon points="12,3 20,10 12,21 4,10" fill="#dbeafe" stroke="#0f172a" strokeWidth="1.5" />
                </svg>
              </span>
            ) : (
              <span style={{ position: "absolute", top: "10px", left: "10px", fontSize: "9px", fontWeight: 700, padding: "2px 7px", borderRadius: "999px", background: "#111827", color: "#fff" }}>
                Setting Preview
              </span>
            )}
            <svg viewBox="0 0 120 120" width="110" height="110" aria-hidden="true">
              <circle cx="60" cy="68" r="34" fill="none" stroke="#94a3b8" strokeWidth="8" />
              <circle cx="60" cy="68" r="34" fill="none" stroke="#e2e8f0" strokeWidth="3" />
              <polygon points="60,18 72,32 60,44 48,32" fill="#e0f2fe" stroke="#0f172a" strokeWidth="1.5" />
            </svg>
            <div style={{ fontSize: "9.5px", color: "#64748b", marginTop: "6px" }}>14K White Gold · 4-Prong Solitaire</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ fontSize: "9px", fontWeight: 700, letterSpacing: "0.06em", color: p, textTransform: "uppercase" }}>
              RING SETTING · #WSC-SET-101
            </div>
            <div style={{ fontSize: "16px", fontWeight: 700, color: "#111827", lineHeight: 1.2 }}>
              Classic 4-Prong Solitaire
            </div>
            <div style={{ fontSize: "14px", fontWeight: 700, color: "#111827" }}>$1,250</div>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginTop: "2px" }}>
              {["14K White", "14K Yellow", "18K Rose", "Platinum"].map((m, idx) => (
                <span key={m} style={{ fontSize: "9.5px", padding: "4px 8px", borderRadius: `${Math.min(r, 6)}px`, border: idx === 0 ? `1.5px solid ${p}` : "1px solid #e5e7eb", background: idx === 0 ? "#111827" : "#fff", color: idx === 0 ? "#fff" : "#374151", fontWeight: 600 }}>
                  {m}
                </span>
              ))}
            </div>
            <button type="button" style={{ marginTop: "6px", width: "100%", border: "none", borderRadius: `${Math.min(r, 10)}px`, padding: "10px 14px", background: p, color: pTxt, fontSize: "12px", fontWeight: 700, cursor: "pointer" }}>
              Select This Setting
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (previewState === "complete") {
    return (
      <div style={{ padding: mobile ? "10px" : "16px", background: "#fff", display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "1.15fr 1fr", gap: "14px", alignItems: "start" }}>
          <div style={{ border: "1px solid #e5e7eb", borderRadius: `${r}px`, background: "#f8fafc", padding: "14px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "190px", position: "relative" }}>
            <span style={{ position: "absolute", top: "10px", left: "10px", fontSize: "9px", fontWeight: 700, padding: "2px 7px", borderRadius: "999px", background: p, color: pTxt }}>
              Complete Ring
            </span>
            <svg viewBox="0 0 120 120" width="110" height="110" aria-hidden="true">
              <circle cx="60" cy="68" r="34" fill="none" stroke="#94a3b8" strokeWidth="8" />
              <polygon points="60,16 74,31 60,46 46,31" fill="#dbeafe" stroke="#0f172a" strokeWidth="1.6" />
            </svg>
            <div style={{ fontSize: "9.5px", color: "#64748b", marginTop: "6px" }}>0.52ct Round + Classic Solitaire</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ fontSize: "9px", fontWeight: 700, letterSpacing: "0.06em", color: p, textTransform: "uppercase" }}>
              COMPLETE RING REVIEW
            </div>
            <div style={{ fontSize: "15px", fontWeight: 700, color: "#111827", lineHeight: 1.25 }}>
              0.52ct Round Diamond + Classic Solitaire
            </div>
            <div style={{ fontSize: "15px", fontWeight: 700, color: "#111827" }}>$8,100</div>
            <div style={{ fontSize: "10px", color: "#475569" }}>
              Ring Size: <strong>6.0</strong> · Engraving: <strong>Free</strong>
            </div>
            <button type="button" style={{ marginTop: "4px", width: "100%", border: "none", borderRadius: `${Math.min(r, 10)}px`, padding: "10px 14px", background: p, color: pTxt, fontSize: "12px", fontWeight: 700, cursor: "pointer" }}>
              Add Complete Ring to Cart
            </button>
          </div>
        </div>

        {(showRevSpecs || showRevTime || showRevCombos || showRevFaq) && (
          <div style={{ borderTop: "1px solid #e5e7eb", paddingTop: "10px", display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: "8px" }}>
            {showRevSpecs && (
              <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
                <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Specifications &amp; Breakdown</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Ring Specs &amp; Price Breakdown</div>
              </div>
            )}
            {showRevTime && (
              <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
                <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Delivery &amp; Care</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Your Ring Timeline (4 Steps)</div>
              </div>
            )}
            {showRevCombos && (
              <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
                <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Curated Pairings</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Recent, Most Selected &amp; Similar Combos</div>
              </div>
            )}
            {showRevFaq && (
              <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
                <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Buyer Confidence</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Complete Ring FAQ</div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ padding: mobile ? "10px" : "16px", background: "#fff", display: "flex", flexDirection: "column", gap: "14px" }}>
    <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "minmax(320px, 1.45fr) minmax(210px, 0.95fr)", gap: "16px", alignItems: "start" }}>
      <style>{`
        @keyframes wscStructFade {
          0% { opacity: 0; transform: scale(0.96) translateY(4px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes wsc3dOrbitBob {
          0%, 100% { transform: translateY(0px) rotate(-1.5deg); }
          50% { transform: translateY(-4px) rotate(1.5deg); }
        }
      `}</style>
      <div
        style={
          isSideGallery
            ? { display: "grid", gridTemplateColumns: "58px minmax(0, 1fr)", gap: "8px", alignItems: "start" }
            : { display: "flex", flexDirection: "column", gap: "8px" }
        }
      >
        {isSideGallery && (
          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            {(show3d
              ? structMode === "2d"
                ? ["360°", "HD", "Size", "GIA", "Top", "Side"]
                : ["360°", "HD", "Size", "GIA", "3D"]
              : ["HD", "Size", "GIA"]
            ).map((item, idx) => (
              <div
                key={item}
                style={{
                  height: "42px",
                  borderRadius: "6px",
                  border: idx === 0 ? `2px solid ${p}` : "1px solid #e5e7eb",
                  background: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "8.5px",
                  fontWeight: 700,
                  color: "#1e293b",
                }}
              >
                {item}
              </div>
            ))}
          </div>
        )}
        <div
          key={`${show3d}-${structMode}-${style3d}-${style2d}`}
          style={{
            background: !show3d ? s : structMode === "2d" ? active2d.bg : stylePalette.bg,
            backgroundImage:
              show3d && structMode === "3d"
                ? `linear-gradient(to right, ${stylePalette.grid} 1px, transparent 1px), linear-gradient(to bottom, ${stylePalette.grid} 1px, transparent 1px)`
                : show3d && structMode === "2d" && active2d.grid
                  ? `linear-gradient(to right, ${active2d.grid} 1px, transparent 1px), linear-gradient(to bottom, ${active2d.grid} 1px, transparent 1px)`
                  : "none",
            backgroundSize: "20px 20px",
            border: `1px solid ${sBdr}`,
            borderRadius: `${r}px`,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            minHeight: mobile ? "250px" : "300px",
            position: "relative",
            animation: "wscStructFade 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {show3d && structMode === "3d" && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px", background: s, borderBottom: `1px solid ${sBdr}` }}>
              <div style={{ display: "inline-flex", gap: "3px", background: "#fff", padding: "2px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                {["3D Isometric", "Top", "Side", "Bottom"].map((cam, idx) => (
                  <span key={cam} style={{ fontSize: "8.5px", fontWeight: 600, padding: "3px 6px", borderRadius: "4px", background: idx === 0 ? p : "transparent", color: idx === 0 ? pTxt : "#475569" }}>
                    {cam}
                  </span>
                ))}
              </div>
              <span style={{ fontSize: "8.5px", fontWeight: 600, padding: "2px 7px", borderRadius: "999px", background: a, color: aTxt }}>
                {styleLabels[style3d] || "Crystal"}
              </span>
            </div>
          )}

          {show3d && structMode === "2d" && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "7px 10px", background: active2d.isDark ? "#101520" : s, borderBottom: `1px solid ${active2d.isDark ? "#1e293b" : sBdr}` }}>
              <span style={{ fontSize: "9px", fontWeight: 700, padding: "2px 7px", borderRadius: "999px", background: p, color: pTxt }}>
                2D · {active2d.label}
              </span>
              <span style={{ fontSize: "8.5px", fontWeight: 600, padding: "2px 7px", borderRadius: "999px", background: a, color: aTxt }}>
                Top &amp; Side Studio
              </span>
            </div>
          )}

          {!show3d ? (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "16px" }}>
              <svg width="88" height="88" viewBox="0 0 100 100" fill="none">
                <circle cx="50" cy="50" r="38" fill="#fff" stroke={p} strokeWidth="2" />
                <polygon points="50,16 74,34 65,72 35,72 26,34" fill={s} stroke={a} strokeWidth="1.5" />
              </svg>
              <span style={{ marginTop: "8px", fontSize: "10px", fontWeight: 600, color: sTxt }}>Standard 10× Photo View</span>
            </div>
          ) : structMode === "2d" ? (
            <>
              <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "4px 6px" }}>
                <svg viewBox="0 0 320 154" width="100%" height="196" style={{ userSelect: "none" }}>
                  <defs>
                    <radialGradient id="wscPrev2dGlow" cx="50%" cy="50%" r="55%">
                      <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.14" />
                      <stop offset="100%" stopColor={active2d.bg} stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="wscPrev2dTbl" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="55%" stopColor="#f0f9ff" />
                      <stop offset="100%" stopColor="#e2e8f0" />
                    </linearGradient>
                  </defs>
                  {active2d.isDark && <rect width="320" height="148" fill="url(#wscPrev2dGlow)" />}
                  <line x1="158" y1="16" x2="158" y2="136" stroke={active2d.sub} strokeWidth="0.7" strokeDasharray="3 3" opacity="0.45" />
                  {/* TOP VIEW */}
                  <text x="78" y="14" textAnchor="middle" fontSize="8" fontWeight="700" letterSpacing="0.08em" fill={active2d.titleColor}>TOP VIEW — CROWN MAP</text>
                  {(() => {
                    const cx = 78, cy = 74, R = 44, rT = R * 0.57, rS = rT + (R - rT) * 0.49;
                    const pt = (rad, deg) => {
                      const rads = (deg * Math.PI) / 180;
                      return [+(cx + rad * Math.cos(rads)).toFixed(1), +(cy + rad * Math.sin(rads)).toFixed(1)];
                    };
                    const pStr = (arr) => arr.map((q) => `${q[0]},${q[1]}`).join(" ");
                    const tPts = [], bPts = [], sPts = [], gPts = [];
                    for (let i = 0; i < 8; i += 1) {
                      const aB = i * 45 - 90, aT = aB + 22.5;
                      bPts.push(pt(R, aB));
                      tPts.push(pt(rT, aT));
                      sPts.push(pt(rS, aT));
                      gPts.push(pt(R, aT));
                    }
                    const isC = hlPart2d === "crown";
                    const isB = hlPart2d === "bezel" || isC;
                    const isS = hlPart2d === "star" || isC;
                    const isT = hlPart2d === "table";
                    const isG = hlPart2d === "girdle";
                    const isCu = hlPart2d === "culet";
                    return (
                      <g>
                        {Array.from({ length: 8 }).map((_, i) => {
                          const nxt = (i + 1) % 8;
                          const prv = (i + 7) % 8;
                          return (
                            <g key={i}>
                              <polygon
                                points={pStr([bPts[i], sPts[i], gPts[i]])}
                                fill={isC ? active2d.hlFill : active2d.shaded ? (i % 2 === 0 ? "#e2e8f0" : "#f1f5f9") : active2d.fill}
                                stroke={isC ? active2d.hlStroke : active2d.sub}
                                strokeWidth="0.65"
                                style={{ cursor: "pointer" }}
                                onMouseEnter={() => setHlPart2d("crown")}
                                onMouseLeave={() => setHlPart2d(null)}
                              />
                              <polygon
                                points={pStr([gPts[i], sPts[i], bPts[nxt]])}
                                fill={isC ? active2d.hlFill : active2d.shaded ? (i % 2 === 0 ? "#cbd5e1" : "#e2e8f0") : active2d.fill}
                                stroke={isC ? active2d.hlStroke : active2d.sub}
                                strokeWidth="0.65"
                                style={{ cursor: "pointer" }}
                                onMouseEnter={() => setHlPart2d("crown")}
                                onMouseLeave={() => setHlPart2d(null)}
                              />
                              <polygon
                                points={pStr([tPts[prv], sPts[prv], bPts[i], sPts[i]])}
                                fill={isB ? active2d.hlFill : active2d.shaded ? (i % 2 === 0 ? "#cbd5e1" : "#e0f2fe") : active2d.fill}
                                stroke={isB ? active2d.hlStroke : active2d.stroke}
                                strokeWidth="0.75"
                                style={{ cursor: "pointer" }}
                                onMouseEnter={() => setHlPart2d("bezel")}
                                onMouseLeave={() => setHlPart2d(null)}
                              />
                              <polygon
                                points={pStr([tPts[i], tPts[prv], sPts[prv]])}
                                fill={isS ? active2d.hlFill : active2d.starFill}
                                stroke={isS ? active2d.hlStroke : active2d.stroke}
                                strokeWidth="0.7"
                                style={{ cursor: "pointer" }}
                                onMouseEnter={() => setHlPart2d("star")}
                                onMouseLeave={() => setHlPart2d(null)}
                              />
                            </g>
                          );
                        })}
                        <polygon
                          points={pStr(tPts)}
                          fill={isT ? active2d.hlFill : active2d.shaded ? "url(#wscPrev2dTbl)" : active2d.tableFill}
                          stroke={isT ? active2d.hlStroke : active2d.stroke}
                          strokeWidth="1.2"
                          style={{ cursor: "pointer" }}
                          onMouseEnter={() => setHlPart2d("table")}
                          onMouseLeave={() => setHlPart2d(null)}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={R}
                          fill="none"
                          stroke={isG ? active2d.hlStroke : active2d.stroke}
                          strokeWidth={isG ? "2.4" : "1.3"}
                          style={{ cursor: "pointer" }}
                          onMouseEnter={() => setHlPart2d("girdle")}
                          onMouseLeave={() => setHlPart2d(null)}
                        />
                        <circle
                          cx={cx}
                          cy={cy}
                          r={isCu ? 3.5 : 1.8}
                          fill={isCu ? active2d.hlStroke : active2d.dim}
                          style={{ cursor: "pointer" }}
                          onMouseEnter={() => setHlPart2d("culet")}
                          onMouseLeave={() => setHlPart2d(null)}
                        />
                      </g>
                    );
                  })()}
                  <rect x="44" y="124" width="68" height="14" rx="3" fill={active2d.dimBg} stroke={active2d.dim} strokeWidth="0.6" />
                  <text x="78" y="133.5" textAnchor="middle" fontSize="8" fontWeight="600" fill={active2d.dimText}>Ø 6.50 mm</text>

                  {/* SIDE PROFILE */}
                  <text x="238" y="14" textAnchor="middle" fontSize="8" fontWeight="700" letterSpacing="0.08em" fill={active2d.titleColor}>SIDE PROFILE</text>
                  <rect x="208" y="22" width="60" height="13" rx="3" fill={active2d.dimBg} stroke={active2d.dim} strokeWidth="0.6" />
                  <text x="238" y="31" textAnchor="middle" fontSize="7.5" fontWeight="600" fill={active2d.dimText}>Table 57.0%</text>
                  <polygon
                    points="206,42 270,42 292,59 184,59"
                    fill={hlPart2d === "crown" || hlPart2d === "bezel" || hlPart2d === "star" ? active2d.hlFill : active2d.fill}
                    stroke={hlPart2d === "crown" ? active2d.hlStroke : active2d.stroke}
                    strokeWidth="1.2"
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setHlPart2d("crown")}
                    onMouseLeave={() => setHlPart2d(null)}
                  />
                  <polyline points="206,42 218,51 184,59" fill="none" stroke={active2d.sub} strokeWidth="0.7" pointerEvents="none" />
                  <polyline points="270,42 258,51 292,59" fill="none" stroke={active2d.sub} strokeWidth="0.7" pointerEvents="none" />
                  <polyline points="224,42 238,51 252,42" fill="none" stroke={active2d.sub} strokeWidth="0.7" pointerEvents="none" />
                  <line
                    x1="206"
                    y1="42"
                    x2="270"
                    y2="42"
                    stroke={hlPart2d === "table" ? active2d.hlStroke : active2d.stroke}
                    strokeWidth={hlPart2d === "table" ? "3" : "1.8"}
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setHlPart2d("table")}
                    onMouseLeave={() => setHlPart2d(null)}
                  />
                  <rect
                    x="184"
                    y="59"
                    width="108"
                    height="5"
                    fill={hlPart2d === "girdle" ? active2d.hlFill : active2d.sub}
                    stroke={hlPart2d === "girdle" ? active2d.hlStroke : active2d.stroke}
                    strokeWidth="1"
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setHlPart2d("girdle")}
                    onMouseLeave={() => setHlPart2d(null)}
                  />
                  <polygon
                    points="184,64 292,64 238,118"
                    fill={hlPart2d === "pavilion" ? active2d.hlFill : active2d.fill}
                    stroke={hlPart2d === "pavilion" ? active2d.hlStroke : active2d.stroke}
                    strokeWidth="1.2"
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setHlPart2d("pavilion")}
                    onMouseLeave={() => setHlPart2d(null)}
                  />
                  <line x1="238" y1="64" x2="238" y2="118" stroke={active2d.sub} strokeWidth="0.75" pointerEvents="none" />
                  <line x1="210" y1="64" x2="238" y2="118" stroke={active2d.sub} strokeWidth="0.75" pointerEvents="none" />
                  <line x1="266" y1="64" x2="238" y2="118" stroke={active2d.sub} strokeWidth="0.75" pointerEvents="none" />
                  <circle
                    cx="238"
                    cy="118"
                    r={hlPart2d === "culet" ? 3.8 : 2}
                    fill={hlPart2d === "culet" ? active2d.hlStroke : active2d.dim}
                    style={{ cursor: "pointer" }}
                    onMouseEnter={() => setHlPart2d("culet")}
                    onMouseLeave={() => setHlPart2d(null)}
                  />
                  <rect x="206" y="124" width="64" height="14" rx="3" fill={active2d.dimBg} stroke={active2d.dim} strokeWidth="0.6" />
                  <text x="238" y="133.5" textAnchor="middle" fontSize="8" fontWeight="600" fill={active2d.dimText}>Depth 61.8%</text>
                </svg>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap", padding: "6px 10px", background: active2d.isDark ? "#101520" : "#f8fafc", borderTop: `1px solid ${active2d.isDark ? "#1e293b" : "#e2e8f0"}` }}>
                {[
                  { id: "table", label: "Table" },
                  { id: "crown", label: "Crown" },
                  { id: "star", label: "Star" },
                  { id: "bezel", label: "Bezel" },
                  { id: "girdle", label: "Girdle" },
                  { id: "pavilion", label: "Pavilion" },
                  { id: "culet", label: "Culet" },
                ].map((chip) => {
                  const isAct = hlPart2d === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onMouseEnter={() => setHlPart2d(chip.id)}
                      onMouseLeave={() => setHlPart2d(null)}
                      onClick={() => setHlPart2d(isAct ? null : chip.id)}
                      style={{
                        appearance: "none",
                        fontSize: "8.5px",
                        fontWeight: 600,
                        padding: "2px 6px",
                        borderRadius: "4px",
                        cursor: "pointer",
                        border: `1px solid ${isAct ? active2d.hlStroke : active2d.isDark ? "rgba(255,255,255,0.14)" : "#e2e8f0"}`,
                        background: isAct ? (active2d.isDark ? "rgba(56,189,248,0.22)" : "#0f172a") : active2d.isDark ? "rgba(255,255,255,0.05)" : "#ffffff",
                        color: isAct ? "#ffffff" : active2d.titleColor,
                      }}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "8px 12px" }}>
                <svg viewBox="0 0 240 165" width="100%" height="165" style={{ animation: "wsc3dOrbitBob 3.6s ease-in-out infinite" }}>
                  <defs>
                    <linearGradient id="wscPrevFacet" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor={stylePalette.fillA} />
                      <stop offset="100%" stopColor={stylePalette.fillB} />
                    </linearGradient>
                  </defs>
                  <line x1="56" y1="18" x2="184" y2="18" stroke={stylePalette.stroke} strokeWidth="0.9" strokeDasharray="2 2" />
                  <text x="120" y="13" textAnchor="middle" fontSize="9" fontWeight="600" fill={stylePalette.text}>Width: 6.55 mm</text>
                  <g opacity={stylePalette.opacity}>
                    <polygon points="74,36 166,36 190,62 120,138 50,62" fill="url(#wscPrevFacet)" stroke={stylePalette.stroke} strokeWidth="1.5" />
                    <polygon points="74,36 166,36 144,62 96,62" fill={stylePalette.fillA} stroke={stylePalette.stroke} strokeWidth="1.1" />
                    <polygon points="96,62 144,62 120,138" fill={stylePalette.fillB} stroke={stylePalette.stroke} strokeWidth="1.1" />
                    <line x1="50" y1="62" x2="190" y2="62" stroke={stylePalette.stroke} strokeWidth="1.1" />
                    <line x1="50" y1="66" x2="190" y2="66" stroke={stylePalette.stroke} strokeWidth="0.9" />
                    <line x1="74" y1="36" x2="96" y2="62" stroke={stylePalette.stroke} strokeWidth="1" />
                    <line x1="166" y1="36" x2="144" y2="62" stroke={stylePalette.stroke} strokeWidth="1" />
                    <line x1="120" y1="36" x2="96" y2="62" stroke={stylePalette.stroke} strokeWidth="0.8" />
                    <line x1="120" y1="36" x2="144" y2="62" stroke={stylePalette.stroke} strokeWidth="0.8" />
                    <line x1="74" y1="66" x2="120" y2="138" stroke={stylePalette.stroke} strokeWidth="0.85" />
                    <line x1="166" y1="66" x2="120" y2="138" stroke={stylePalette.stroke} strokeWidth="0.85" />
                  </g>
                  <text x="200" y="88" fontSize="9" fontWeight="600" fill={stylePalette.text}>61.8%</text>
                  <text x="16" y="156" fontSize="8.5" fontWeight="600" fill={stylePalette.text}>L/W: 1.01</text>
                </svg>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap", padding: "7px 10px", background: stylePalette.chipBg, borderTop: `1px solid ${stylePalette.chipBorder}` }}>
                <span style={{ fontSize: "8.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Anatomy:</span>
                {["Table", "Crown", "Girdle", "Pavilion", "Culet"].map((chip) => (
                  <span key={chip} style={{ fontSize: "8.5px", fontWeight: 600, padding: "2px 6px", borderRadius: "4px", border: `1px solid ${stylePalette.chipBorder}`, background: stylePalette.bg, color: stylePalette.text }}>
                    {chip}
                  </span>
                ))}
              </div>
            </>
          )}
        </div>

        {!isSideGallery && (
          <div style={{ display: "grid", gridTemplateColumns: `repeat(${show3d ? (structMode === "2d" ? 5 : 4) : 3}, minmax(0, 1fr))`, gap: "4px" }}>
            {(show3d
              ? structMode === "2d"
                ? ["HD Photo", "Top View", "Side View", "On-Hand", "GIA Report"]
                : ["HD Photo", "3D Structure", "On-Hand", "GIA Report"]
              : ["HD Photo", "On-Hand", "GIA Report"]
            ).map((tab, i) => (
              <span
                key={tab}
                style={{
                  textAlign: "center",
                  fontSize: "9px",
                  fontWeight: 600,
                  padding: "6px 4px",
                  borderRadius: `${Math.min(r, 8)}px`,
                  background: i === 1 && show3d ? p : "#fff",
                  color: i === 1 && show3d ? pTxt : "#334155",
                  border: "1px solid #e2e8f0",
                  whiteSpace: "nowrap",
                }}
              >
                {tab}
              </span>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        <div>
          <div style={{ fontSize: "10px", fontWeight: 600, color: a, textTransform: "uppercase" }}>Natural Diamond · #WSC-8421</div>
          <div style={{ fontSize: "14px", fontWeight: 700, color: "#111827" }}>1.20ct Round Diamond</div>
          <div style={{ fontSize: "13px", fontWeight: 700, color: "#111827", marginTop: "2px" }}>$6,850</div>
        </div>

        {/* Unified 4Cs Card Preview */}
        <div style={{ border: `1px solid ${sBdr}`, borderRadius: `${Math.min(r, 10)}px`, overflow: "hidden", background: "#fff" }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", borderBottom: `1px solid ${sBdr}`, background: s }}>
            {[
              { k: "Carat", v: "1.20 ct" },
              { k: "Color", v: "F", active: true },
              { k: "Clarity", v: "VS1" },
              { k: "Cut", v: "Ideal" },
            ].map((c, idx) => (
              <div
                key={c.k}
                style={{
                  padding: "6px 4px",
                  textAlign: "center",
                  borderLeft: idx > 0 ? `1px solid ${sBdr}` : "none",
                  background: c.active ? "#fff" : "transparent",
                  boxShadow: c.active ? `inset 0 -2px 0 ${p}` : "none",
                }}
              >
                <div style={{ fontSize: "7.5px", fontWeight: 700, textTransform: "uppercase", color: c.active ? "#0f172a" : sMuted }}>{c.k}</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#0f172a", marginTop: "1px" }}>{c.v}</div>
              </div>
            ))}
          </div>
          <div style={{ padding: "8px 10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "8.5px", color: "#475569", marginBottom: "4px" }}>
              <span>Color Grade (J → D)</span>
              <strong style={{ color: "#0f172a" }}>F</strong>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", border: "1px solid #e2e8f0", borderRadius: "5px", overflow: "hidden" }}>
              {["J", "I", "H", "G", "F", "E", "D"].map((g, gi) => (
                <div
                  key={g}
                  style={{
                    padding: "3px 0",
                    textAlign: "center",
                    fontSize: "8px",
                    fontWeight: 700,
                    borderLeft: gi > 0 ? "1px solid #e2e8f0" : "none",
                    background: g === "F" ? p : "#f8fafc",
                    color: g === "F" ? pTxt : "#64748b",
                  }}
                >
                  {g}
                </div>
              ))}
            </div>
          </div>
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

        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: "4px", paddingTop: "6px", borderTop: "1px solid #e5e7eb" }}>
          {["Insured", "30-Day", "Warranty", "GIA"].map((lbl) => (
            <div key={lbl} style={{ fontSize: "8px", color: "#4b5563", textAlign: "center", fontWeight: 600 }}>
              {lbl}
            </div>
          ))}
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

    {/* Below-hero Detail Sections Preview (live-synced with Customize toggles) */}
    <div style={{ borderTop: "1px solid #e5e7eb", paddingTop: "10px", display: "flex", flexDirection: "column", gap: "8px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "9.5px", color: "#475569", background: "#f8fafc", border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "6px 10px" }}>
        <strong style={{ color: "#111827" }}>Technical Specifications &amp; Quality Highlights</strong>
        <span>Table 57% · Depth 61.8% · EX/EX</span>
      </div>

      {(showSimilar || showRecent || showRecentAct) && (
        <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(3, minmax(0, 1fr))", gap: "8px" }}>
          {showSimilar && (
            <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
              <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Curated Matches</div>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Similar Diamonds (4)</div>
            </div>
          )}
          {showRecent && (
            <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
              <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Session History</div>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Recently Viewed</div>
            </div>
          )}
          {showRecentAct && (
            <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
              <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Community Activity</div>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Recently Paired &amp; Added</div>
            </div>
          )}
        </div>
      )}

      {showExtras && (
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: "8px", border: "1px solid #e2e8f0", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 10px", background: "#f8fafc", fontSize: "9.5px", color: "#334155" }}>
          <span><strong>Included:</strong> Lab Dossier · Ring Box · Insured Express · Buyer FAQ</span>
          <span style={{ color: p, fontWeight: 700 }}>Pair With Setting &rarr;</span>
        </div>
      )}

      {(showRevSpecs || showRevTime || showRevCombos || showRevFaq) && (
        <div style={{ borderTop: "1px dashed #cbd5e1", paddingTop: "8px", display: "flex", flexDirection: "column", gap: "6px" }}>
          <div style={{ fontSize: "8.5px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em", color: "#64748b" }}>
            Complete Ring Review Page Sections
          </div>
          <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: "8px" }}>
            {showRevSpecs && (
              <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
                <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Specifications &amp; Breakdown</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Ring Specs &amp; Price Breakdown</div>
              </div>
            )}
            {showRevTime && (
              <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
                <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Delivery &amp; Care</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Your Ring Timeline (4 Steps)</div>
              </div>
            )}
            {showRevCombos && (
              <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
                <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Curated Pairings</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Recent, Most Selected &amp; Similar Combos</div>
              </div>
            )}
            {showRevFaq && (
              <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
                <div style={{ fontSize: "8px", fontWeight: 700, textTransform: "uppercase", color: "#64748b" }}>Buyer Confidence</div>
                <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827", marginTop: "1px" }}>Complete Ring FAQ</div>
              </div>
            )}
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
        {(draft.defaultStartWith || "diamond") === "setting" && (
          <span title="Paired Band" style={{ position: "absolute", bottom: "5px", right: "5px", width: "20px", height: "20px", borderRadius: "5px", background: "#fff", border: "1px solid #cbd5e1", boxShadow: "0 1px 4px rgba(15,23,42,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
              <circle cx="12" cy="14" r="6" fill="none" stroke="#64748b" strokeWidth="2.2" />
              <polygon points="12,3 15,7 12,10 9,7" fill="#dbeafe" stroke="#0f172a" strokeWidth="1.2" />
            </svg>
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
            { id: "setting", label: "Setting" },
            { id: "diamond", label: "Diamond" },
            { id: "complete", label: "Complete" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPreviewStateChange(opt.id)}
              className={`wsc-ed-seg-btn ${previewState === opt.id || (opt.id === "setting" && previewState === "empty") ? "is-active" : ""}`}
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
              <DetailReviewPreview draft={draft} theme={theme} mobile={mobile} previewState={previewState} />
            ) : previewState === "setting" || previewState === "empty" ? (
              <div style={{ padding: mobile ? "10px" : "14px", background: "#fff" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <strong style={{ fontSize: "12.5px", color: "#111827" }}>24 Ring Settings</strong>
                  <span style={{ fontSize: "9.5px", color: "#64748b" }}>Solitaire · Halo · Pavé · Three-Stone</span>
                </div>
                <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", marginBottom: "10px" }}>
                  {["All Styles", "Solitaire", "Halo", "Pavé", "14K White", "14K Yellow", "Platinum"].map((chip, idx) => (
                    <span
                      key={chip}
                      style={{
                        padding: "3px 8px",
                        fontSize: "9.5px",
                        borderRadius: `${Math.min(r, 999)}px`,
                        background: idx === 0 ? p : "#f8fafc",
                        color: idx === 0 ? pTxt : "#334155",
                        border: idx === 0 ? `1px solid ${p}` : "1px solid #e5e7eb",
                        fontWeight: idx === 0 ? 700 : 500,
                      }}
                    >
                      {chip}
                    </span>
                  ))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(3, minmax(0, 1fr))", gap: "8px" }}>
                  {[
                    { title: "Classic 4-Prong Solitaire", spec: "14K White Gold · Solitaire", price: "$1,250" },
                    { title: "Hidden Halo Cathedral", spec: "18K Yellow Gold · Halo", price: "$1,580" },
                    { title: "Pavé Band Solitaire", spec: "Platinum · Pavé", price: "$1,420" },
                  ].map((item) => (
                    <div
                      key={item.title}
                      style={{
                        border: "1px solid #e5e7eb",
                        borderRadius: `${r}px`,
                        padding: "10px",
                        background: "#fff",
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "space-between",
                        gap: "6px",
                      }}
                    >
                      <div style={{ height: "64px", borderRadius: `${Math.min(r, 8)}px`, background: "#f8fafc", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
                        {(draft.defaultStartWith || "diamond") === "diamond" && (
                          <span title="Paired Diamond" style={{ position: "absolute", top: "5px", left: "5px", width: "22px", height: "22px", borderRadius: "6px", background: "#fff", border: "1px solid #cbd5e1", boxShadow: "0 1px 4px rgba(15,23,42,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                              <polygon points="12,3 20,10 12,21 4,10" fill="#dbeafe" stroke="#0f172a" strokeWidth="1.6" />
                            </svg>
                          </span>
                        )}
                        <svg viewBox="0 0 100 100" width="52" height="52" aria-hidden="true">
                          <circle cx="50" cy="58" r="24" fill="none" stroke="#94a3b8" strokeWidth="6" />
                          <polygon points="50,18 60,30 50,40 40,30" fill="#e0f2fe" stroke="#0f172a" strokeWidth="1.4" />
                        </svg>
                      </div>
                      <div>
                        <div style={{ fontSize: "10.5px", fontWeight: 600, color: "#111827" }}>{item.title}</div>
                        <div style={{ fontSize: "9px", color: "#6b7280", marginTop: "2px" }}>{item.spec}</div>
                        <div style={{ fontSize: "11px", fontWeight: 700, color: "#111827", margin: "4px 0 6px" }}>{item.price}</div>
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
                          Choose Setting
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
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
