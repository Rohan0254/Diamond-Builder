/* eslint-disable react/prop-types */
import { useState } from "react";
function DetailReviewPreview({ draft, theme, mobile, mode = "detail" }) {
  const [hlPart2d, setHlPart2d] = useState(null);
  const [structModeOverride, setStructModeOverride] = useState(null);
  const [view2d, setView2d] = useState("top");
  const [cam3d, setCam3d] = useState("iso");
  const [showMeasure, setShowMeasure] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [zoom3d, setZoom3d] = useState(1);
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
  const structMode = structModeOverride || ((draft.diamondStructureView || "3d") === "2d" ? "2d" : "3d");
  const style3d = draft.diamond3dStyle || "crystal";
  const style2d = draft.diamond2dStyle || "blueprint";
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

  if (mode === "review") {
    return (
      <div style={{ padding: mobile ? "10px" : "16px", background: "#fff", display: "flex", flexDirection: "column", gap: "12px" }}>
        <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "1.15fr 1fr", gap: "14px", alignItems: "start" }}>
          <div style={{ border: "1px solid #e5e7eb", borderRadius: `${r}px`, background: "#f8fafc", padding: "14px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "190px", position: "relative" }}>
            <span title="Paired Diamond" style={{ position: "absolute", top: "10px", left: "10px", width: "30px", height: "30px", borderRadius: "8px", background: "#fff", border: "1px solid #cbd5e1", boxShadow: "0 2px 6px rgba(15,23,42,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <polygon points="12,3 20,10 12,21 4,10" fill="#dbeafe" stroke="#0f172a" strokeWidth="1.5" />
              </svg>
            </span>
            <svg viewBox="0 0 120 120" width="110" height="110" aria-hidden="true">
              <circle cx="60" cy="68" r="34" fill="none" stroke="#94a3b8" strokeWidth="8" />
              <polygon points="60,16 74,31 60,46 46,31" fill="#dbeafe" stroke="#0f172a" strokeWidth="1.6" />
            </svg>
            <div style={{ fontSize: "9.5px", color: "#64748b", marginTop: "6px" }}>0.52ct Round + Classic Solitaire</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ fontSize: "15px", fontWeight: 700, color: "#111827", lineHeight: 1.25 }}>
              Classic 4-Prong Solitaire
            </div>
            <div style={{ border: "1px solid #e2e8f0", borderRadius: `${Math.min(r, 10)}px`, padding: "10px", background: "#fff", display: "flex", flexDirection: "column", gap: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "10px", fontWeight: 700, color: "#111827" }}>
                <span>Your Custom Ring Summary</span>
                <span style={{ fontSize: "8.5px", padding: "2px 6px", borderRadius: "999px", background: "#f1f5f9", color: "#334155" }}>Complete Bundle</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.5px", color: "#334155" }}>
                <span>Classic 4-Prong Solitaire</span>
                <strong>$1,250</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.5px", color: "#334155" }}>
                <span>0.52ct Round Diamond</span>
                <strong>$6,850</strong>
              </div>
              <div style={{ borderTop: "1px solid #e5e7eb", paddingTop: "5px", display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: 700, color: "#111827" }}>
                <span>Total Price</span>
                <span>$8,100</span>
              </div>
            </div>
            <button type="button" style={{ marginTop: "2px", width: "100%", border: "none", borderRadius: `${Math.min(r, 10)}px`, padding: "10px 14px", background: p, color: pTxt, fontSize: "11.5px", fontWeight: 700, cursor: "pointer" }}>
              Add Complete Ring to Cart · $8,100
            </button>
          </div>
        </div>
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
          {show3d && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "5px 10px", background: "#f8fafc", borderBottom: "1px solid #e2e8f0", gap: "6px" }}>
              <div style={{ display: "inline-flex", gap: "2px", background: "#fff", padding: "2px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                {["2d", "3d"].map((m) => {
                  const active = structMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setStructModeOverride(m)}
                      style={{
                        border: 0,
                        borderRadius: "4px",
                        padding: "3px 8px",
                        fontSize: "9px",
                        fontWeight: 600,
                        background: active ? p : "transparent",
                        color: active ? pTxt : "#475569",
                        cursor: "pointer",
                      }}
                    >
                      {m.toUpperCase()}
                    </button>
                  );
                })}
              </div>
              {structMode === "2d" && (
                <div style={{ display: "inline-flex", gap: "2px", background: "#fff", padding: "2px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                  {[
                    { id: "top", label: "Top View" },
                    { id: "side", label: "Side Profile" },
                  ].map((vw) => {
                    const active = view2d === vw.id;
                    return (
                      <button
                        key={vw.id}
                        type="button"
                        onClick={() => setView2d(vw.id)}
                        style={{
                          border: 0,
                          borderRadius: "4px",
                          padding: "3px 7px",
                          fontSize: "8.5px",
                          fontWeight: 600,
                          background: active ? p : "transparent",
                          color: active ? pTxt : "#475569",
                          cursor: "pointer",
                        }}
                      >
                        {vw.label}
                      </button>
                    );
                  })}
                </div>
              )}
              {structMode === "3d" && (
                <span style={{ fontSize: "8.5px", fontWeight: 600, padding: "2px 7px", borderRadius: "999px", background: a, color: aTxt }}>
                  Interactive 3D
                </span>
              )}
            </div>
          )}

          {show3d && structMode === "3d" && (
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", padding: "5px 8px", background: s, borderBottom: `1px solid ${sBdr}`, gap: "4px" }}>
              <div style={{ display: "inline-flex", gap: "2px", background: "#fff", padding: "2px", borderRadius: "6px", border: "1px solid #e2e8f0" }}>
                {[
                  { id: "iso", label: "3D Isometric" },
                  { id: "top", label: "Top" },
                  { id: "side", label: "Side" },
                  { id: "bottom", label: "Bottom" },
                ].map((cam) => {
                  const active = cam3d === cam.id;
                  return (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => setCam3d(cam.id)}
                      style={{
                        border: 0,
                        fontSize: "8px",
                        fontWeight: 600,
                        padding: "3px 6px",
                        borderRadius: "4px",
                        background: active ? p : "transparent",
                        color: active ? pTxt : "#475569",
                        cursor: "pointer",
                      }}
                    >
                      {cam.label}
                    </button>
                  );
                })}
              </div>
              <div style={{ display: "inline-flex", gap: "4px" }}>
                <button
                  type="button"
                  onClick={() => setShowMeasure((v) => !v)}
                  style={{
                    border: `1px solid ${showMeasure ? p : "#e2e8f0"}`,
                    fontSize: "8px",
                    fontWeight: 600,
                    padding: "3px 6px",
                    borderRadius: "4px",
                    background: showMeasure ? p : "#fff",
                    color: showMeasure ? pTxt : "#475569",
                    cursor: "pointer",
                  }}
                >
                  Measurements
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  style={{
                    border: `1px solid ${autoRotate ? p : "#e2e8f0"}`,
                    fontSize: "8px",
                    fontWeight: 600,
                    padding: "3px 6px",
                    borderRadius: "4px",
                    background: autoRotate ? p : "#fff",
                    color: autoRotate ? pTxt : "#475569",
                    cursor: "pointer",
                  }}
                >
                  Auto-Rotate
                </button>
              </div>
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
              <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: "8px 12px", position: "relative" }}>
                <div style={{ position: "absolute", top: "8px", right: "8px", display: "flex", flexDirection: "column", gap: "4px", zIndex: 2 }}>
                  {[
                    { lbl: "+", fn: () => setZoom3d((z) => Math.min(+(z + 0.12).toFixed(2), 1.4)) },
                    { lbl: "−", fn: () => setZoom3d((z) => Math.max(+(z - 0.12).toFixed(2), 0.75)) },
                    { lbl: "↻", fn: () => { setZoom3d(1); setCam3d("iso"); } },
                  ].map((b) => (
                    <button
                      key={b.lbl}
                      type="button"
                      onClick={b.fn}
                      style={{
                        width: "22px",
                        height: "22px",
                        borderRadius: "5px",
                        border: "1px solid #cbd5e1",
                        background: "#fff",
                        color: "#0f172a",
                        fontSize: "11px",
                        fontWeight: 700,
                        lineHeight: 1,
                        padding: 0,
                        cursor: "pointer",
                      }}
                    >
                      {b.lbl}
                    </button>
                  ))}
                </div>
                <svg
                  viewBox="0 0 240 165"
                  width="100%"
                  height="165"
                  style={{
                    transform: `scale(${zoom3d})`,
                    transition: "transform 0.2s ease",
                    animation: autoRotate ? "wsc3dOrbitBob 3.6s ease-in-out infinite" : "none",
                  }}
                >
                  <defs>
                    <linearGradient id="wscPrevFacet" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor={stylePalette.fillA} />
                      <stop offset="100%" stopColor={stylePalette.fillB} />
                    </linearGradient>
                  </defs>
                  {showMeasure && (
                    <>
                      <line x1="56" y1="18" x2="184" y2="18" stroke={stylePalette.stroke} strokeWidth="0.9" strokeDasharray="2 2" />
                      <text x="120" y="13" textAnchor="middle" fontSize="9" fontWeight="600" fill={stylePalette.text}>Width: 6.55 mm</text>
                    </>
                  )}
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
                  {showMeasure && (
                    <text x="200" y="88" fontSize="9" fontWeight="600" fill={stylePalette.text}>61.8%</text>
                  )}
                </svg>
                <span style={{ position: "absolute", bottom: "6px", left: "8px", fontSize: "8px", fontWeight: 600, padding: "2px 6px", borderRadius: "5px", background: stylePalette.chipBg, border: `1px solid ${stylePalette.chipBorder}`, color: stylePalette.text }}>
                  L/W Ratio: 0.99
                </span>
                <span style={{ position: "absolute", bottom: "6px", right: "8px", fontSize: "8px", fontWeight: 500, padding: "2px 6px", borderRadius: "5px", background: stylePalette.chipBg, border: `1px solid ${stylePalette.chipBorder}`, color: stylePalette.text }}>
                  Drag to orbit · Scroll to zoom
                </span>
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

        <div style={{ display: "flex", gap: "6px", width: "100%" }}>
          <div
            style={{
              flex: "4 1 0",
              background: p,
              color: pTxt,
              borderRadius: `${Math.min(r, 10)}px`,
              textAlign: "center",
              padding: "8px",
              fontSize: "10.5px",
              fontWeight: 600,
            }}
          >
            Select This Diamond
          </div>
          <div
            style={{
              flex: "1 1 0",
              border: "1px solid #cbd5e1",
              background: "#fff",
              color: "#111827",
              borderRadius: `${Math.min(r, 10)}px`,
              textAlign: "center",
              padding: "8px 6px",
              fontSize: "10px",
              fontWeight: 600,
            }}
          >
            🛒 Add
          </div>
        </div>

        <div style={{ display: "flex", gap: "6px", paddingTop: "6px", borderTop: "1px solid #e5e7eb" }}>
          {["Free Insured Shipping", "30-Day Returns", "Lifetime Warranty"].map((lbl) => (
            <div key={lbl} style={{ flex: 1, fontSize: "7.5px", color: "#334155", textAlign: "center", fontWeight: 600, background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "6px", padding: "5px 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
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
        <strong style={{ color: "#111827" }}>Technical Specifications</strong>
        <span>Table 57% · Depth 61.8% · EX/EX</span>
      </div>

      {(showSimilar || showRecent) && (
        <div style={{ display: "grid", gridTemplateColumns: mobile ? "1fr" : "repeat(2, minmax(0, 1fr))", gap: "8px" }}>
          {showSimilar && (
            <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827" }}>Similar Diamonds (4)</div>
            </div>
          )}
          {showRecent && (
            <div style={{ border: "1px solid #e5e7eb", borderRadius: `${Math.min(r, 8)}px`, padding: "7px 9px", background: "#fff" }}>
              <div style={{ fontSize: "10px", fontWeight: 700, color: "#111827" }}>Recently Viewed Diamonds</div>
            </div>
          )}
        </div>
      )}
    </div>
    </div>
  );
}

export default DetailReviewPreview;
