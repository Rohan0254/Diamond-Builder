/* eslint-disable react/prop-types -- internal admin route components */
import { useEffect, useRef, useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { SaveBar, useAppBridge } from "@shopify/app-bridge-react";
import { InfoIconButton } from "../components/InfoIconButton.jsx";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticateAdminOrDiagnose } from "../shopify.server";
import {
  getStoreSetting,
  getStorefrontBaseUrl,
  syncStoreSettingMetafield,
  updateStoreCustomization,
} from "../data/store-setting.js";
import { BYOR_STRIP_STYLES, resolveStripStyleInput } from "../lib/byor-strips.js";
import {
  ACCENT_COLOR_PRESETS,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_START_WITH_OPTIONS,
  DIAMOND_2D_STYLE_OPTIONS,
  DIAMOND_3D_STYLE_OPTIONS,
  DIAMOND_STRUCTURE_VIEW_OPTIONS,
  PAGE_FEATURE_OPTIONS,
  PRIMARY_COLOR_PRESETS,
  RADIUS_OPTIONS,
  SECONDARY_COLOR_PRESETS,
  THEME_PRESETS,
  countCustomizationChanges,
  getThemeContrastColors,
  normalizeCustomization,
  normalizeDetailGalleryLayout,
  normalizeDiamond2dStyle,
  normalizeDiamond3dStyle,
  normalizeDiamondStructureView,
  normalizeFilterLayout,
  normalizePageWidth,
  PAGE_WIDTH_OPTIONS,
  normalizeHexColor,
  normalizeRadiusPx,
} from "../lib/storefront-customization.js";
import CustomizePreviewPane from "../components/CustomizePreviewPane.jsx";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const GUIDE_STEPS = [
  {
    id: "theme",
    num: "1",
    short: "Colors & Style",
    title: "Step 1: Theme & Brand Colors",
    intro:
      "Start with a ready-made luxury palette or fine-tune Primary, Secondary, and Accent colors. Text color contrast adapts automatically to stay legible on any background.",
    previewSurface: "catalog",
    nextId: "byor",
    nextLabel: "Next: Progress Strip →",
  },
  {
    id: "byor",
    num: "2",
    short: "Progress Strip",
    title: "Step 2: BYOR Top Progress Strip",
    intro:
      "Choose how shoppers track their Diamond, Ring Setting, and Complete Ring steps at the top of your storefront builder.",
    previewSurface: "catalog",
    prevId: "theme",
    nextId: "listing",
    nextLabel: "Next: Filters & Cards →",
  },
  {
    id: "listing",
    num: "3",
    short: "Filters & Cards",
    title: "Step 3: Catalog Filters & Cards",
    intro:
      "Pick a desktop filter placement and optional card compare controls. Mobile screens automatically use the unified Filter Box.",
    previewSurface: "catalog",
    prevId: "byor",
    nextId: "pages",
    nextLabel: "Next: Detail & Review →",
  },
  {
    id: "pages",
    num: "4",
    short: "Detail & Review",
    title: "Step 4: Detail & Review Experience",
    intro:
      "Turn on rich diamond detail enhancements and complimentary ring engraving right before checkout.",
    previewSurface: "detail",
    prevId: "listing",
  },
];

