import { normalizeCustomization } from "./storefront-customization.js";
import { STOREFRONT_CATEGORY_OPTIONS } from "./storefront-categories.js";

export const PREVIEW_PATH = "/storefront-preview";
/** Name of the same-origin object the Customize pane shares with its preview iframe. */
export const PREVIEW_BRIDGE_KEY = "__WSC_STOREFRONT_PREVIEW__";

const RING_URL = `${PREVIEW_PATH}?view=ring`;

/** Maps the Customize toolbar surfaces to preview URLs. */
export const PREVIEW_SURFACE_URLS = Object.freeze({
  detail: `${PREVIEW_PATH}?view=detail`,
  review: `${RING_URL}&review=1`,
});

const previewPage = (key) => ({ numericId: key, url: `${PREVIEW_PATH}?view=${key}` });

/** URL of the listing page a shopper would land on: the first visible category that has a page. */
export function getPreviewSurfaceUrl(surface, pages, enabledCategories) {
  if (PREVIEW_SURFACE_URLS[surface]) return PREVIEW_SURFACE_URLS[surface];
  const first = STOREFRONT_CATEGORY_OPTIONS.find(
    ({ key }) => pages?.[key] && enabledCategories?.[key] !== false,
  );
  return (first && pages[first.key].url) || previewPage("natural").url;
}

/** Stand-ins used only when the store has no stones / ring products to preview yet. */
export const SAMPLE_STONES = Object.freeze(
  [
    ["Round", 1.2, "F", "VS1", "Ideal", "GIA", 6850, "6.82 x 6.85 x 4.22", 1.0],
    ["Oval", 1.2, "E", "VS1", "Excellent", "IGI", 7420, "8.10 x 5.80 x 3.58", 1.4],
    ["Emerald", 1.5, "F", "VS1", "Excellent", "GIA", 8960, "7.40 x 5.30 x 3.50", 1.4],
    ["Pear", 1.03, "G", "VS2", "Excellent", "IGI", 6750, "8.20 x 5.40 x 3.35", 1.52],
    ["Cushion", 1.12, "E", "VVS2", "Excellent", "GIA", 7980, "6.10 x 5.90 x 4.00", 1.03],
    ["Princess", 1.25, "F", "VS1", "Excellent", "GCAL", 8450, "5.95 x 5.90 x 4.30", 1.01],
  ].map(([shape, carats, color, clarity, cut, certificate, price, measurement, lwRatio], i) =>
    Object.freeze({
      id: `sample-${i + 1}`,
      stockId: `SAMPLE-${i + 1}`,
      title: `${carats.toFixed(2)}ct ${shape} Diamond`,
      stoneKey: "natural",
      category: "Natural",
      detailMode: "diamond",
      shape,
      carats,
      color,
      clarity,
      cut,
      certificate,
      price,
      measurement,
      lwRatio,
      polish: "Excellent",
      symmetry: "Excellent",
      fluorescence: "None",
      table: 57,
      depth: 61.8,
      image: "",
    }),
  ),
);

const SAMPLE_RING = Object.freeze({
  id: 1,
  title: "Sample Solitaire Setting",
  vendor: "",
  image:
    "data:image/svg+xml," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#f4f4f5"/><circle cx="200" cy="235" r="95" fill="none" stroke="#a8a29e" stroke-width="14"/><path d="M165 95h70l25 30-60 62-60-62z" fill="#e0f2fe" stroke="#64748b" stroke-width="4"/></svg>',
    ),
  variants: [{ id: 1, title: "Default", price: 1250, available: true }],
});

/**
 * Builds the same `window.__WSC_DR_CONFIG__` object `dr-builder.liquid` prints, from the synced
 * store setting plus the unsaved Customize draft. Only links are changed, so that storefront
 * navigation stays inside the preview.
 */
export function buildPreviewConfig({ setting, shop, currency, ringProduct, draft }) {
  const customization = normalizeCustomization(draft, setting?.stripStyle);
  const provisioned = STOREFRONT_CATEGORY_OPTIONS.filter(({ key }) => setting?.pages?.[key]?.url);
  const visible = provisioned.length ? provisioned : STOREFRONT_CATEGORY_OPTIONS;
  const pages = Object.fromEntries(
    [...visible.map(({ key }) => key), "detail"].map((key) => [key, previewPage(key)]),
  );
  const product = ringProduct || SAMPLE_RING;
  const ringCollectionId = setting?.ringCollectionNumericId || "preview";

  return {
    setting: {
      ...setting,
      // Relative API calls: the preview is served by the app itself.
      appUrl: "",
      stripStyle: customization.stripStyle,
      customization,
      pages,
      ringCollectionId: "",
      ringCollectionNumericId: ringCollectionId,
      ringCollectionUrl: RING_URL,
      ringCollections: [],
    },
    shop: shop || "",
    currency: currency || "USD",
    product: {
      ...product,
      url: RING_URL,
      selectedVariantId: product.variants[0]?.id ?? null,
      collectionIds: [ringCollectionId],
      diamondId: "",
      diamondDetailUrl: "",
    },
  };
}
