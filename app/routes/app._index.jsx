import { useEffect, useRef, useState } from "react";
import { useFetcher, useLoaderData, useLocation, useNavigate } from "react-router";
import { SaveBar, useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticateAdminOrDiagnose } from "../shopify.server";
import {
  checkThemeEmbedStatus,
  fetchAllShopifyCollections,
  getStorefrontBaseUrl,
  refreshStoreSettingFromShopify,
  syncStoreSettingMetafield,
  upsertStoreSetting,
} from "../data/store-setting.js";
import {
  DEFAULT_ENABLED_CATEGORIES,
  STOREFRONT_CATEGORY_OPTIONS,
  normalizeEnabledCategories,
} from "../lib/storefront-categories.js";
import {
  BYOR_STRIP_STYLES,
  normalizeStripStyle,
  resolveStripStyleInput,
} from "../lib/byor-strips.js";
import {
  normalizeCustomization,
  normalizeFilterLayout,
  normalizeHexColor,
  normalizeRadiusPx,
} from "../lib/storefront-customization.js";
import { getDiamondSummaryCounts } from "../data/diamonds.js";
import {
  BUILDER_PAGE_DEFS,
  ensureBuilderPages,
  syncBuilderPagesPublishState,
} from "../data/shopify-pages.js";

const CATEGORY_OPTIONS = STOREFRONT_CATEGORY_OPTIONS;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function buildLivePageLinks(setting, storefrontBaseUrl) {
  const stored = setting?.pages || {};
  return BUILDER_PAGE_DEFS.map((def) => {
    const path = stored[def.key]?.url || "";
    const liveUrl =
      path && storefrontBaseUrl ? `${storefrontBaseUrl}${path}` : path;
    return {
      key: def.key,
      liveUrl,
    };
  });
}

function parseEnabledCategoriesForm(raw) {
  if (!raw) return { ...DEFAULT_ENABLED_CATEGORIES };
  try {
    return normalizeEnabledCategories(JSON.parse(String(raw)));
  } catch {
    return { ...DEFAULT_ENABLED_CATEGORIES };
  }
}

export const loader = async ({ request }) => {
  const auth = await authenticateAdminOrDiagnose(request, "dashboard.loader");
  if (!auth.ok) {
    return json({
      authError: auth.error,
      shop: null,
      storefrontBaseUrl: "",
      setting: null,
      collections: [],
      embedStatus: { checked: false, enabled: false, themeName: "" },
      counts: {
        natural: 0,
        lab: 0,
        gemstones: 0,
        colored: 0,
        naturalColored: 0,
        all: 0,
      },
      pages: buildLivePageLinks(null, ""),
    });
  }

  const { admin, session } = auth.context;
  const [setting, collections, embedStatus, counts, storefrontBaseUrl] =
    await Promise.all([
      refreshStoreSettingFromShopify(admin, session.shop),
      fetchAllShopifyCollections(admin),
      checkThemeEmbedStatus(admin),
      getDiamondSummaryCounts(),
      getStorefrontBaseUrl(session.shop),
    ]);

  return json({
    authError: null,
    shop: session.shop,
    storefrontBaseUrl,
    setting,
    collections,
    embedStatus,
    counts,
    pages: buildLivePageLinks(setting, storefrontBaseUrl),
  });
};

