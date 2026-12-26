/* eslint-disable react/prop-types -- internal admin preview component */

function previewTotals(previewState) {
  if (previewState === "listing" || previewState === "detail") {
    return { hasD: false, hasS: false, activeStep: 1, total: previewState === "detail" ? "$6,850" : "$0" };
  }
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


export { previewTotals, StripPreview };
