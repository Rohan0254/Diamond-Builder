/* eslint-disable react/prop-types -- internal admin route helpers */
import { useEffect, useRef, useState } from "react";
import { useFetcher, useLoaderData } from "react-router";
import { SaveBar, useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticateAdminOrDiagnose } from "../shopify.server";
import {
  getStoreSetting,
  syncStoreSettingMetafield,
  updateStoreStripStyle,
} from "../data/store-setting.js";
import {
  BYOR_STRIP_STYLES,
  normalizeStripStyle,
  resolveStripStyleInput,
} from "../lib/byor-strips.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const PREVIEW_CSS = `
  .wsc-adm-bar { border: 1px solid #e5e7eb; border-radius: 10px; background: #fff; overflow: hidden; }
  .wsc-adm-grid3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .wsc-adm-cell { padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; border-right: 1px solid #e5e7eb; font-size: 12px; background: #fafafa; }
  .wsc-adm-cell:last-child { border-right: none; }
  .wsc-adm-cell.is-active { background: #fff; box-shadow: inset 0 -2px 0 #1a1a1a; }
  .wsc-adm-badge { width: 22px; height: 22px; border-radius: 6px; display: inline-flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; background: #e5e7eb; color: #374151; flex-shrink: 0; }
  .wsc-adm-badge.is-done { background: #1a1a1a; color: #fff; }
  .wsc-adm-pills { padding: 8px 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 12px; }
  .wsc-adm-track { display: inline-flex; background: #f5f5f5; padding: 3px; border-radius: 999px; border: 1px solid #e5e7eb; gap: 4px; }
  .wsc-adm-pill { padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 500; color: #6b7280; }
  .wsc-adm-pill.is-active { background: #1a1a1a; color: #fff; font-weight: 600; }
  .wsc-adm-pill.is-done { color: #1a1a1a; font-weight: 600; }
  .wsc-adm-slots { padding: 8px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .wsc-adm-slot { border: 1px solid #e5e7eb; border-radius: 8px; padding: 8px 10px; display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11px; }
  .wsc-adm-slot.is-active { border-color: #1a1a1a; }
  .wsc-adm-ed { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; padding: 0 12px; }
  .wsc-adm-ed-col { padding: 10px 0; border-bottom: 2px solid transparent; font-size: 12px; }
  .wsc-adm-ed-col.is-active { border-bottom-color: #1a1a1a; }
  .wsc-adm-ed-col.is-done { border-bottom-color: rgba(26,26,26,0.3); }
  @media (max-width: 720px) { .wsc-adm-grid3, .wsc-adm-slots, .wsc-adm-ed { grid-template-columns: 1fr; } .wsc-adm-cell { border-right: none; border-bottom: 1px solid #e5e7eb; } }
`;

function StripMiniPreview({ styleId, previewState, startWith }) {
  const hasD = previewState !== "empty";
  const hasS = previewState === "complete";
  const total = (hasD ? 6850 : 0) + (hasS ? 1250 : 0);
  const totalLabel = `$${total.toLocaleString("en-US")}`;
  const dText = hasD ? "0.52ct Round · $6,850" : "Select stone";
  const sText = hasS ? "18K Solitaire · $1,250" : "Select band";
  const activeStep = hasD && hasS ? 3 : hasD || (styleId === "5" && startWith === "setting" && !hasS) ? (styleId === "5" && startWith === "setting" && !hasD ? 1 : 2) : 1;

  if (styleId === "2") {
    return (
      <div className="wsc-adm-bar">
        <div className="wsc-adm-pills">
          <div className="wsc-adm-track">
            <span className={`wsc-adm-pill ${activeStep === 1 ? "is-active" : hasD ? "is-done" : ""}`}>
              {hasD ? "✓ 0.52ct Round" : "1. Diamond"}
            </span>
            <span className={`wsc-adm-pill ${activeStep === 2 ? "is-active" : hasS ? "is-done" : ""}`}>
              {hasS ? "✓ 18K White Gold" : "2. Setting"}
            </span>
            <span className={`wsc-adm-pill ${hasD && hasS ? "is-active" : ""}`}>
              3. Complete Ring
            </span>
          </div>
          <span style={{ fontSize: "11px", fontWeight: 700, color: "#1a1a1a" }}>
            Est. Total: {totalLabel}
          </span>
        </div>
      </div>
    );
  }

  if (styleId === "3") {
    return (
      <div className="wsc-adm-bar">
        <div className="wsc-adm-slots">
          <div className={`wsc-adm-slot ${!hasD && activeStep === 1 ? "is-active" : ""}`}>
            <div>
              <strong>1. Diamond</strong>
              <div style={{ color: "#6b7280" }}>{dText}</div>
            </div>
          </div>
          <div className={`wsc-adm-slot ${hasD && !hasS ? "is-active" : ""}`}>
            <div>
              <strong>2. Setting</strong>
              <div style={{ color: "#6b7280" }}>{sText}</div>
            </div>
          </div>
          <div className="wsc-adm-slot" style={{ background: "#fafafa" }}>
            <div>
              <div style={{ color: "#6b7280" }}>3. Review Ring</div>
              <strong>{totalLabel}</strong>
            </div>
            <span style={{ padding: "4px 8px", borderRadius: "6px", background: hasD && hasS ? "#1a1a1a" : "#e5e7eb", color: hasD && hasS ? "#fff" : "#9ca3af", fontWeight: 600 }}>
              Review
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (styleId === "4") {
    return (
      <div className="wsc-adm-bar">
        <div className="wsc-adm-ed">
          <div className={`wsc-adm-ed-col ${activeStep === 1 ? "is-active" : hasD ? "is-done" : ""}`}>
            <strong>01 / Diamond</strong>
            <div style={{ color: "#6b7280", fontSize: "11px" }}>{dText}</div>
          </div>
          <div className={`wsc-adm-ed-col ${activeStep === 2 ? "is-active" : hasS ? "is-done" : ""}`}>
            <strong>02 / Setting</strong>
            <div style={{ color: "#6b7280", fontSize: "11px" }}>{sText}</div>
          </div>
          <div className={`wsc-adm-ed-col ${hasD && hasS ? "is-active" : ""}`}>
            <strong>03 / Complete · {totalLabel}</strong>
            <div style={{ color: "#6b7280", fontSize: "11px" }}>{hasD && hasS ? "Ready to review" : "Final summary"}</div>
          </div>
        </div>
      </div>
    );
  }

  if (styleId === "5") {
    const first = startWith === "setting" ? { label: "1. Setting", done: hasS } : { label: "1. Diamond", done: hasD };
    const second = startWith === "setting" ? { label: "2. Diamond", done: hasD } : { label: "2. Setting", done: hasS };
    return (
      <div className="wsc-adm-bar">
        <div className="wsc-adm-pills">
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", fontSize: "11px" }}>
            <span style={{ fontWeight: 600 }}>{first.done ? `✓ ${first.label}` : first.label}</span>
            <span style={{ color: "#9ca3af" }}>›</span>
            <span style={{ fontWeight: 600 }}>{second.done ? `✓ ${second.label}` : second.label}</span>
            <span style={{ color: "#9ca3af" }}>›</span>
            <span style={{ fontWeight: 700 }}>3. Complete · {totalLabel}</span>
          </div>
          <div className="wsc-adm-track">
            <span className={`wsc-adm-pill ${startWith === "diamond" ? "is-active" : ""}`}>Start w/ Diamond</span>
            <span className={`wsc-adm-pill ${startWith === "setting" ? "is-active" : ""}`}>Start w/ Setting</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wsc-adm-bar">
      <div className="wsc-adm-grid3">
        <div className={`wsc-adm-cell ${!hasD ? "is-active" : ""}`}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span className={`wsc-adm-badge ${hasD ? "is-done" : ""}`}>{hasD ? "✓" : "01"}</span>
            <div><strong>Choose a Diamond</strong><div style={{ color: "#6b7280", fontSize: "11px" }}>{dText}</div></div>
          </div>
        </div>
        <div className={`wsc-adm-cell ${hasD && !hasS ? "is-active" : ""}`}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span className={`wsc-adm-badge ${hasS ? "is-done" : ""}`}>{hasS ? "✓" : "02"}</span>
            <div><strong>Choose a Setting</strong><div style={{ color: "#6b7280", fontSize: "11px" }}>{sText}</div></div>
          </div>
        </div>
        <div className={`wsc-adm-cell ${hasD && hasS ? "is-active" : ""}`}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span className={`wsc-adm-badge ${hasD && hasS ? "is-done" : ""}`}>03</span>
            <div><strong>Complete Ring</strong><div style={{ color: "#6b7280", fontSize: "11px" }}>Total {totalLabel}</div></div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const loader = async ({ request }) => {
  const auth = await authenticateAdminOrDiagnose(request, "customize.loader");
  if (!auth.ok) {
    return json({ authError: auth.error, stripStyle: "1" });
  }
  const setting = await getStoreSetting(auth.context.session.shop);
  return json({
    authError: null,
    stripStyle: normalizeStripStyle(setting?.stripStyle),
  });
};

export const action = async ({ request }) => {
  const auth = await authenticateAdminOrDiagnose(request, "customize.action");
  if (!auth.ok) {
    return json({ ok: false, error: auth.error }, 401);
  }

  const { admin, session } = auth.context;
  const form = await request.formData();
  const nextStyle = normalizeStripStyle(form.get("stripStyle"));

  const saved = await updateStoreStripStyle({
    shop: session.shop,
    stripStyle: nextStyle,
  });

  const metafieldSync = await syncStoreSettingMetafield(admin, saved);
  const chosen = BYOR_STRIP_STYLES.find((s) => s.id === nextStyle);

  if (!metafieldSync.ok) {
    return json({
      ok: true,
      stripStyle: saved.stripStyle,
      warning: `Saved style locally, but storefront sync returned: ${metafieldSync.error}`,
    });
  }

  return json({
    ok: true,
    stripStyle: saved.stripStyle,
    message: `Saved "${chosen?.name || `Style ${nextStyle}`}" to your storefront.`,
  });
};

export default function Customize() {
  const loaderData = useLoaderData();
  const fetcher = useFetcher();
  const shopify = useAppBridge();

  const savedStyle = normalizeStripStyle(
    fetcher.data?.stripStyle ?? loaderData.stripStyle,
  );
  const [selectedStyle, setSelectedStyle] = useState(savedStyle);
  const [previewState, setPreviewState] = useState("diamond");
  const [startWith, setStartWith] = useState("diamond");

  useEffect(() => {
    setSelectedStyle(savedStyle);
  }, [savedStyle]);

  useEffect(() => {
    if (!fetcher.data) return;
    if (fetcher.data.ok && fetcher.data.message) {
      shopify?.toast?.show?.(fetcher.data.message);
    } else if (fetcher.data.error) {
      shopify?.toast?.show?.(fetcher.data.error, { isError: true });
    }
  }, [fetcher.data, shopify]);

  const isSaving = fetcher.state !== "idle";
  const isDirty = selectedStyle !== savedStyle;

  const latestRef = useRef({ selectedStyle, savedStyle, fetcher });
  latestRef.current = { selectedStyle, savedStyle, fetcher };

  useEffect(() => {
    if (typeof shopify?.tools?.register !== "function") return undefined;

    const cleanups = [
      shopify.tools.register("get_builder_ui_state", () => {
        const cur = latestRef.current;
        const active = BYOR_STRIP_STYLES.find((s) => s.id === cur.selectedStyle);
        return {
          ok: true,
          route: "/app/customize",
          activeStripStyleId: cur.selectedStyle,
          savedStripStyleId: cur.savedStyle,
          activeStripStyleName: active?.name || "Architectural 3-Column",
          availableStripStyles: BYOR_STRIP_STYLES.map((s) => ({
            id: s.id,
            name: s.name,
            badge: s.badge,
          })),
        };
      }),
      shopify.tools.register("configure_builder_settings", (input = {}) => {
        const resolved = resolveStripStyleInput(input.stripStyle);
        if (!resolved) {
          return {
            ok: false,
            error: `Specify stripStyle (1-5 or style name). Available: ${BYOR_STRIP_STYLES.map((s) => `${s.id} (${s.name})`).join(", ")}.`,
          };
        }
        setSelectedStyle(resolved);
        const shouldSave = input.saveNow !== false;
        if (shouldSave) {
          latestRef.current.fetcher.submit({ stripStyle: resolved }, { method: "post" });
        }
        const styleObj = BYOR_STRIP_STYLES.find((s) => s.id === resolved);
        return {
          ok: true,
          saved: shouldSave,
          activeStripStyleId: resolved,
          activeStripStyleName: styleObj?.name || resolved,
        };
      }),
    ];

    return () => {
      for (const unsub of cleanups) {
        if (typeof unsub === "function") unsub();
      }
    };
  }, [shopify]);

  const saveStyle = () => {
    fetcher.submit({ stripStyle: selectedStyle }, { method: "post" });
  };

  const discardStyle = () => {
    setSelectedStyle(savedStyle);
  };

  return (
    <>
      <SaveBar id="wsc-customize-save-bar" open={isDirty} discardConfirmation>
        <button
          variant="primary"
          loading={isSaving ? "" : undefined}
          disabled={isSaving}
          onClick={saveStyle}
        />
        <button disabled={isSaving} onClick={discardStyle} />
      </SaveBar>
      <style>{PREVIEW_CSS}</style>

      <s-page heading="Customize BYOR Strip" inlinesize="base">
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

          <s-section heading="BYOR Strip Layout">
            <s-stack direction="block" gap="base">
              <s-text color="subdued">
                Choose one of the 5 Build Your Own Ring top strip layouts below. Once saved, your
                storefront immediately switches to the selected strip design.
              </s-text>

              <s-stack direction="inline" gap="small" alignItems="center">
                <s-text fontWeight="semibold" fontSize="small">
                  Preview State:
                </s-text>
                {[
                  { key: "empty", label: "Empty" },
                  { key: "diamond", label: "Diamond Picked" },
                  { key: "complete", label: "Ring Complete" },
                ].map((opt) => (
                  <s-button
                    key={opt.key}
                    variant={previewState === opt.key ? "primary" : "secondary"}
                    onClick={() => setPreviewState(opt.key)}
                  >
                    {opt.label}
                  </s-button>
                ))}
                {selectedStyle === "5" && (
                  <s-button
                    variant="tertiary"
                    onClick={() =>
                      setStartWith((prev) => (prev === "diamond" ? "setting" : "diamond"))
                    }
                  >
                    Preview Flow: {startWith === "diamond" ? "Diamond First" : "Setting First"}
                  </s-button>
                )}
              </s-stack>

              <s-stack direction="block" gap="small">
                {BYOR_STRIP_STYLES.map((item) => {
                  const isSelected = selectedStyle === item.id;
                  const isLiveSaved = savedStyle === item.id;

                  return (
                    <s-box
                      key={item.id}
                      background={isSelected ? "base" : "subdued"}
                      border="base"
                      borderRadius="base"
                      padding="base"
                    >
                      <s-stack direction="block" gap="small">
                        <s-stack
                          direction="inline"
                          gap="small"
                          alignItems="center"
                          justifyContent="space-between"
                        >
                          <s-stack direction="inline" gap="small" alignItems="center">
                            <s-text fontWeight="bold">
                              {item.id}. {item.name}
                            </s-text>
                            <s-badge tone="neutral">{item.badge}</s-badge>
                            <s-text color="subdued" fontSize="small">
                              {item.heightLabel}
                            </s-text>
                            {isLiveSaved && <s-badge tone="success">Live</s-badge>}
                            {isSelected && !isLiveSaved && (
                              <s-badge tone="info">Unsaved choice</s-badge>
                            )}
                          </s-stack>

                          <s-button
                            variant={isSelected ? "primary" : "secondary"}
                            onClick={() => setSelectedStyle(item.id)}
                          >
                            {isSelected ? "Selected" : "Use This Strip"}
                          </s-button>
                        </s-stack>

                        <s-text color="subdued" fontSize="small">
                          {item.description}
                        </s-text>

                        <StripMiniPreview
                          styleId={item.id}
                          previewState={previewState}
                          startWith={startWith}
                        />
                      </s-stack>
                    </s-box>
                  );
                })}
              </s-stack>
            </s-stack>
          </s-section>
        </s-stack>
      </s-page>
    </>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