export const action = async ({ request }) => {
  const auth = await authenticateAdminOrDiagnose(request, "dashboard.action");
  if (!auth.ok) {
    return json({ ok: false, error: auth.error }, 401);
  }

  const { admin, session } = auth.context;
  const form = await request.formData();
  const intent = String(form.get("intent") || "save");
  const storefrontBaseUrl = await getStorefrontBaseUrl(session.shop);

  if (intent === "check_embed") {
    const embedStatus = await checkThemeEmbedStatus(admin);
    return json({
      ok: true,
      intent,
      embedStatus,
      message: embedStatus.enabled
        ? `Diamond Ring Builder app embed is active on ${embedStatus.themeName || "your live theme"}.`
        : "Diamond Ring Builder app embed is not enabled on your live theme yet.",
    });
  }

  if (intent === "repair_pages") {
    const result = await ensureBuilderPages({
      admin,
      shop: session.shop,
      repair: true,
    });
    if (result.errors.length) {
      return json({ ok: false, error: result.errors.join("; ") }, 502);
    }
    const updated = await refreshStoreSettingFromShopify(admin, session.shop);
    const totalChanged = result.created.length + result.updated.length;
    return json({
      ok: true,
      intent,
      message:
        totalChanged > 0
          ? "Storefront builder pages synced and updated."
          : "All storefront builder pages are live and up to date.",
      setting: updated,
      pages: buildLivePageLinks(updated, storefrontBaseUrl),
    });
  }

  const selectedId = String(form.get("ringCollectionId") || "").trim();
  let extraIdsRaw = [];
  try {
    const rawIds = form.get("ringCollectionIds");
    if (rawIds) {
      const parsed = JSON.parse(String(rawIds));
      if (Array.isArray(parsed)) extraIdsRaw = parsed.map((id) => String(id).trim()).filter(Boolean);
    }
  } catch {
    extraIdsRaw = [];
  }
  const builderEnabled = form.get("builderEnabled") === "true";
  const enabledCategories = parseEnabledCategoriesForm(form.get("enabledCategories"));
  const stripStyleRaw = form.get("stripStyle");
  const stripStyle = stripStyleRaw ? normalizeStripStyle(stripStyleRaw) : undefined;
  let customization;
  try {
    const rawCustom = form.get("customization");
    if (rawCustom) customization = JSON.parse(String(rawCustom));
  } catch {
    customization = undefined;
  }

  const collections = await fetchAllShopifyCollections(admin);
  const byId = new Map(collections.map((c) => [c.id, c]));
  let chosen = selectedId ? byId.get(selectedId) || null : null;

  if (selectedId && !chosen) {
    return json(
      { ok: false, error: "Selected collection was not found in your store." },
      400,
    );
  }

  const chosenList = extraIdsRaw
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((c) => ({ ...c, isPrimary: chosen ? c.id === chosen.id : false }));

  // Guarantee at least one primary collection whenever any collection is selected
  if (!chosen && chosenList.length > 0) {
    chosen = chosenList[0];
    chosenList[0] = { ...chosenList[0], isPrimary: true };
  }
  if (chosen && !chosenList.some((c) => c.id === chosen.id)) {
    chosenList.unshift({ ...chosen, isPrimary: true });
  }

  const saved = await upsertStoreSetting({
    shop: session.shop,
    ringCollection: chosen,
    ringCollections: chosenList,
    builderEnabled,
    enabledCategories,
    stripStyle,
    customization,
  });

  const [metafieldSync] = await Promise.all([
    syncStoreSettingMetafield(admin, saved),
    syncBuilderPagesPublishState({
      admin,
      pages: saved.pages,
      enabledCategories,
    }),
  ]);
  if (!metafieldSync.ok) {
    return json({
      ok: true,
      intent,
      warning: `Settings saved, but storefront sync returned: ${metafieldSync.error}`,
      setting: saved,
      pages: buildLivePageLinks(saved, storefrontBaseUrl),
    });
  }

  return json({
    ok: true,
    intent,
    message: chosen
      ? `Saved "${chosen.title}" and storefront visibility settings.`
      : "Storefront builder settings saved.",
    setting: saved,
    pages: buildLivePageLinks(saved, storefrontBaseUrl),
  });
};

