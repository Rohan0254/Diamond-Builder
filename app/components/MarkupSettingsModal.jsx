/* eslint-disable react/prop-types */
import { useEffect, useMemo, useState } from "react";
import { InfoIconButton } from "./InfoIconButton.jsx";
import {
  ROUNDING_OPTIONS,
  chainFrom,
  cloneStarterBrackets,
  enforceMarkupPlanLimits,
  formatMultiplier,
  getRoundingHelperText,
  handleDeleteTier,
  handleTierBlur,
  rechainTiers,
  simulateStonePrice,
} from "../lib/markup-tiers.js";

function buildDefaultCategoryRule(stoneKey, existingCfg, limits) {
  const saved = existingCfg?.byCategory?.[stoneKey];
  if (saved && typeof saved === "object") {
    const rawBrackets = Array.isArray(saved.brackets) ? saved.brackets : [];
    const brackets =
      rawBrackets.length > 0
        ? rechainTiers(
            rawBrackets.map((b) => ({
              from: Number(b.from) || 0,
              to: b.to == null || b.to === "" ? "" : Number(b.to),
              marginPercent: b.marginPercent == null ? "" : Number(b.marginPercent),
            })),
          )
        : saved.marginPercent != null && Number(saved.marginPercent) > 0
          ? [{ from: 0, to: 99999.99, marginPercent: Number(saved.marginPercent) }]
          : cloneStarterBrackets(saved.bracketMode || "price", limits?.maxTiers);

    return {
      marginStatus: saved.marginStatus !== false,
      bracketMode: saved.bracketMode === "carat" ? "carat" : "price",
      brackets,
      roundoff:
        saved.roundoff && saved.roundoff !== "inherit" && saved.roundoff !== "dot99"
          ? saved.roundoff
          : "none",
      compareAtMode:
        saved.compareAtMode && saved.compareAtMode !== "inherit"
          ? saved.compareAtMode
          : "none",
      compareAtValue:
        saved.compareAtValue != null && saved.compareAtValue !== ""
          ? Number(saved.compareAtValue)
          : 0,
    };
  }

  return {
    marginStatus: false,
    bracketMode: "price",
    brackets: cloneStarterBrackets("price", limits?.maxTiers),
    roundoff: "none",
    compareAtMode: "none",
    compareAtValue: 0,
  };
}

function getCategoryPill(rule) {
  if (!rule || rule.marginStatus === false) {
    return { label: "Off", active: false };
  }
  const rows = Array.isArray(rule.brackets) ? rule.brackets : [];
  const validRows = rows.filter(
    (r) => r.marginPercent !== "" && r.marginPercent != null && Number.isFinite(Number(r.marginPercent)),
  );
  if (validRows.length === 1) {
    return { label: `${Number(validRows[0].marginPercent)}%`, active: true };
  }
  if (validRows.length > 1) {
    return { label: `${validRows.length} Tiers`, active: true };
  }
  return { label: "Off", active: false };
}

function fmtMoney(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return "$0";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: num % 1 === 0 ? 0 : 2,
  }).format(num);
}

const inputBoxStyle = {
  width: "100%",
  height: "34px",
  padding: "0 10px",
  borderRadius: "8px",
  border: "1px solid #CBD5E1",
  background: "#FFFFFF",
  color: "#111827",
  fontSize: "13px",
  fontVariantNumeric: "tabular-nums",
  outline: "none",
  boxSizing: "border-box",
};

const readOnlyBoxStyle = {
  ...inputBoxStyle,
  background: "#F3F4F6",
  border: "1px solid #E5E7EB",
  color: "#6B7280",
};

const pillBtnStyle = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "30px",
  padding: "0 12px",
  borderRadius: "8px",
  border: "1px solid #D1D5DB",
  background: "#FFFFFF",
  color: "#1F2937",
  fontSize: "12.5px",
  fontWeight: 500,
  cursor: "pointer",
  whiteSpace: "nowrap",
};

/**
 * Built for Shopify Polaris-styled Markup & Retail Pricing modal matching the
 * compact left-sidebar category navigation design.
 */