const EDITOR_CSS = `
  .wsc-ed-layout { display: grid; grid-template-columns: minmax(320px, 410px) minmax(0, 1fr); gap: 18px; align-items: start; }
  .wsc-ed-stepper { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  .wsc-ed-preset-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .wsc-ed-swatches { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
  .wsc-ed-swatch-inner { display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 11px; text-align: center; }
  .wsc-ed-swatch-dot { width: 20px; height: 20px; border-radius: 999px; border: 1px solid rgba(0,0,0,0.16); display: inline-block; }
  .wsc-ed-wf-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .wsc-ed-wf-box { height: 46px; border: 1px solid #d1d5db; border-radius: 6px; background: #fff; padding: 4px; display: flex; gap: 4px; margin-bottom: 6px; }
  .wsc-ed-wf-box.is-upper { flex-direction: column; }
  .wsc-ed-sticky { position: sticky; top: 16px; }
  .wsc-ed-preview-card { background: #fff; border: 1px solid #e3e3e3; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 2px rgba(0,0,0,0.04); }
  .wsc-ed-preview-toolbar { padding: 10px 14px; border-bottom: 1px solid #e5e7eb; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; background: #fff; }
  .wsc-ed-seg { display: inline-flex; padding: 2px; border-radius: 8px; border: 1px solid #e3e3e3; background: #f6f6f7; gap: 2px; }
  .wsc-ed-seg-btn { border: none; background: transparent; padding: 5px 9px; border-radius: 6px; font-size: 11.5px; font-weight: 500; color: #616161; cursor: pointer; }
  .wsc-ed-seg-btn.is-active { background: #fff; color: #1f2937; font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
  .wsc-ed-preview-mat { background: #f3f4f6; padding: 16px; display: flex; justify-content: center; }
  .wsc-ed-browser { width: 100%; background: #fff; border: 1px solid #e3e3e3; border-radius: 10px; overflow: hidden; box-shadow: 0 2px 6px rgba(0,0,0,0.05); transition: width 0.25s ease; }
  .wsc-ed-browser.is-mobile { width: 375px; max-width: 100%; }
  .wsc-ed-browser-bar { height: 30px; padding: 0 10px; background: #fafafa; border-bottom: 1px solid #eaeaea; display: flex; align-items: center; gap: 10px; }
  .wsc-ed-dots { display: inline-flex; gap: 4px; }
  .wsc-ed-dots i { width: 7px; height: 7px; border-radius: 50%; background: #d4d4d8; display: block; }
  .wsc-ed-url { flex: 1; text-align: center; font-size: 10.5px; color: #6b7280; background: #fff; border: 1px solid #e5e7eb; border-radius: 4px; padding: 2px 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .wsc-ed-canvas { max-height: 550px; overflow-y: auto; }
  @media (max-width: 980px) { .wsc-ed-layout, .wsc-ed-stepper { grid-template-columns: 1fr; } .wsc-ed-sticky { position: static; } }
`;

export const loader = async ({ request }) => {
  const auth = await authenticateAdminOrDiagnose(request, "customize.loader");
  if (!auth.ok) {
    return json({
      authError: auth.error,
      customization: DEFAULT_CUSTOMIZATION,
      storefrontHost: "",
    });
  }
  const shop = auth.context.session.shop;
  const [setting, baseUrl] = await Promise.all([
    getStoreSetting(shop),
    getStorefrontBaseUrl(shop),
  ]);
  const storefrontHost = (baseUrl || `https://${shop}`)
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");

  return json({
    authError: null,
    customization: normalizeCustomization(setting?.customization, setting?.stripStyle),
    storefrontHost,
  });
};

export const action = async ({ request }) => {
  const auth = await authenticateAdminOrDiagnose(request, "customize.action");
  if (!auth.ok) {
    return json({ ok: false, error: auth.error }, 401);
  }

  const { admin, session } = auth.context;
  const form = await request.formData();
  let parsed;
  try {
    const rawJson = form.get("customization");
    parsed = rawJson
      ? JSON.parse(String(rawJson))
      : { stripStyle: form.get("stripStyle") };
  } catch {
    return json({ ok: false, error: "Invalid customization payload." }, 400);
  }

  const saved = await updateStoreCustomization({
    shop: session.shop,
    customization: parsed,
  });

  const metafieldSync = await syncStoreSettingMetafield(admin, saved);
  if (!metafieldSync.ok) {
    return json({
      ok: true,
      customization: saved.customization,
      warning: `Saved settings locally, but storefront sync returned: ${metafieldSync.error}`,
    });
  }

  return json({
    ok: true,
    customization: saved.customization,
    message: "Storefront customization saved.",
  });
};

function ColorControl({ title, hint, customLabel, presets, value, onChange }) {
  return (
    <s-stack direction="block" gap="small-100">
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <s-text fontWeight="semibold" fontSize="small">{title}</s-text>
        {hint && <InfoIconButton text={hint} />}
      </div>
      <div className="wsc-ed-swatches">
        {presets.map((preset) => {
          const active = value === preset.hex;
          return (
            <s-clickable
              key={preset.id}
              border="base"
              borderWidth={active ? "base" : "small"}
              borderColor={active ? "strong" : "base"}
              borderRadius="base"
              background={active ? "base" : "subdued"}
              padding="small-200"
              onClick={() => onChange(preset.hex)}
            >
              <div className="wsc-ed-swatch-inner">
                <span className="wsc-ed-swatch-dot" style={{ background: preset.hex }} />
                <span>{preset.name}</span>
              </div>
            </s-clickable>
          );
        })}
      </div>
      <s-color-field
        label={customLabel}
        value={value}
        onChange={(e) => {
          const next = e.currentTarget?.value ?? e.target?.value;
          if (next) onChange(normalizeHexColor(next, value));
        }}
      />
    </s-stack>
  );
}

