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

import { StripPreview } from "./customize/PreviewStrip";
import DetailReviewPreview from "./customize/DetailReviewPreview";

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
            { id: "setting", label: "Step 1" },
            { id: "diamond", label: "Step 2" },
            { id: "complete", label: "Step 3" },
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

            {previewSurface === "detail" || previewState === "complete" ? (
              <DetailReviewPreview draft={draft} theme={theme} mobile={mobile} previewState={previewState} startWith={startWith} />
            ) : (previewState === "setting" || previewState === "empty" ? startWith === "setting" : previewState === "diamond" && startWith === "diamond") ? (
              <div style={{ padding: mobile ? "10px" : "14px", background: "#fff" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <strong style={{ fontSize: "12.5px", color: "#111827" }}>24 Ring Settings</strong>
                  <span style={{ fontSize: "9.5px", color: "#64748b" }}>Solitaire · Halo · Pavé · Three-Stone</span>
                </div>
                {draft.showSettingFilters === true && (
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
                )}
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