export default function MarkupSettingsModal({
  modalRef,
  stoneTypes = [],
  pricingConfig = {},
  markupLimits = {
    maxTiers: 2,
    allowCaratMode: false,
    allowRoundOff: false,
    allowStrikethrough: false,
    allowFlatStrikethrough: false,
  },
  isSaving = false,
  onSave,
  onClose,
}) {
  const categories = useMemo(
    () =>
      Array.isArray(stoneTypes) && stoneTypes.length > 0
        ? stoneTypes
        : [
            { stoneKey: "natural", displayName: "Natural Diamonds" },
            { stoneKey: "lab", displayName: "Lab Grown Diamonds" },
            { stoneKey: "colored", displayName: "Colored Diamonds" },
            { stoneKey: "natural_colored", displayName: "Natural Colored Diamonds" },
            { stoneKey: "gemstones", displayName: "Gemstones" },
          ],
    [stoneTypes],
  );

  const buildAllRules = () => {
    const map = {};
    for (const cat of categories) {
      map[cat.stoneKey] = buildDefaultCategoryRule(cat.stoneKey, pricingConfig, markupLimits);
    }
    return map;
  };

  const [activeKey, setActiveKey] = useState(categories[0]?.stoneKey || "natural");
  const [rulesByCategory, setRulesByCategory] = useState(buildAllRules);
  const [baselineSnapshot, setBaselineSnapshot] = useState(() =>
    JSON.stringify(buildAllRules()),
  );
  const [tierErrors, setTierErrors] = useState({});
  const [addRowError, setAddRowError] = useState("");
  const [simCost, setSimCost] = useState("1000");
  const [simCarat, setSimCarat] = useState("1.20");

  useEffect(() => {
    const fresh = buildAllRules();
    setRulesByCategory(fresh);
    setBaselineSnapshot(JSON.stringify(fresh));
    setTierErrors({});
    setAddRowError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pricingConfig]);

  const isDirty = useMemo(
    () => JSON.stringify(rulesByCategory) !== baselineSnapshot,
    [rulesByCategory, baselineSnapshot],
  );

  const activeCategory =
    categories.find((c) => c.stoneKey === activeKey) || categories[0];
  const activeRule =
    rulesByCategory[activeCategory?.stoneKey] ||
    buildDefaultCategoryRule(activeCategory?.stoneKey, pricingConfig, markupLimits);

  const updateActiveRule = (patch) => {
    const key = activeCategory.stoneKey;
    setRulesByCategory((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || activeRule),
        ...patch,
      },
    }));
  };

  const handleResetCategory = () => {
    const key = activeCategory.stoneKey;
    setRulesByCategory((prev) => ({
      ...prev,
      [key]: buildDefaultCategoryRule(key, pricingConfig, markupLimits),
    }));
    setTierErrors({});
    setAddRowError("");
  };

  const handleCopyToAllCategories = () => {
    const sourceRule = {
      ...activeRule,
      brackets: (activeRule.brackets || []).map((r) => ({ ...r })),
    };
    const nextMap = {};
    for (const cat of categories) {
      nextMap[cat.stoneKey] = {
        ...sourceRule,
        brackets: sourceRule.brackets.map((r) => ({ ...r })),
      };
    }
    setRulesByCategory(nextMap);
    setTierErrors({});
  };

  const handleCancelClick = () => {
    if (isDirty && typeof window !== "undefined") {
      const ok = window.confirm("You have unsaved markup changes. Discard them?");
      if (!ok) return;
    }
    setRulesByCategory(buildAllRules());
    setTierErrors({});
    setAddRowError("");
    if (onClose) onClose();
  };

  const handleModeSwitch = (nextMode) => {
    if (nextMode === "carat" && !markupLimits.allowCaratMode) return;
    if (nextMode === activeRule.bracketMode) return;
    updateActiveRule({
      bracketMode: nextMode,
      brackets: cloneStarterBrackets(nextMode, markupLimits.maxTiers),
    });
    setTierErrors({});
    setAddRowError("");
  };

  const handleRowToChange = (idx, rawValue) => {
    const nextRows = activeRule.brackets.map((r, i) =>
      i === idx ? { ...r, to: rawValue } : r,
    );
    updateActiveRule({ brackets: nextRows });
  };

  const handleRowToBlur = (idx) => {
    const row = activeRule.brackets[idx];
    const { rows: nextRows, error } = handleTierBlur(activeRule.brackets, idx, row?.to);
    setTierErrors((prev) => {
      const copy = { ...prev };
      if (error) copy[`${activeCategory.stoneKey}:${idx}`] = error;
      else delete copy[`${activeCategory.stoneKey}:${idx}`];
      return copy;
    });
    updateActiveRule({ brackets: nextRows });
  };

  const handleRowMarginChange = (idx, rawValue) => {
    const nextRows = activeRule.brackets.map((r, i) =>
      i === idx ? { ...r, marginPercent: rawValue } : r,
    );
    updateActiveRule({ brackets: nextRows });
  };

  const handleRowDelete = (idx) => {
    const nextRows = handleDeleteTier(activeRule.brackets, idx);
    setTierErrors({});
    updateActiveRule({ brackets: nextRows });
  };

  const lastRow = activeRule.brackets[activeRule.brackets.length - 1];
  const atTierLimit =
    markupLimits.maxTiers != null && activeRule.brackets.length >= markupLimits.maxTiers;
  const lastRowIncomplete =
    Boolean(lastRow) &&
    (lastRow.to === "" ||
      lastRow.to == null ||
      lastRow.marginPercent === "" ||
      lastRow.marginPercent == null);

  const handleAddTier = () => {
    if (atTierLimit) return;
    if (lastRowIncomplete) {
      setAddRowError("Please fill the field first.");
      if (typeof window !== "undefined") {
        window.setTimeout(() => setAddRowError(""), 3000);
      }
      return;
    }
    setAddRowError("");
    const nextFrom = lastRow ? chainFrom(lastRow.to) : 0;
    updateActiveRule({
      brackets: [
        ...activeRule.brackets,
        { from: nextFrom, to: "", marginPercent: "" },
      ],
    });
  };

  const simResult = useMemo(
    () =>
      simulateStonePrice({
        cost: Number(simCost) || 0,
        carat: Number(simCarat) || 0,
        categoryRule: activeRule,
      }),
    [simCost, simCarat, activeRule],
  );

  const strikethroughPreview = useMemo(() => {
    const sample = 3000;
    const val = Math.max(0, Number(activeRule.compareAtValue) || 0);
    if (activeRule.compareAtMode === "percentage" && val > 0) {
      return Math.round(sample * (1 + Math.min(99, val) / 100) * 100) / 100;
    }
    if (activeRule.compareAtMode === "flat" && val > 0) {
      return Math.round((sample + val) * 100) / 100;
    }
    return null;
  }, [activeRule.compareAtMode, activeRule.compareAtValue]);

  const handleSaveClick = () => {
    if (Object.keys(tierErrors).length > 0) return;

    const nextByCategory = {};
    for (const cat of categories) {
      const rule = rulesByCategory[cat.stoneKey];
      if (!rule) continue;
      const validBrackets = rechainTiers(
        (rule.brackets || []).filter(
          (r) =>
            r.marginPercent !== "" &&
            r.marginPercent != null &&
            Number.isFinite(Number(r.marginPercent)),
        ),
      ).map((r) => ({
        from: Number(r.from) || 0,
        to: r.to === "" || r.to == null ? null : Number(r.to),
        marginPercent: Number(r.marginPercent) || 0,
      }));

      nextByCategory[cat.stoneKey] = {
        marginStatus: Boolean(rule.marginStatus),
        overflowPolicy: "last_tier",
        marginPercent: validBrackets[0]?.marginPercent ?? 0,
        formulaMode: "cost_markup",
        bracketMode: rule.bracketMode === "carat" ? "carat" : "price",
        brackets: validBrackets,
        roundoff: rule.roundoff || "none",
        compareAtMode: rule.compareAtMode || "none",
        compareAtValue:
          rule.compareAtMode === "none" ? 0 : Math.max(0, Number(rule.compareAtValue) || 0),
        minProfitFloor: 0,
        updatedAt: new Date().toISOString(),
      };
    }

    const payload = enforceMarkupPlanLimits(
      {
        ...(pricingConfig || {}),
        byCategory: nextByCategory,
      },
      markupLimits,
    );
    if (onSave) onSave(payload);
  };

  const hasTierError = Object.keys(tierErrors).length > 0;
  const unitLabel = activeRule.bracketMode === "carat" ? "ct" : "$";
  const lastTierToText =
    lastRow && lastRow.to !== "" && lastRow.to != null && Number.isFinite(Number(lastRow.to))
      ? activeRule.bracketMode === "carat"
        ? `${Number(lastRow.to)} ct`
        : fmtMoney(lastRow.to)
      : null;
  const lastTierMarginText =
    lastRow &&
    lastRow.marginPercent !== "" &&
    lastRow.marginPercent != null &&
    Number.isFinite(Number(lastRow.marginPercent))
      ? `${Number(lastRow.marginPercent)}%`
      : null;

  return (
    <s-modal
      ref={modalRef}
      id="wsc-markup-modal"
      heading="Markup & Retail Pricing"
      size="large"
    >
      <div
        style={{
          background: "#F6F6F7",
          borderRadius: "10px",
          border: "1px solid #E5E7EB",
          display: "grid",
          gridTemplateColumns: "212px minmax(0, 1fr)",
          alignItems: "stretch",
        }}
      >
        {/* Left Vertical Sidebar */}
        <aside
          style={{
            background: "#FFFFFF",
            borderRight: "1px solid #E5E7EB",
            borderTopLeftRadius: "10px",
            borderBottomLeftRadius: "10px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "10px 0 12px",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            {categories.map((cat) => {
              const isSelected = cat.stoneKey === activeCategory?.stoneKey;
              const pill = getCategoryPill(rulesByCategory[cat.stoneKey]);
              return (
                <button
                  key={cat.stoneKey}
                  type="button"
                  onClick={() => {
                    setActiveKey(cat.stoneKey);
                    setTierErrors({});
                    setAddRowError("");
                  }}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    width: "100%",
                    textAlign: "left",
                    padding: "11px 14px",
                    border: "none",
                    borderLeft: isSelected ? "3px solid #1A1A1A" : "3px solid transparent",
                    background: isSelected ? "#F3F4F6" : "transparent",
                    cursor: "pointer",
                    fontSize: "13px",
                    fontWeight: isSelected ? 600 : 500,
                    color: isSelected ? "#111827" : "#374151",
                    boxSizing: "border-box",
                  }}
                >
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {cat.displayName}
                  </span>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "2px 8px",
                      borderRadius: "999px",
                      fontSize: "11.5px",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      background: pill.active ? "#D1FAE5" : "#E5E7EB",
                      color: pill.active ? "#065F46" : "#4B5563",
                    }}
                  >
                    {pill.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            style={{
              marginTop: "14px",
              padding: "12px 14px 0",
              borderTop: "1px solid #F1F5F9",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "11.5px",
              color: "#6B7280",
            }}
          >
            <span>CSV-based diamonds excluded</span>
            <InfoIconButton text="CSV-uploaded diamonds use their own file pricing and are excluded from markup rules." />
          </div>
        </aside>

        {/* Right Panel */}
        <div
          style={{
            padding: "14px 16px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
            minWidth: 0,
          }}
        >
          {/* Top Control Bar */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              padding: "10px 14px",
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: "10px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <s-switch
                label={`Enable ${activeCategory?.displayName || "Category"}`}
                checked={Boolean(activeRule.marginStatus)}
                onChange={(e) => {
                  const checked =
                    e.currentTarget?.checked ?? e.target?.checked ?? !activeRule.marginStatus;
                  updateActiveRule({ marginStatus: Boolean(checked) });
                }}
              />
              {isDirty && (
                <span
                  style={{
                    padding: "2px 8px",
                    borderRadius: "999px",
                    background: "#E5E7EB",
                    color: "#374151",
                    fontSize: "11.5px",
                    fontWeight: 500,
                  }}
                >
                  Unsaved
                </span>
              )}
              <InfoIconButton text="Per-category runtime pricing. Supplier wholesale costs remain untouched. CSV-uploaded diamonds use their own file pricing and are excluded." />
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button type="button" style={pillBtnStyle} onClick={handleCopyToAllCategories}>
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                Copy to all
              </button>
              <button type="button" style={pillBtnStyle} onClick={handleResetCategory}>
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
                Reset
              </button>
            </div>
          </div>

          {/* Tiered Rules Card */}
          <div
            style={{
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: "10px",
              padding: "14px",
              opacity: activeRule.marginStatus ? 1 : 0.55,
              pointerEvents: activeRule.marginStatus ? "auto" : "none",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "8px",
                marginBottom: "12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "13px", fontWeight: 600, color: "#111827" }}>
                  Apply On
                </span>
                <InfoIconButton text="Choose whether tiers compare against stone total price or total carat weight." />
              </div>

              {/* Joined Segmented Control */}
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div
                  role="group"
                  aria-label="Apply On"
                  style={{
                    display: "inline-flex",
                    border: "1px solid #D1D5DB",
                    borderRadius: "8px",
                    overflow: "hidden",
                    background: "#FFFFFF",
                  }}
                >
                  {[
                    { id: "price", label: "Price ($)", locked: false },
                    { id: "carat", label: "Carat (ct)", locked: !markupLimits.allowCaratMode },
                  ].map((mode, mIdx) => {
                    const isActive = activeRule.bracketMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        disabled={mode.locked}
                        onClick={() => handleModeSwitch(mode.id)}
                        style={{
                          height: "30px",
                          padding: "0 12px",
                          border: "none",
                          borderLeft: mIdx > 0 ? "1px solid #D1D5DB" : "none",
                          background: isActive ? "#1A1A1A" : "#FFFFFF",
                          color: isActive ? "#FFFFFF" : mode.locked ? "#9CA3AF" : "#1F2937",
                          fontSize: "12px",
                          fontWeight: 600,
                          cursor: mode.locked ? "not-allowed" : "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
                {!markupLimits.allowCaratMode && (
                  <s-link href="/app/plan">
                    <s-badge tone="attention">Upgrade</s-badge>
                  </s-link>
                )}
              </div>
            </div>

            {/* Tier Table */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr 1fr 64px 28px",
                  gap: "10px",
                  fontSize: "12px",
                  fontWeight: 500,
                  color: "#6B7280",
                  paddingBottom: "2px",
                }}
              >
                <span>From ({unitLabel})</span>
                <span>To ({unitLabel})</span>
                <span>Markup (%)</span>
                <span>Mult.</span>
                <span />
              </div>

              {activeRule.brackets.map((row, idx) => {
                const errMsg = tierErrors[`${activeCategory.stoneKey}:${idx}`];
                return (
                  <div key={`${activeCategory.stoneKey}-${idx}`}>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr 1fr 64px 28px",
                        gap: "10px",
                        alignItems: "center",
                      }}
                    >
                      <input
                        type="text"
                        aria-label={`Tier ${idx + 1} From`}
                        value={String(row.from ?? 0)}
                        readOnly
                        tabIndex={-1}
                        style={readOnlyBoxStyle}
                      />
                      <input
                        type="number"
                        aria-label={`Tier ${idx + 1} To`}
                        value={row.to === "" || row.to == null ? "" : String(row.to)}
                        placeholder="∞"
                        style={inputBoxStyle}
                        onChange={(e) => handleRowToChange(idx, e.target.value)}
                        onBlur={() => handleRowToBlur(idx)}
                      />
                      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                        <input
                          type="number"
                          aria-label={`Tier ${idx + 1} Markup percent`}
                          value={
                            row.marginPercent === "" || row.marginPercent == null
                              ? ""
                              : String(row.marginPercent)
                          }
                          placeholder="0"
                          style={{ ...inputBoxStyle, paddingRight: "26px" }}
                          onChange={(e) => handleRowMarginChange(idx, e.target.value)}
                        />
                        <span
                          style={{
                            position: "absolute",
                            right: "10px",
                            fontSize: "12.5px",
                            color: "#6B7280",
                            pointerEvents: "none",
                          }}
                        >
                          %
                        </span>
                      </div>
                      <span
                        style={{
                          fontSize: "13px",
                          fontWeight: 500,
                          color: "#111827",
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {formatMultiplier(row.marginPercent)}
                      </span>
                      <button
                        type="button"
                        aria-label={`Delete tier ${idx + 1}`}
                        onClick={() => handleRowDelete(idx)}
                        style={{
                          width: "28px",
                          height: "28px",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: "none",
                          borderRadius: "6px",
                          background: "transparent",
                          color: "#4B5563",
                          fontSize: "16px",
                          lineHeight: 1,
                          cursor: "pointer",
                        }}
                      >
                        ×
                      </button>
                    </div>
                    {errMsg && (
                      <div style={{ color: "#D72C0D", fontSize: "11px", marginTop: "3px" }}>
                        {errMsg}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Footer inside Tier Card: + Add Tier & Above max tier */}
            <div
              style={{
                marginTop: "12px",
                paddingTop: "10px",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <button
                  type="button"
                  disabled={atTierLimit}
                  onClick={handleAddTier}
                  style={{
                    ...pillBtnStyle,
                    opacity: atTierLimit ? 0.5 : 1,
                    cursor: atTierLimit ? "not-allowed" : "pointer",
                  }}
                >
                  + Add Tier
                </button>
                {addRowError && (
                  <span style={{ color: "#D72C0D", fontSize: "11.5px" }}>{addRowError}</span>
                )}
                {atTierLimit && (
                  <s-link href="/app/plan">
                    <s-badge tone="attention">
                      Max {markupLimits.maxTiers} · Upgrade
                    </s-badge>
                  </s-link>
                )}
              </div>

              {lastTierToText && lastTierMarginText && (
                <span style={{ fontSize: "12px", color: "#6B7280" }}>
                  Above {lastTierToText} uses the last tier&apos;s {lastTierMarginText} markup.
                </span>
              )}
            </div>
          </div>

          {/* Side-by-Side Round Prices & Compare-At Toggle Cards */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "10px",
            }}
          >
            {/* Card A: Round Prices */}
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: "10px",
                padding: "10px 12px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <s-switch
                    label="Round Prices"
                    checked={markupLimits.allowRoundOff && activeRule.roundoff !== "none"}
                    disabled={!markupLimits.allowRoundOff}
                    onChange={(e) => {
                      const checked =
                        e.currentTarget?.checked ??
                        e.target?.checked ??
                        activeRule.roundoff === "none";
                      updateActiveRule({ roundoff: checked ? "nearest_10" : "none" });
                    }}
                  />
                  <InfoIconButton text={getRoundingHelperText(activeRule.roundoff)} />
                </div>
                {!markupLimits.allowRoundOff && (
                  <s-link href="/app/plan">
                    <s-badge tone="attention">Upgrade</s-badge>
                  </s-link>
                )}
              </div>

              {markupLimits.allowRoundOff && activeRule.roundoff !== "none" && (
                <s-select
                  label=""
                  aria-label="Rounding Step"
                  value={activeRule.roundoff}
                  onChange={(e) =>
                    updateActiveRule({
                      roundoff: e.currentTarget?.value ?? e.target?.value ?? "nearest_10",
                    })
                  }
                >
                  {ROUNDING_OPTIONS.map((opt) => (
                    <s-option key={opt.value} value={opt.value}>
                      {opt.label}
                    </s-option>
                  ))}
                </s-select>
              )}
            </div>

            {/* Card B: Strikethrough Discounts */}
            <div
              style={{
                background: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: "10px",
                padding: "10px 12px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <s-switch
                    label="Strikethrough Discounts"
                    checked={markupLimits.allowStrikethrough && activeRule.compareAtMode !== "none"}
                    disabled={!markupLimits.allowStrikethrough}
                    onChange={(e) => {
                      const checked =
                        e.currentTarget?.checked ??
                        e.target?.checked ??
                        activeRule.compareAtMode === "none";
                      updateActiveRule({
                        compareAtMode: checked ? "percentage" : "none",
                        compareAtValue: checked ? activeRule.compareAtValue || 20 : 0,
                      });
                    }}
                  />
                  <InfoIconButton
                    text={
                      strikethroughPreview != null
                        ? `Shows a crossed-out original price above retail. Example: $3,000 vs ${fmtMoney(strikethroughPreview)}.`
                        : "Shows a crossed-out original price above final retail (applied after rounding)."
                    }
                  />
                </div>
                {!markupLimits.allowStrikethrough && (
                  <s-link href="/app/plan">
                    <s-badge tone="attention">Upgrade</s-badge>
                  </s-link>
                )}
              </div>

              {markupLimits.allowStrikethrough && activeRule.compareAtMode !== "none" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 78px", gap: "6px" }}>
                  <s-select
                    label=""
                    aria-label="Discount Mode"
                    value={activeRule.compareAtMode}
                    onChange={(e) => {
                      const next = e.currentTarget?.value ?? e.target?.value ?? "percentage";
                      updateActiveRule({ compareAtMode: next });
                    }}
                  >
                    <s-option value="percentage">Percent (%)</s-option>
                    <s-option value="flat">Flat ($)</s-option>
                  </s-select>
                  <input
                    type="number"
                    aria-label="Discount Value"
                    value={String(activeRule.compareAtValue ?? 0)}
                    style={{ ...inputBoxStyle, height: "32px" }}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      const clamped =
                        activeRule.compareAtMode === "percentage"
                          ? Math.min(99, Math.max(0, Number.isFinite(raw) ? raw : 0))
                          : Math.max(0, Number.isFinite(raw) ? raw : 0);
                      updateActiveRule({ compareAtValue: clamped });
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Slim Live Price Simulator Bar */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "10px",
              padding: "10px 14px",
              background: "#FFFFFF",
              border: "1px solid #E5E7EB",
              borderRadius: "10px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "13px", fontWeight: 600, color: "#111827" }}>
                Simulate:
              </span>
              <div style={{ position: "relative", display: "flex", alignItems: "center", width: "92px" }}>
                <span style={{ position: "absolute", left: "10px", fontSize: "12.5px", color: "#6B7280", pointerEvents: "none" }}>$</span>
                <input
                  type="number"
                  aria-label="Test Cost ($)"
                  value={simCost}
                  onChange={(e) => setSimCost(e.target.value)}
                  style={{ ...inputBoxStyle, height: "32px", paddingLeft: "22px" }}
                />
              </div>
              {activeRule.bracketMode === "carat" && (
                <div style={{ position: "relative", display: "flex", alignItems: "center", width: "86px" }}>
                  <input
                    type="number"
                    aria-label="Test Carat (ct)"
                    value={simCarat}
                    onChange={(e) => setSimCarat(e.target.value)}
                    style={{ ...inputBoxStyle, height: "32px", paddingRight: "26px" }}
                  />
                  <span style={{ position: "absolute", right: "10px", fontSize: "12px", color: "#6B7280", pointerEvents: "none" }}>ct</span>
                </div>
              )}
            </div>

            <div style={{ fontSize: "13px", color: "#111827", fontVariantNumeric: "tabular-nums" }}>
              Cost <strong>{fmtMoney(simResult.cost)}</strong> → Retail{" "}
              <strong>{fmtMoney(simResult.retailPrice)}</strong>
              {simResult.compareAtPrice
                ? ` · Strikethrough ${fmtMoney(simResult.compareAtPrice)}`
                : ""}{" "}
              (Profit{" "}
              <strong style={{ color: simResult.profit >= 0 ? "#008060" : "#D72C0D" }}>
                {simResult.profit >= 0 ? "+" : ""}
                {fmtMoney(simResult.profit)}
              </strong>
              )
            </div>
          </div>
        </div>
      </div>

      {/* Native Sticky Polaris Modal Footer Actions */}
      <s-button
        slot="primary-action"
        variant="primary"
        disabled={isSaving || hasTierError}
        loading={isSaving}
        onClick={handleSaveClick}
      >
        Save Markup
      </s-button>
      <s-button
        slot="secondary-actions"
        variant="secondary"
        onClick={handleCancelClick}
      >
        Cancel
      </s-button>
    </s-modal>
  );
}