/** Lab → logo URL rows for the storefront Certificate filter pills (`customization.certificateLogos`). */
function CertificateLogosEditor({ value, onChange }) {
  const [newLab, setNewLab] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const logos = value && typeof value === "object" ? value : {};
  const labs = Object.keys(logos);
  const readValue = (e) => String(e.currentTarget?.value ?? e.target?.value ?? "");

  const addLogo = () => {
    const lab = newLab.trim().toUpperCase();
    if (!lab || !newUrl.trim()) return;
    onChange({ ...logos, [lab]: newUrl.trim() });
    setNewLab("");
    setNewUrl("");
  };

  return (
    <s-stack direction="block" gap="small">
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <s-text fontWeight="semibold" fontSize="small">Certificate logos</s-text>
        <InfoIconButton text="Shown on the Certificate filter. Use an https image URL, e.g. from Content → Files." />
      </div>
      {labs.map((lab) => (
        <s-stack key={lab} direction="inline" gap="small" alignItems="end">
          <s-url-field
            label={`${lab} logo URL`}
            value={logos[lab]}
            onChange={(e) => onChange({ ...logos, [lab]: readValue(e) })}
          />
          <s-button
            variant="tertiary"
            icon="delete"
            accessibilityLabel={`Remove ${lab} logo`}
            onClick={() => {
              const next = { ...logos };
              delete next[lab];
              onChange(next);
            }}
          />
        </s-stack>
      ))}
      <s-stack direction="inline" gap="small" alignItems="end">
        <s-text-field
          label="Lab"
          placeholder="GIA"
          value={newLab}
          onChange={(e) => setNewLab(readValue(e))}
        />
        <s-url-field
          label="Logo URL"
          placeholder="https://cdn.shopify.com/…"
          value={newUrl}
          onChange={(e) => setNewUrl(readValue(e))}
        />
        <s-button variant="secondary" onClick={addLogo} disabled={!newLab.trim() || !newUrl.trim()}>
          Add
        </s-button>
      </s-stack>
    </s-stack>
  );
}