export default function Dashboard() {
  const loaderData = useLoaderData();
  const fetcher = useFetcher();
  const location = useLocation();
  const navigate = useNavigate();
  const shopify = useAppBridge();

  const step1Ref = useRef(null);
  const step2Ref = useRef(null);

  const setting = fetcher.data?.setting ?? loaderData.setting;
  const pages = fetcher.data?.pages ?? loaderData.pages;
  const embedStatus = fetcher.data?.embedStatus ?? loaderData.embedStatus;
  const { authError, shop, storefrontBaseUrl, collections, counts } = loaderData;

  const extractInitialCollectionIds = (s) => {
    const ids = Array.isArray(s?.ringCollections)
      ? s.ringCollections.map((c) => c.id).filter(Boolean)
      : [];
    if (s?.ringCollectionId && !ids.includes(s.ringCollectionId)) {
      ids.unshift(s.ringCollectionId);
    }
    return ids;
  };

  const [selectedId, setSelectedId] = useState(setting?.ringCollectionId || "");
  const [selectedCollectionIds, setSelectedCollectionIds] = useState(() =>
    extractInitialCollectionIds(setting),
  );
  const [builderEnabled, setBuilderEnabled] = useState(
    setting?.builderEnabled ?? true,
  );
  const [enabledCategories, setEnabledCategories] = useState(() =>
    normalizeEnabledCategories(setting?.enabledCategories),
  );
  const [stripStyle, setStripStyle] = useState(() =>
    normalizeStripStyle(setting?.stripStyle),
  );
  const [customization, setCustomization] = useState(() =>
    normalizeCustomization(setting?.customization, setting?.stripStyle),
  );
  const [sidekickNotice, setSidekickNotice] = useState("");

  useEffect(() => {
    if (setting) {
      setSelectedId(setting.ringCollectionId || "");
      setSelectedCollectionIds(extractInitialCollectionIds(setting));
      setBuilderEnabled(Boolean(setting.builderEnabled));
      setEnabledCategories(normalizeEnabledCategories(setting.enabledCategories));
      setStripStyle(normalizeStripStyle(setting.stripStyle));
      setCustomization(normalizeCustomization(setting.customization, setting.stripStyle));
    }
  }, [setting]);

  useEffect(() => {
    if (!fetcher.data) return;
    if (fetcher.data.ok && fetcher.data.message) {
      shopify?.toast?.show?.(fetcher.data.message);
    } else if (fetcher.data.error) {
      shopify?.toast?.show?.(fetcher.data.error, { isError: true });
    }
  }, [fetcher.data, shopify]);

  // Keep latest form & collection values accessible inside Sidekick tool callbacks
  const latestRef = useRef({
    selectedId,
    selectedCollectionIds,
    builderEnabled,
    enabledCategories,
    stripStyle,
    customization,
    collections,
    fetcher,
    navigate,
  });
  latestRef.current = {
    selectedId,
    selectedCollectionIds,
    builderEnabled,
    enabledCategories,
    stripStyle,
    customization,
    collections,
    fetcher,
    navigate,
  };

  // Support direct navigation from Sidekick intents (?step=embed or ?step=collection or ?step=customize)
  useEffect(() => {
    const step = new URLSearchParams(location.search).get("step");
    if (step === "embed" && step1Ref.current) {
      step1Ref.current.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (step === "collection" && step2Ref.current) {
      step2Ref.current.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (step === "customize") {
      navigate("/app/customize");
    }
  }, [location.search, navigate]);

  // Listen for Shopify App Bridge Intents & register interactive Sidekick tools immediately
  useEffect(() => {
    const cleanups = [];

    if (typeof shopify?.intents?.register === "function") {
      cleanups.push(
        shopify.intents.register((intent) => {
          const step = String(intent?.value?.step || intent?.action || "").toLowerCase();
          if (step.includes("custom") || step.includes("strip")) {
            latestRef.current.navigate("/app/customize");
          } else if (step.includes("embed")) {
            step1Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          } else {
            step2Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }),
      );
    }

    if (typeof shopify?.tools?.register === "function") {
      cleanups.push(
        shopify.tools.register("get_builder_ui_state", () => {
          const cur = latestRef.current;
          const activeCol = cur.collections.find((c) => c.id === cur.selectedId);
          const additionalTitles = cur.collections
            .filter((c) => cur.selectedCollectionIds.includes(c.id) && c.id !== cur.selectedId)
            .map((c) => c.title);
          const activeStrip = BYOR_STRIP_STYLES.find((s) => s.id === cur.stripStyle);
          return {
            ok: true,
            ringCollectionTitle: activeCol?.title || null,
            additionalCollectionTitles: additionalTitles,
            builderEnabled: cur.builderEnabled,
            visibleCategories: cur.enabledCategories,
            activeStripStyleId: cur.stripStyle,
            activeStripStyleName: activeStrip?.name || "Architectural 3-Column",
            customization: cur.customization,
            availableStripStyles: BYOR_STRIP_STYLES.map((s) => ({
              id: s.id,
              name: s.name,
              badge: s.badge,
            })),
            availableCollections: cur.collections.map((c) => ({
              title: c.title,
              productsCount: c.productsCount,
            })),
          };
        }),
      );

      const handleSidekickConfigure = (input = {}) => {
          const cur = latestRef.current;
          if (input.openCustomize === true) {
            cur.navigate("/app/customize");
            return { ok: true, navigatedTo: "/app/customize" };
          }

          let nextId = cur.selectedId;
          let nextCollectionIds = [...cur.selectedCollectionIds];
          let nextBuilderEnabled = cur.builderEnabled;
          let nextStripStyle = cur.stripStyle;
          const customPatch = {};
          const catInput =
            input.categories && typeof input.categories === "object"
              ? input.categories
              : input;

          const nextCategories = { ...cur.enabledCategories };
          const changedLabels = [];

          for (const opt of CATEGORY_OPTIONS) {
            if (typeof catInput[opt.key] === "boolean") {
              nextCategories[opt.key] = catInput[opt.key];
              changedLabels.push(
                `${opt.label}: ${catInput[opt.key] ? "Visible" : "Hidden"}`,
              );
            }
          }

          if (typeof input.builderEnabled === "boolean") {
            nextBuilderEnabled = input.builderEnabled;
            changedLabels.push(
              `Storefront Builder: ${input.builderEnabled ? "Enabled" : "Paused"}`,
            );
          }

          if (typeof input.ringCollectionTitle === "string" && input.ringCollectionTitle.trim()) {
            const needle = input.ringCollectionTitle.trim().toLowerCase();
            const matched =
              cur.collections.find((c) => c.title.toLowerCase() === needle) ||
              cur.collections.find((c) => c.title.toLowerCase().includes(needle));
            if (!matched) {
              return {
                ok: false,
                error: `Collection "${input.ringCollectionTitle}" was not found. Available: ${cur.collections.map((c) => c.title).join(", ") || "none"}.`,
              };
            }
            nextId = matched.id;
            if (!nextCollectionIds.includes(matched.id)) {
              nextCollectionIds = [matched.id, ...nextCollectionIds];
            }
            changedLabels.push(`Primary Ring Collection: ${matched.title}`);
          }

          if (Array.isArray(input.additionalCollectionTitles)) {
            const matchedExtras = [];
            for (const rawTitle of input.additionalCollectionTitles) {
              const needle = String(rawTitle || "").trim().toLowerCase();
              if (!needle) continue;
              const matched =
                cur.collections.find((c) => c.title.toLowerCase() === needle) ||
                cur.collections.find((c) => c.title.toLowerCase().includes(needle));
              if (matched && !matchedExtras.includes(matched.id)) {
                matchedExtras.push(matched.id);
              }
            }
            nextCollectionIds = nextId
              ? [nextId, ...matchedExtras.filter((id) => id !== nextId)]
              : matchedExtras;
            if (!nextId && nextCollectionIds.length > 0) {
              nextId = nextCollectionIds[0];
            }
            changedLabels.push(`BYOR Collections: ${nextCollectionIds.length}`);
          }

          if (input.stripStyle !== undefined && input.stripStyle !== null && String(input.stripStyle).trim()) {
            const resolved = resolveStripStyleInput(input.stripStyle);
            if (!resolved) {
              return {
                ok: false,
                error: `Strip style "${input.stripStyle}" not recognized. Available: ${BYOR_STRIP_STYLES.map((s) => `${s.id} (${s.name})`).join(", ")}.`,
              };
            }
            nextStripStyle = resolved;
            customPatch.stripStyle = resolved;
            const styleInfo = BYOR_STRIP_STYLES.find((s) => s.id === resolved);
            changedLabels.push(`BYOR Strip: ${styleInfo?.name || resolved}`);
          }

          if (input.primaryColor) {
            customPatch.primaryColor = normalizeHexColor(input.primaryColor, cur.customization.primaryColor);
            changedLabels.push(`Primary Color: ${customPatch.primaryColor}`);
          }
          if (input.secondaryColor) {
            customPatch.secondaryColor = normalizeHexColor(input.secondaryColor, cur.customization.secondaryColor);
            changedLabels.push(`Secondary Color: ${customPatch.secondaryColor}`);
          }
          if (input.accentColor) {
            customPatch.accentColor = normalizeHexColor(input.accentColor, cur.customization.accentColor);
            changedLabels.push(`Accent Color: ${customPatch.accentColor}`);
          }
          if (input.radiusPx !== undefined) {
            customPatch.radiusPx = normalizeRadiusPx(input.radiusPx);
            changedLabels.push(`Radius: ${customPatch.radiusPx}px`);
          }
          if (input.filterLayout !== undefined) {
            customPatch.filterLayout = normalizeFilterLayout(input.filterLayout);
            changedLabels.push(`Filter Layout: ${customPatch.filterLayout}`);
          }
          for (const boolKey of [
            "stickyBar",
            "showLiveTotal",
            "showCompareOnCards",
            "enable3DViewer",
            "enableEngraving",
            "showVerifiedReviews",
          ]) {
            if (typeof input[boolKey] === "boolean") {
              customPatch[boolKey] = input[boolKey];
              changedLabels.push(`${boolKey}: ${input[boolKey] ? "On" : "Off"}`);
            }
          }

          const nextCustom = normalizeCustomization(
            { ...cur.customization, ...customPatch },
            nextStripStyle,
          );

          setSelectedId(nextId);
          setSelectedCollectionIds(nextCollectionIds);
          setBuilderEnabled(nextBuilderEnabled);
          setEnabledCategories(nextCategories);
          setStripStyle(nextCustom.stripStyle);
          setCustomization(nextCustom);
          step2Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });

          const shouldSave = input.saveNow !== false;
          if (shouldSave) {
            cur.fetcher.submit(
              {
                intent: "save",
                ringCollectionId: nextId,
                ringCollectionIds: JSON.stringify(nextCollectionIds),
                builderEnabled: String(nextBuilderEnabled),
                enabledCategories: JSON.stringify(nextCategories),
                stripStyle: nextCustom.stripStyle,
                customization: JSON.stringify(nextCustom),
              },
              { method: "post" },
            );
            setSidekickNotice(
              changedLabels.length
                ? `Updated via Sidekick and saved to storefront: ${changedLabels.join(" · ")}`
                : "Saved current settings via Sidekick.",
            );
          } else {
            setSidekickNotice(
              changedLabels.length
                ? `Draft updated via Sidekick (${changedLabels.join(" · ")}). Click Save in the contextual bar above to publish.`
                : "Draft ready — click Save in the contextual bar above to publish.",
            );
          }

          const selectedCollection = cur.collections.find((c) => c.id === nextId);
          const selectedStyleObj = BYOR_STRIP_STYLES.find((s) => s.id === nextCustom.stripStyle);
          return {
            ok: true,
            saved: shouldSave,
            ringCollectionTitle: selectedCollection?.title || null,
            builderEnabled: nextBuilderEnabled,
            visibleCategories: nextCategories,
            activeStripStyleId: nextCustom.stripStyle,
            activeStripStyleName: selectedStyleObj?.name || nextCustom.stripStyle,
            customization: nextCustom,
            summary: changedLabels.join(", "),
          };
      };

      cleanups.push(
        shopify.tools.register("configure_builder_settings", handleSidekickConfigure),
        shopify.tools.register("customize_storefront_ui", handleSidekickConfigure),
      );
    }

    return () => {
      for (const unsub of cleanups) {
        if (typeof unsub === "function") unsub();
      }
    };
  }, [shopify]);

  const activeIntent =
    fetcher.state !== "idle" ? fetcher.formData?.get("intent") : null;
  const isCheckingEmbed = activeIntent === "check_embed";
  const isSaving = activeIntent === "save";
  const isRepairing = activeIntent === "repair_pages";

  const hasCollection = Boolean(setting?.ringCollectionTitle);
  const setupReady = Boolean(
    embedStatus?.enabled && hasCollection && setting?.builderEnabled,
  );
  const ringCollectionLiveUrl =
    setting?.ringCollectionUrl && storefrontBaseUrl
      ? `${storefrontBaseUrl}${setting.ringCollectionUrl}`
      : "";
  const themeEditorUrl = shop
    ? `https://${shop}/admin/themes/current/editor?context=apps`
    : "";

  const savedRingId = setting?.ringCollectionId || "";
  const savedRingIds = extractInitialCollectionIds(setting);
  const savedBuilderEnabled = Boolean(setting?.builderEnabled ?? true);
  const savedCategories = normalizeEnabledCategories(setting?.enabledCategories);
  const savedStripStyle = normalizeStripStyle(setting?.stripStyle);

  const normalizedDraftIds = [...new Set(selectedCollectionIds)].sort().join(",");
  const normalizedSavedIds = [...new Set(savedRingIds)].sort().join(",");

  const isDirty = Boolean(
    setting &&
      (selectedId !== savedRingId ||
        normalizedDraftIds !== normalizedSavedIds ||
        Boolean(builderEnabled) !== savedBuilderEnabled ||
        stripStyle !== savedStripStyle ||
        enabledCategories.natural !== savedCategories.natural ||
        enabledCategories.lab !== savedCategories.lab ||
        enabledCategories.gemstones !== savedCategories.gemstones ||
        enabledCategories.colored !== savedCategories.colored ||
        enabledCategories.naturalColored !== savedCategories.naturalColored),
  );

  const checkEmbed = () => {
    fetcher.submit({ intent: "check_embed" }, { method: "post" });
  };

  const saveSettings = () => {
    setSidekickNotice("");
    const idsToSave = selectedId && !selectedCollectionIds.includes(selectedId)
      ? [selectedId, ...selectedCollectionIds]
      : selectedCollectionIds;
    fetcher.submit(
      {
        intent: "save",
        ringCollectionId: selectedId,
        ringCollectionIds: JSON.stringify(idsToSave),
        builderEnabled: String(builderEnabled),
        enabledCategories: JSON.stringify(enabledCategories),
        stripStyle,
      },
      { method: "post" },
    );
  };

  const discardSettings = () => {
    setSelectedId(savedRingId);
    setSelectedCollectionIds(savedRingIds);
    setBuilderEnabled(savedBuilderEnabled);
    setEnabledCategories(savedCategories);
    setStripStyle(savedStripStyle);
    setSidekickNotice("");
  };

  const repairPages = () => {
    fetcher.submit({ intent: "repair_pages" }, { method: "post" });
  };

  const inventoryCards = [
    { label: "Total Diamonds", value: counts.all },
    { label: "Natural", value: counts.natural },
    { label: "Lab Grown", value: counts.lab },
    { label: "Gemstones", value: counts.gemstones },
    { label: "Colored", value: counts.colored },
    { label: "Natural Colored", value: counts.naturalColored || 0 },
  ];

  return (
    <>
      <SaveBar id="wsc-settings-save-bar" open={isDirty} discardConfirmation>
        <button
          variant="primary"
          loading={isSaving ? "" : undefined}
          disabled={isSaving}
          onClick={saveSettings}
        />
        <button disabled={isSaving} onClick={discardSettings} />
      </SaveBar>
      <s-page heading="Dashboard" inlinesize="base">
      <s-stack direction="block" gap="base">
        {authError && (
          <s-banner tone="critical" heading="Authentication issue">
            {authError}
          </s-banner>
        )}

        {fetcher.data?.error && (
          <s-banner tone="critical" heading="Action failed">
            {fetcher.data.error}
          </s-banner>
        )}

        {fetcher.data?.warning && (
          <s-banner tone="warning" heading="Partial sync">
            {fetcher.data.warning}
          </s-banner>
        )}

        {sidekickNotice && (
          <s-banner
            tone="info"
            heading="Sidekick customization"
            dismissible
            onDismiss={() => setSidekickNotice("")}
          >
            {sidekickNotice}
          </s-banner>
        )}

        {!authError && (
          <s-banner
            tone={setupReady ? "success" : "info"}
            heading={
              setupReady
                ? "Diamond Ring Builder is live on your storefront"
                : !embedStatus?.enabled
                  ? "Step 1 of 2: Enable the Theme App Embed to start"
                  : !hasCollection
                    ? "Step 2 of 2: Select your Ring Collection to finish onboarding"
                    : "Storefront builder is paused"
            }
          >
            <s-text>
              {setupReady
                ? `Connected to ${setting.ringCollectionTitle} with ${counts.all.toLocaleString()} active stones.`
                : !embedStatus?.enabled
                  ? "Turn on the Diamond Ring Builder embed in your live theme, then verify status below."
                  : !hasCollection
                    ? "Choose the Shopify collection containing your ring settings below."
                    : "Turn on the Build Your Own Ring toggle in Step 2 whenever you are ready to show it to shoppers."}
            </s-text>
          </s-banner>
        )}

        <div ref={step1Ref}>
          <s-section heading="Step 1: Enable Theme App Embed">
            <s-stack direction="block" gap="small">
              <s-stack direction="inline" gap="small" alignItems="center">
                <s-badge tone={embedStatus?.enabled ? "success" : "warning"}>
                  {embedStatus?.enabled
                    ? `Enabled${embedStatus?.themeName ? ` · ${embedStatus.themeName}` : ""}`
                    : embedStatus?.checked
                      ? `Not enabled${embedStatus?.themeName ? ` · ${embedStatus.themeName}` : ""}`
                      : "Status unavailable"}
                </s-badge>
              </s-stack>

              <s-text color="subdued">
                Open your Shopify Theme Customizer, go to App Embeds, turn on{" "}
                <strong>Diamond Ring Builder</strong>, click Save in the theme editor, then
                click Check Embed Status here.
              </s-text>

              <s-stack direction="inline" gap="small">
                {themeEditorUrl && (
                  <s-button
                    variant={embedStatus?.enabled ? "secondary" : "primary"}
                    href={themeEditorUrl}
                    target="_blank"
                  >
                    Open Theme App Embeds
                  </s-button>
                )}
                <s-button
                  variant="secondary"
                  loading={isCheckingEmbed}
                  disabled={isCheckingEmbed}
                  onClick={checkEmbed}
                >
                  {isCheckingEmbed ? "Checking…" : "Check Embed Status"}
                </s-button>
              </s-stack>
            </s-stack>
          </s-section>
        </div>

        <div ref={step2Ref}>
          <s-section heading="Step 2: Ring Collection & Storefront Visibility">
            <s-stack direction="block" gap="base">
              <s-grid
                gridTemplateColumns="repeat(auto-fit, minmax(280px, 1fr))"
                gap="base"
              >
                <s-select
                  label="Primary Ring Collection"
                  name="ringCollectionId"
                  value={selectedId}
                  details='Destination when shoppers click "02 Choose a Setting" on the BYOR strip.'
                  onChange={(e) => {
                    const nextId = e.currentTarget?.value ?? e.target?.value ?? "";
                    setSelectedId(nextId);
                    if (nextId) {
                      setSelectedCollectionIds((prev) =>
                        prev.includes(nextId) ? prev : [nextId, ...prev],
                      );
                    }
                  }}
                >
                  <s-option value="" selected={!selectedId}>
                    Select a primary ring collection…
                  </s-option>
                  {collections.map((col) => (
                    <s-option
                      key={col.id}
                      value={col.id}
                      selected={selectedId === col.id}
                    >
                      {col.title} ({col.productsCount} products)
                    </s-option>
                  ))}
                </s-select>

                {collections.length > 1 && (
                  <s-select
                    label="Additional BYOR Strip Collections"
                    value=""
                    details="Add extra collections where the BYOR strip should also appear."
                    onChange={(e) => {
                      const addId = e.currentTarget?.value ?? e.target?.value ?? "";
                      if (!addId) return;
                      if (!selectedId) setSelectedId(addId);
                      setSelectedCollectionIds((prev) =>
                        prev.includes(addId) ? prev : [...prev, addId],
                      );
                    }}
                  >
                    <s-option value="">Add an additional collection…</s-option>
                    {collections
                      .filter(
                        (col) =>
                          col.id !== selectedId &&
                          !selectedCollectionIds.includes(col.id),
                      )
                      .map((col) => (
                        <s-option key={col.id} value={col.id}>
                          {col.title} ({col.productsCount} products)
                        </s-option>
                      ))}
                  </s-select>
                )}
              </s-grid>

              {selectedCollectionIds.length > 0 && (
                <s-box
                  padding="small"
                  background="subdued"
                  borderRadius="base"
                  borderWidth="small"
                  borderColor="base"
                >
                  <s-stack direction="block" gap="small-100">
                    <s-stack
                      direction="inline"
                      justifyContent="space-between"
                      alignItems="center"
                    >
                      <s-text fontSize="small" fontWeight="semibold" color="subdued">
                        Active BYOR Strip Collections ({selectedCollectionIds.length})
                      </s-text>
                      {selectedCollectionIds.some((id) => id !== selectedId) && (
                        <s-button
                          size="slim"
                          variant="tertiary"
                          onClick={() =>
                            setSelectedCollectionIds(selectedId ? [selectedId] : [])
                          }
                        >
                          Clear additional
                        </s-button>
                      )}
                    </s-stack>
                    <s-stack direction="inline" gap="small-100" alignItems="center">
                      {collections
                        .filter(
                          (col) =>
                            col.id === selectedId ||
                            selectedCollectionIds.includes(col.id),
                        )
                        .map((col) => {
                          const isPrimary = col.id === selectedId;
                          return isPrimary ? (
                            <s-badge key={col.id} tone="info">
                              {col.title} · Primary
                            </s-badge>
                          ) : (
                            <s-button
                              key={col.id}
                              size="slim"
                              variant="secondary"
                              onClick={() =>
                                setSelectedCollectionIds((prev) =>
                                  prev.filter((id) => id !== col.id),
                                )
                              }
                            >
                              {col.title} ×
                            </s-button>
                          );
                        })}
                    </s-stack>
                  </s-stack>
                </s-box>
              )}

              <s-switch
                label="Enable Build Your Own Ring on storefront"
                checked={builderEnabled}
                onChange={(e) =>
                  setBuilderEnabled(
                    Boolean(e.currentTarget?.checked ?? e.target?.checked),
                  )
                }
              />

              <s-stack direction="block" gap="small-100">
                <s-text fontWeight="semibold">
                  Visible Diamond Categories on Storefront
                </s-text>
                <s-text color="subdued" fontSize="small">
                  Uncheck any category to hide it from your storefront builder strip, popups, and listing pages.
                </s-text>
                <s-grid
                  gridTemplateColumns="repeat(auto-fit, minmax(220px, 1fr))"
                  gap="small"
                >
                  {CATEGORY_OPTIONS.map((cat) => {
                    const pageItem = pages.find((p) => p.key === cat.key);
                    return (
                      <s-box
                        key={cat.key}
                        background="subdued"
                        border="base"
                        borderRadius="base"
                        padding="small"
                      >
                        <s-stack
                          direction="inline"
                          gap="small"
                          alignItems="center"
                          justifyContent="space-between"
                        >
                          <s-checkbox
                            label={cat.label}
                            checked={enabledCategories[cat.key]}
                            onChange={(e) => {
                              const checked = Boolean(
                                e.currentTarget?.checked ?? e.target?.checked,
                              );
                              setEnabledCategories((prev) => ({
                                ...prev,
                                [cat.key]: checked,
                              }));
                            }}
                          />
                          {pageItem?.liveUrl && (
                            <s-link href={pageItem.liveUrl} target="_blank">
                              ↗
                            </s-link>
                          )}
                        </s-stack>
                      </s-box>
                    );
                  })}
                </s-grid>
              </s-stack>

              {ringCollectionLiveUrl && (
                <s-stack direction="inline" gap="small" alignItems="center">
                  <s-text color="subdued" fontSize="small">
                    Active storefront collection:
                  </s-text>
                  <s-link href={ringCollectionLiveUrl} target="_blank">
                    View Ring Collection ↗
                  </s-link>
                </s-stack>
              )}
            </s-stack>
          </s-section>
        </div>

        <s-section heading="Diamond Inventory">
          <s-grid
            gridTemplateColumns="repeat(auto-fit, minmax(150px, 1fr))"
            gap="small"
          >
            {inventoryCards.map((item) => (
              <s-box
                key={item.label}
                background="subdued"
                border="base"
                borderRadius="base"
                padding="small"
              >
                <s-stack direction="block" gap="small-100">
                  <s-text color="subdued" fontSize="small">
                    {item.label}
                  </s-text>
                  <s-text fontWeight="bold" fontSize="large">
                    {item.value.toLocaleString()}
                  </s-text>
                </s-stack>
              </s-box>
            ))}
          </s-grid>
        </s-section>

        <s-section heading="Live Storefront Pages">
          <s-stack direction="block" gap="base">
            <s-text color="subdued">
              Direct storefront links for your Diamond Builder experience.
            </s-text>

            <s-grid gridTemplateColumns="repeat(auto-fit, minmax(220px, 1fr))" gap="small">
              {pages.map((p) => {
                const isHidden =
                  p.key !== "detail" && enabledCategories[p.key] === false;
                const pageMeta = {
                  natural: { label: "Natural Diamonds" },
                  lab: { label: "Lab Grown Diamonds" },
                  gemstones: { label: "Gemstones" },
                  colored: { label: "Colored Diamonds" },
                  naturalColored: { label: "Natural Colored Diamonds" },
                  detail: { label: "Diamond Details" },
                }[p.key] || { label: p.title || p.key };
                return (
                  <s-box
                    key={p.key}
                    background="subdued"
                    border="base"
                    borderRadius="base"
                    padding="small"
                  >
                    <s-stack
                      direction="inline"
                      gap="small"
                      alignItems="center"
                      justifyContent="space-between"
                    >
                      <s-stack direction="inline" gap="small" alignItems="center">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M6 3h12l4 6-10 12L2 9l4-6Z" />
                          <path d="M2 9h20" />
                        </svg>
                        {p.liveUrl ? (
                          <s-link href={p.liveUrl} target="_blank">
                            {pageMeta.label} ↗
                          </s-link>
                        ) : (
                          <s-text color="subdued">{pageMeta.label} (Pending)</s-text>
                        )}
                      </s-stack>
                      {isHidden && <s-badge tone="neutral">Hidden</s-badge>}
                    </s-stack>
                  </s-box>
                );
              })}
            </s-grid>

            <s-stack direction="inline" gap="small">
              <s-button
                variant="secondary"
                loading={isRepairing}
                disabled={isRepairing}
                onClick={repairPages}
              >
                {isRepairing ? "Syncing pages…" : "Sync Storefront Pages"}
              </s-button>
            </s-stack>
          </s-stack>
        </s-section>
      </s-stack>
    </s-page>
    </>
  );
}

export const headers = (headersArgs) => boundary.headers(headersArgs);