export default function Customize() {
  const loaderData = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();

  const saved = normalizeCustomization(
    fetcher.data?.customization ?? loaderData.customization,
  );
  const [draft, setDraft] = useState(saved);
  const [activeStepId, setActiveStepId] = useState("theme");
  const [previewState, setPreviewState] = useState("diamond");
  const [previewSurface, setPreviewSurface] = useState("catalog");
  const [viewport, setViewport] = useState("desktop");

  useEffect(() => {
    setDraft(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(saved)]);

  useEffect(() => {
    if (!fetcher.data) return;
    if (fetcher.data.ok && fetcher.data.message) {
      shopify?.toast?.show?.(fetcher.data.message);
    } else if (fetcher.data.error) {
      shopify?.toast?.show?.(fetcher.data.error, { isError: true });
    }
  }, [fetcher.data, shopify]);

  const updateField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (preset) => {
    setDraft((prev) =>
      normalizeCustomization({
        ...prev,
        primaryColor: preset.primaryColor,
        secondaryColor: preset.secondaryColor,
        accentColor: preset.accentColor,
        radiusPx: preset.radiusPx,
      }),
    );
  };

  const goToStep = (stepId) => {
    setActiveStepId(stepId);
    const meta = GUIDE_STEPS.find((s) => s.id === stepId);
    if (meta?.previewSurface) setPreviewSurface(meta.previewSurface);
  };

  const changedCount = countCustomizationChanges(draft, saved);
  const isSaving = fetcher.state !== "idle";
  const contrast = getThemeContrastColors(draft);
  const activeMeta = GUIDE_STEPS.find((s) => s.id === activeStepId) || GUIDE_STEPS[0];

  const saveChanges = () => {
    fetcher.submit(
      { customization: JSON.stringify(draft) },
      { method: "post" },
    );
  };

  const discardChanges = () => {
    setDraft(saved);
  };

  const resetToDefaults = () => {
    setDraft(DEFAULT_CUSTOMIZATION);
    shopify?.toast?.show?.("Defaults loaded — click Save to apply");
  };

  // Register interactive Sidekick AI tools directly on /app/customize
  const latestRef = useRef({ draft, saved, fetcher });
  latestRef.current = { draft, saved, fetcher };

  useEffect(() => {
    if (typeof shopify?.tools?.register !== "function") return undefined;

    const applySidekickConfig = (input = {}) => {
      const cur = latestRef.current;
      const patch = {};

      if (input.stripStyle !== undefined) {
        const resolved = resolveStripStyleInput(input.stripStyle);
        if (!resolved) {
          return {
            ok: false,
            error: `Strip style "${input.stripStyle}" not recognized. Available: ${BYOR_STRIP_STYLES.map((s) => `${s.id} (${s.name})`).join(", ")}.`,
          };
        }
        patch.stripStyle = resolved;
      }
      if (input.primaryColor) {
        patch.primaryColor = normalizeHexColor(input.primaryColor, cur.draft.primaryColor);
      }
      if (input.secondaryColor) {
        patch.secondaryColor = normalizeHexColor(input.secondaryColor, cur.draft.secondaryColor);
      }
      if (input.accentColor) {
        patch.accentColor = normalizeHexColor(input.accentColor, cur.draft.accentColor);
      }
      if (input.radiusPx !== undefined) patch.radiusPx = normalizeRadiusPx(input.radiusPx);
      if (input.filterLayout !== undefined) {
        patch.filterLayout = normalizeFilterLayout(input.filterLayout);
      }
      if (input.defaultStartWith !== undefined) {
        patch.defaultStartWith = input.defaultStartWith === "setting" ? "setting" : "diamond";
      }
      if (input.pageWidth !== undefined) {
        patch.pageWidth = normalizePageWidth(input.pageWidth);
      }
      if (input.detailGalleryLayout !== undefined) {
        patch.detailGalleryLayout = normalizeDetailGalleryLayout(input.detailGalleryLayout);
      }
      if (input.diamondStructureView !== undefined) {
        patch.diamondStructureView = normalizeDiamondStructureView(input.diamondStructureView);
      }
      if (input.diamond3dStyle !== undefined) {
        patch.diamond3dStyle = normalizeDiamond3dStyle(input.diamond3dStyle);
      }
      if (input.diamond2dStyle !== undefined) {
        patch.diamond2dStyle = normalizeDiamond2dStyle(input.diamond2dStyle);
      }
      for (const boolKey of [
        "stickyBar",
        "showLiveTotal",
        "showCompareOnCards",
        "showSettingFilters",
        "enable3DViewer",
        "enableEngraving",
        "showVerifiedReviews",
        "showSimilarDiamonds",
        "showRecentlyViewed",
        "showRecentActivity",
        "showDetailExtras",
        "showReviewSpecsAndPrice",
        "showReviewTimeline",
        "showReviewCombos",
        "showReviewFaq",
      ]) {
        if (typeof input[boolKey] === "boolean") patch[boolKey] = input[boolKey];
      }
      // Merge lab logos: { GIA: "https://…" } sets one; an empty string removes it.
      if (input.certificateLogos && typeof input.certificateLogos === "object") {
        const merged = { ...(cur.draft.certificateLogos || {}) };
        for (const [lab, url] of Object.entries(input.certificateLogos)) {
          const key = String(lab).trim().toUpperCase();
          if (url) merged[key] = String(url);
          else delete merged[key];
        }
        patch.certificateLogos = merged;
      }

      const nextDraft = normalizeCustomization({ ...cur.draft, ...patch }, cur.draft.stripStyle);
      setDraft(nextDraft);

      const shouldSave = input.saveNow !== false;
      if (shouldSave) {
        cur.fetcher.submit(
          { customization: JSON.stringify(nextDraft) },
          { method: "post" },
        );
      }

      return { ok: true, saved: shouldSave, customization: nextDraft };
    };

    const cleanups = [
      shopify.tools.register("get_builder_ui_state", () => {
        const cur = latestRef.current;
        const activeStrip = BYOR_STRIP_STYLES.find((s) => s.id === cur.draft.stripStyle);
        return {
          ok: true,
          route: "/app/customize",
          customization: cur.draft,
          savedCustomization: cur.saved,
          activeStripStyleName: activeStrip?.name || "Architectural 3-Column",
          availableStripStyles: BYOR_STRIP_STYLES.map((s) => ({
            id: s.id,
            name: s.name,
            badge: s.badge,
          })),
        };
      }),
      shopify.tools.register("configure_builder_settings", applySidekickConfig),
      shopify.tools.register("customize_storefront_ui", applySidekickConfig),
    ];

    return () => {
      for (const unsub of cleanups) {
        if (typeof unsub === "function") unsub();
      }
    };
  }, [shopify]);

  return (
    <>
      <SaveBar id="wsc-customize-save-bar" open={changedCount > 0} discardConfirmation>
        <button
          variant="primary"
          loading={isSaving ? "" : undefined}
          disabled={isSaving}
          onClick={saveChanges}
        />
        <button disabled={isSaving} onClick={discardChanges} />
      </SaveBar>
      <style>{EDITOR_CSS}</style>

      <s-page heading="Customize Storefront" inlinesize="large">
        <s-button slot="secondary-actions" variant="tertiary" onClick={resetToDefaults}>
          Reset to defaults
        </s-button>

        <s-stack direction="block" gap="base">
          {loaderData.authError && (
            <s-banner tone="critical" heading="Authentication issue">
              {loaderData.authError}
            </s-banner>
          )}
          {fetcher.data?.warning && (
            <s-banner tone="warning" heading="Partial sync">
              {fetcher.data.warning}
            </s-banner>
          )}

          {/* Smooth Onboarding Guided Step Navigation */}
          <div className="wsc-ed-stepper">
            {GUIDE_STEPS.map((st) => {
              const isCurrent = st.id === activeStepId;
              return (
                <s-clickable
                  key={st.id}
                  border="base"
                  borderWidth={isCurrent ? "base" : "small"}
                  borderColor={isCurrent ? "strong" : "base"}
                  borderRadius="base"
                  background={isCurrent ? "base" : "subdued"}
                  padding="small"
                  onClick={() => goToStep(st.id)}
                >
                  <s-stack direction="inline" gap="small-100" alignItems="center" justifyContent="space-between">
                    <s-stack direction="inline" gap="small-100" alignItems="center">
                      <s-badge tone={isCurrent ? "info" : "neutral"}>{st.num}</s-badge>
                      <s-text fontWeight={isCurrent ? "bold" : "medium"} fontSize="small">
                        {st.short}
                      </s-text>
                    </s-stack>
                    {isCurrent && <s-text color="subdued" fontSize="small-100">Active</s-text>}
                  </s-stack>
                </s-clickable>
              );
            })}
          </div>

          <div className="wsc-ed-layout">
            <aside>
              <s-section>
                <s-stack direction="block" gap="base">
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <s-text fontWeight="semibold">{activeMeta.title}</s-text>
                    <InfoIconButton text={activeMeta.intro} />
                  </div>

                  {activeStepId === "theme" && (
                    <s-stack direction="block" gap="base">
                      <s-stack direction="block" gap="small-100">
                        <s-text fontWeight="semibold" fontSize="small">
                          1-Click Theme Palettes
                        </s-text>
                        <div className="wsc-ed-preset-grid">
                          {THEME_PRESETS.map((preset) => {
                            const selected =
                              draft.primaryColor === preset.primaryColor &&
                              draft.secondaryColor === preset.secondaryColor &&
                              draft.accentColor === preset.accentColor;
                            return (
                              <s-clickable
                                key={preset.id}
                                border="base"
                                borderWidth={selected ? "base" : "small"}
                                borderColor={selected ? "strong" : "base"}
                                borderRadius="base"
                                background={selected ? "base" : "subdued"}
                                padding="small-200"
                                onClick={() => applyPreset(preset)}
                              >
                                <s-stack direction="block" gap="small-100">
                                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                                    <span className="wsc-ed-swatch-dot" style={{ width: "14px", height: "14px", background: preset.primaryColor }} />
                                    <span className="wsc-ed-swatch-dot" style={{ width: "14px", height: "14px", background: preset.secondaryColor }} />
                                    <span className="wsc-ed-swatch-dot" style={{ width: "14px", height: "14px", background: preset.accentColor }} />
                                    <s-text fontWeight="semibold" fontSize="small-100">{preset.name}</s-text>
                                  </div>
                                  <s-text color="subdued" fontSize="small-200">{preset.tagline}</s-text>
                                </s-stack>
                              </s-clickable>
                            );
                          })}
                        </div>
                      </s-stack>

                      <s-divider />

                      <ColorControl
                        title="Primary Color"
                        hint="Main buttons, active step pills & CTAs"
                        customLabel="Custom primary color"
                        presets={PRIMARY_COLOR_PRESETS}
                        value={draft.primaryColor}
                        onChange={(hex) => updateField("primaryColor", hex)}
                      />

                      <ColorControl
                        title="Secondary Color"
                        hint="Filter boxes, step tracks & soft surfaces"
                        customLabel="Custom secondary color"
                        presets={SECONDARY_COLOR_PRESETS}
                        value={draft.secondaryColor}
                        onChange={(hex) => updateField("secondaryColor", hex)}
                      />

                      <ColorControl
                        title="Accent Color"
                        hint="Cert badges, selected highlights & progress lines"
                        customLabel="Custom accent color"
                        presets={ACCENT_COLOR_PRESETS}
                        value={draft.accentColor}
                        onChange={(hex) => updateField("accentColor", hex)}
                      />

                      <s-box background="subdued" border="base" borderRadius="base" padding="small">
                        <s-stack direction="inline" gap="small-100" alignItems="center" justifyContent="space-between">
                          <s-badge tone="success">Auto Contrast Active</s-badge>
                          <s-text color="subdued" fontSize="small-100">
                            {contrast.primaryTextColor === "#FFFFFF" ? "White" : "Dark"} on Primary ({contrast.primaryContrastRatio}:1) ·{" "}
                            {contrast.secondaryTextColor === "#FFFFFF" ? "White" : "Dark"} on Secondary ({contrast.secondaryContrastRatio}:1)
                          </s-text>
                        </s-stack>
                      </s-box>

                      <s-stack direction="block" gap="small-100">
                        <s-text fontWeight="semibold" fontSize="small">Corner Roundness</s-text>
                        <s-stack direction="inline" gap="small-100">
                          {RADIUS_OPTIONS.map((opt) => (
                            <s-button
                              key={opt.id}
                              variant={draft.radiusPx === opt.px ? "primary" : "secondary"}
                              onClick={() => updateField("radiusPx", opt.px)}
                            >
                              {opt.label} ({opt.px}px)
                            </s-button>
                          ))}
                        </s-stack>
                      </s-stack>
                    </s-stack>
                  )}

                  {activeStepId === "byor" && (
                    <s-stack direction="block" gap="base">
                      <s-choice-list
                        label="Strip layout style"
                        name="stripStyle"
                        values={[draft.stripStyle]}
                        onChange={(e) => {
                          const vals = e.currentTarget?.values;
                          if (Array.isArray(vals) && vals[0]) {
                            updateField("stripStyle", String(vals[0]));
                          }
                        }}
                      >
                        {BYOR_STRIP_STYLES.map((st) => (
                          <s-choice key={st.id} value={st.id} selected={draft.stripStyle === st.id}>
                            {st.id}. {st.name}
                            <s-text slot="details">{st.description}</s-text>
                            {st.id === "2" && <s-badge slot="secondary-content" tone="info">Recommended</s-badge>}
                          </s-choice>
                        ))}
                      </s-choice-list>

                      <s-divider />

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                        <s-checkbox
                          label="Stick bar to top"
                          checked={draft.stickyBar}
                          onChange={(e) =>
                            updateField("stickyBar", Boolean(e.currentTarget?.checked ?? e.target?.checked))
                          }
                        />
                        <s-checkbox
                          label="Show live total"
                          checked={draft.showLiveTotal}
                          onChange={(e) =>
                            updateField("showLiveTotal", Boolean(e.currentTarget?.checked ?? e.target?.checked))
                          }
                        />
                      </div>
                    </s-stack>
                  )}

                  {activeStepId === "listing" && (
                    <s-stack direction="block" gap="base">
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <s-text fontWeight="semibold" fontSize="small">Filter Layout</s-text>
                        <InfoIconButton text="Mobile storefronts automatically collapse filters into the unified Filter Box." />
                      </div>
                      <div className="wsc-ed-wf-grid">
                        <s-clickable
                          border="base"
                          borderWidth={draft.filterLayout === "side" ? "base" : "small"}
                          borderColor={draft.filterLayout === "side" ? "strong" : "base"}
                          borderRadius="base"
                          background={draft.filterLayout === "side" ? "base" : "subdued"}
                          padding="small"
                          onClick={() => updateField("filterLayout", "side")}
                        >
                          <div className="wsc-ed-wf-box">
                            <div style={{ width: "16px", background: "#303030", borderRadius: "2px" }} />
                            <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr", gap: "3px" }}>
                              <div style={{ background: "#e5e7eb", borderRadius: "2px" }} />
                              <div style={{ background: "#e5e7eb", borderRadius: "2px" }} />
                              <div style={{ background: "#e5e7eb", borderRadius: "2px" }} />
                              <div style={{ background: "#e5e7eb", borderRadius: "2px" }} />
                            </div>
                          </div>
                          <s-text fontWeight="semibold" fontSize="small">Side View Filters</s-text>
                        </s-clickable>

                        <s-clickable
                          border="base"
                          borderWidth={draft.filterLayout === "upper" ? "base" : "small"}
                          borderColor={draft.filterLayout === "upper" ? "strong" : "base"}
                          borderRadius="base"
                          background={draft.filterLayout === "upper" ? "base" : "subdued"}
                          padding="small"
                          onClick={() => updateField("filterLayout", "upper")}
                        >
                          <div className="wsc-ed-wf-box is-upper">
                            <div style={{ height: "11px", background: "#303030", borderRadius: "2px" }} />
                            <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "3px" }}>
                              <div style={{ background: "#e5e7eb", borderRadius: "2px" }} />
                              <div style={{ background: "#e5e7eb", borderRadius: "2px" }} />
                              <div style={{ background: "#e5e7eb", borderRadius: "2px" }} />
                            </div>
                          </div>
                          <s-text fontWeight="semibold" fontSize="small">Upper View Filters</s-text>
                        </s-clickable>
                      </div>

                      <s-divider />

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", alignItems: "end" }}>
                        <s-select
                          label="Page Width"
                          value={draft.pageWidth || "1280"}
                          onChange={(e) =>
                            updateField(
                              "pageWidth",
                              normalizePageWidth(e.currentTarget?.value ?? e.target?.value),
                            )
                          }
                        >
                          {PAGE_WIDTH_OPTIONS.map((opt) => (
                            <s-option key={opt.id} value={opt.id}>
                              {opt.label}
                            </s-option>
                          ))}
                        </s-select>

                        <s-checkbox
                          label="Compare button on cards"
                          checked={draft.showCompareOnCards}
                          onChange={(e) =>
                            updateField("showCompareOnCards", Boolean(e.currentTarget?.checked ?? e.target?.checked))
                          }
                        />
                      </div>

                      <s-divider />

                      <details style={{ border: "1px solid #e2e8f0", borderRadius: "10px", padding: "8px 12px", background: "#f8fafc" }}>
                        <summary style={{ cursor: "pointer", fontSize: "13px", fontWeight: 600, color: "#111827" }}>
                          Certificate Lab Logos ({Object.keys(draft.certificateLogos || {}).length})
                        </summary>
                        <div style={{ marginTop: "10px" }}>
                          <CertificateLogosEditor
                            value={draft.certificateLogos}
                            onChange={(next) => updateField("certificateLogos", next)}
                          />
                        </div>
                      </details>
                    </s-stack>
                  )}

                  {activeStepId === "pages" && (
                    <s-stack direction="block" gap="small">
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <s-text fontWeight="semibold" fontSize="small">
                          Default Builder Order (01 &rarr; 02)
                        </s-text>
                        <InfoIconButton text="Start with Diamond (01 Diamond → 02 Setting) or Start with Setting (01 Setting → 02 Diamond)." />
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                        {DEFAULT_START_WITH_OPTIONS.map((opt) => {
                          const isAct = (draft.defaultStartWith || "diamond") === opt.id;
                          const shortLabel = opt.id === "setting" ? "Start with Setting" : "Start with Diamond";
                          return (
                            <s-clickable
                              key={opt.id}
                              border="base"
                              borderWidth={isAct ? "base" : "small"}
                              borderColor={isAct ? "strong" : "base"}
                              borderRadius="base"
                              background={isAct ? "base" : "subdued"}
                              padding="small-200"
                              onClick={() => updateField("defaultStartWith", opt.id)}
                            >
                              <div style={{ textAlign: "center", fontSize: "12.5px", fontWeight: isAct ? 600 : 500, whiteSpace: "nowrap" }}>
                                {shortLabel}
                              </div>
                            </s-clickable>
                          );
                        })}
                      </div>

                      <s-divider />

                      <s-text fontWeight="semibold" fontSize="small">
                        Detail Page Gallery Layout
                      </s-text>
                      <div className="wsc-ed-wf-grid">
                        <s-clickable
                          border="base"
                          borderWidth={(draft.detailGalleryLayout || "side") === "side" ? "base" : "small"}
                          borderColor={(draft.detailGalleryLayout || "side") === "side" ? "strong" : "base"}
                          borderRadius="base"
                          background={(draft.detailGalleryLayout || "side") === "side" ? "base" : "subdued"}
                          padding="small"
                          onClick={() => updateField("detailGalleryLayout", "side")}
                        >
                          <div className="wsc-ed-wf-box">
                            <div style={{ width: "13px", display: "grid", gridTemplateRows: "repeat(4, 1fr)", gap: "2px" }}>
                              <div style={{ background: "#303030", borderRadius: "2px" }} />
                              <div style={{ background: "#cbd5e1", borderRadius: "2px" }} />
                              <div style={{ background: "#cbd5e1", borderRadius: "2px" }} />
                              <div style={{ background: "#cbd5e1", borderRadius: "2px" }} />
                            </div>
                            <div style={{ flex: 1, background: "#e5e7eb", borderRadius: "2px" }} />
                          </div>
                          <s-text fontWeight="semibold" fontSize="small">Side Thumbnails</s-text>
                        </s-clickable>

                        <s-clickable
                          border="base"
                          borderWidth={draft.detailGalleryLayout === "bottom" ? "base" : "small"}
                          borderColor={draft.detailGalleryLayout === "bottom" ? "strong" : "base"}
                          borderRadius="base"
                          background={draft.detailGalleryLayout === "bottom" ? "base" : "subdued"}
                          padding="small"
                          onClick={() => updateField("detailGalleryLayout", "bottom")}
                        >
                          <div className="wsc-ed-wf-box is-upper">
                            <div style={{ flex: 1, background: "#e5e7eb", borderRadius: "2px" }} />
                            <div style={{ height: "9px", display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "2px" }}>
                              <div style={{ background: "#303030", borderRadius: "2px" }} />
                              <div style={{ background: "#cbd5e1", borderRadius: "2px" }} />
                              <div style={{ background: "#cbd5e1", borderRadius: "2px" }} />
                              <div style={{ background: "#cbd5e1", borderRadius: "2px" }} />
                            </div>
                          </div>
                          <s-text fontWeight="semibold" fontSize="small">Bottom Tabs</s-text>
                        </s-clickable>
                      </div>

                      <s-divider />

                      {PAGE_FEATURE_OPTIONS.filter(
                        (opt) =>
                          ![
                            "showRecentActivity",
                            "showDetailExtras",
                            "showReviewSpecsAndPrice",
                            "showReviewTimeline",
                            "showReviewCombos",
                            "showReviewFaq",
                          ].includes(opt.key),
                      ).map((opt) => (
                        <s-switch
                          key={opt.key}
                          label={opt.label}
                          checked={draft[opt.key]}
                          onChange={(e) =>
                            updateField(opt.key, Boolean(e.currentTarget?.checked ?? e.target?.checked))
                          }
                        />
                      ))}

                      {draft.enable3DViewer !== false && (
                        <>
                          <s-divider />
                          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                            <s-select
                              label="Diamond Structure View"
                              value={draft.diamondStructureView || "3d"}
                              onChange={(e) =>
                                updateField(
                                  "diamondStructureView",
                                  normalizeDiamondStructureView(
                                    e.currentTarget?.value ?? e.target?.value,
                                  ),
                                )
                              }
                            >
                              {DIAMOND_STRUCTURE_VIEW_OPTIONS.map((opt) => (
                                <s-option key={opt.id} value={opt.id}>
                                  {opt.label}
                                </s-option>
                              ))}
                            </s-select>

                            {(draft.diamondStructureView || "3d") === "3d" ? (
                              <s-select
                                label="3D Visual Style"
                                value={draft.diamond3dStyle || "crystal"}
                                onChange={(e) =>
                                  updateField(
                                    "diamond3dStyle",
                                    normalizeDiamond3dStyle(
                                      e.currentTarget?.value ?? e.target?.value,
                                    ),
                                  )
                                }
                              >
                                {DIAMOND_3D_STYLE_OPTIONS.map((opt) => (
                                  <s-option key={opt.id} value={opt.id}>
                                    {opt.label}
                                  </s-option>
                                ))}
                              </s-select>
                            ) : (
                              <s-select
                                label="2D Visual Style"
                                value={draft.diamond2dStyle || "blueprint"}
                                onChange={(e) =>
                                  updateField(
                                    "diamond2dStyle",
                                    normalizeDiamond2dStyle(
                                      e.currentTarget?.value ?? e.target?.value,
                                    ),
                                  )
                                }
                              >
                                {DIAMOND_2D_STYLE_OPTIONS.map((opt) => (
                                  <s-option key={opt.id} value={opt.id}>
                                    {opt.label}
                                  </s-option>
                                ))}
                              </s-select>
                            )}
                          </div>
                        </>
                      )}
                    </s-stack>
                  )}

                  <s-divider />

                  {/* Smooth Step Footer Navigation */}
                  <s-stack direction="inline" gap="small" alignItems="center" justifyContent="space-between">
                    {activeMeta.prevId ? (
                      <s-button variant="secondary" onClick={() => goToStep(activeMeta.prevId)}>
                        ← Back
                      </s-button>
                    ) : (
                      <span />
                    )}
                    {activeMeta.nextId ? (
                      <s-button variant="primary" onClick={() => goToStep(activeMeta.nextId)}>
                        {activeMeta.nextLabel}
                      </s-button>
                    ) : (
                      <s-button
                        variant="primary"
                        disabled={changedCount === 0 || isSaving}
                        onClick={saveChanges}
                      >
                        {changedCount > 0 ? "Save All Changes" : "All Changes Saved ✓"}
                      </s-button>
                    )}
                  </s-stack>
                </s-stack>
              </s-section>
            </aside>

            <section className="wsc-ed-sticky">
              <CustomizePreviewPane
                draft={draft}
                storefrontHost={loaderData.storefrontHost}
                previewState={previewState}
                onPreviewStateChange={setPreviewState}
                previewSurface={previewSurface}
                onPreviewSurfaceChange={setPreviewSurface}
                viewport={viewport}
                onViewportChange={setViewport}
              />
            </section>
          </div>
        </s-stack>
      </s-page>
    </>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
