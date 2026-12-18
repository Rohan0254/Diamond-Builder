import { normalizeStripStyle, resolveStripStyleInput } from "./byor-strips.js";

export const PRIMARY_COLOR_PRESETS = Object.freeze([
  { id: "obsidian", name: "Obsidian", hex: "#1A1A1A" },
  { id: "midnight", name: "Midnight", hex: "#0F172A" },
  { id: "forest", name: "Forest", hex: "#14532D" },
  { id: "espresso", name: "Espresso", hex: "#3F2E26" },
]);

export const SECONDARY_COLOR_PRESETS = Object.freeze([
  { id: "stone", name: "Stone Mist", hex: "#F5F5F5" },
  { id: "cream", name: "Warm Cream", hex: "#FAF7F2" },
  { id: "slate", name: "Slate Tint", hex: "#F1F5F9" },
  { id: "charcoal", name: "Deep Slate", hex: "#1E293B" },
]);

export const ACCENT_COLOR_PRESETS = Object.freeze([
  { id: "champagne", name: "Champagne", hex: "#B45309" },
  { id: "sapphire", name: "Sapphire", hex: "#1D4ED8" },
  { id: "emerald", name: "Emerald", hex: "#047857" },
  { id: "garnet", name: "Rose Garnet", hex: "#9F1239" },
]);

export const THEME_PRESETS = Object.freeze([
  {
    id: "obsidian-noir",
    name: "Classic Noir",
    tagline: "Crisp gallery black & warm gold",
    primaryColor: "#1A1A1A",
    secondaryColor: "#F5F5F5",
    accentColor: "#B45309",
    radiusPx: 10,
  },
  {
    id: "royal-midnight",
    name: "Royal Midnight",
    tagline: "Deep navy with sapphire accents",
    primaryColor: "#0F172A",
    secondaryColor: "#F1F5F9",
    accentColor: "#1D4ED8",
    radiusPx: 10,
  },
  {
    id: "botanical-emerald",
    name: "Botanical Luxe",
    tagline: "Soft curves with emerald highlights",
    primaryColor: "#14532D",
    secondaryColor: "#F4F7F5",
    accentColor: "#047857",
    radiusPx: 16,
  },
  {
    id: "dark-atelier",
    name: "Evening Atelier",
    tagline: "Moody dark panels with ivory contrast",
    primaryColor: "#F8FAFC",
    secondaryColor: "#1E293B",
    accentColor: "#B45309",
    radiusPx: 4,
  },
]);

export const RADIUS_OPTIONS = Object.freeze([
  { id: "sharp", label: "Sharp", px: 4 },
  { id: "rounded", label: "Rounded", px: 10 },
  { id: "soft", label: "Soft", px: 16 },
]);

export const FILTER_LAYOUT_OPTIONS = Object.freeze(["upper", "side"]);

export const DEFAULT_START_WITH_OPTIONS = Object.freeze([
  { id: "diamond", label: "Start with Diamond (01 Diamond → 02 Setting)" },
  { id: "setting", label: "Start with Setting (01 Setting → 02 Diamond)" },
]);

export const PAGE_FEATURE_OPTIONS = Object.freeze([
  {
    key: "enable3DViewer",
    label: "Enable 3D Diamond Structure Viewer",
    description: "Interactive 360° CAD media preview on diamond detail pages.",
  },
  {
    key: "enableEngraving",
    label: "Enable Complimentary Engraving",
    description: "Adds an optional inner-band engraving field on ring review.",
  },
  {
    key: "showVerifiedReviews",
    label: "Show Verified Customer Reviews",
    description: "Displays verified custom ring reviews before checkout.",
  },
  {
    key: "showSimilarDiamonds",
    label: "Show Similar Diamonds",
    description: "Recommends up to 4 matching stones by shape and carat on diamond detail pages.",
  },
  {
    key: "showRecentlyViewed",
    label: "Show Recently Viewed Diamonds",
    description: "Displays the shopper's recently inspected stones for quick comparison.",
  },
  {
    key: "showRecentActivity",
    label: "Show Recently Paired & Added Diamonds",
    description: "Displays anonymized stones recently paired or added to cart in your store.",
  },
  {
    key: "showDetailExtras",
    label: "Show Delivery Packaging, Buyer FAQ & Bottom CTA",
    description: "Displays What's Included, dynamic Buyer FAQ, and the bottom ring-pairing banner.",
  },
  {
    key: "showReviewSpecsAndPrice",
    label: "Review Page: Show Specs & Price Breakdown",
    description: "Displays paired diamond & setting specifications and itemized price breakdown.",
  },
  {
    key: "showReviewTimeline",
    label: "Review Page: Show Crafting & Delivery Timeline",
    description: "Displays the 4-step setting, insured dispatch, and delivery timeline.",
  },
  {
    key: "showReviewCombos",
    label: "Review Page: Show Recent & Similar Combos",
    description: "Displays recent Diamond + Setting combos and similar combo comparisons.",
  },
  {
    key: "showReviewFaq",
    label: "Review Page: Show Complete Ring FAQ & Bottom CTA",
    description: "Displays the Complete Ring FAQ accordion and bottom Add to Bag banner.",
  },
]);

export const PAGE_WIDTH_OPTIONS = Object.freeze([
  { id: "1140", label: "Compact (1140px)", cssValue: "1140px" },
  { id: "1280", label: "Standard (1280px)", cssValue: "1280px" },
  { id: "1440", label: "Wide (1440px)", cssValue: "1440px" },
  { id: "full", label: "Full Width (100%)", cssValue: "100%" },
]);

export const DETAIL_GALLERY_LAYOUT_OPTIONS = Object.freeze([
  { id: "side", label: "Side Thumbnails (Vertical Rail)" },
  { id: "bottom", label: "Bottom Tabs (Horizontal)" },
]);

export const DIAMOND_STRUCTURE_VIEW_OPTIONS = Object.freeze([
  { id: "3d", label: "3D Interactive Structure" },
  { id: "2d", label: "2D Top & Side Diagrams" },
]);

export const DIAMOND_3D_STYLE_OPTIONS = Object.freeze([
  { id: "crystal", label: "Luxury Crystal Glass" },
  { id: "dark_polish", label: "Dark Obsidian Polish" },
  { id: "polish", label: "Brilliant Polish" },
  { id: "blueprint", label: "Blueprint Wireframe" },
]);

export const DIAMOND_2D_STYLE_OPTIONS = Object.freeze([
  { id: "blueprint", label: "GIA Blueprint" },
  { id: "minimal", label: "Luxury Minimalist" },
  { id: "crystal", label: "Crystal Shaded 2D" },
  { id: "obsidian", label: "Dark Obsidian" },
]);

export const DEFAULT_CUSTOMIZATION = Object.freeze({
  primaryColor: "#1A1A1A",
  secondaryColor: "#F5F5F5",
  accentColor: "#B45309",
  radiusPx: 10,
  stripStyle: "1",
  defaultStartWith: "diamond",
  stickyBar: false,
  showLiveTotal: true,
  filterLayout: "upper",
  pageWidth: "1280",
  showCompareOnCards: false,
  showSettingFilters: false,
  enable3DViewer: true,
  detailGalleryLayout: "side",
  diamondStructureView: "3d",
  diamond3dStyle: "crystal",
  diamond2dStyle: "blueprint",
  enableEngraving: false,
  showVerifiedReviews: false,
  showSimilarDiamonds: true,
  showRecentlyViewed: true,
  showRecentActivity: true,
  showDetailExtras: true,
  showReviewSpecsAndPrice: true,
  showReviewTimeline: true,
  showReviewCombos: true,
  showReviewFaq: true,
  // Lab code (upper-case) → https logo URL, shown on the storefront Certificate filter pills.
  certificateLogos: Object.freeze({}),
});

export const MAX_CERTIFICATE_LOGOS = 12;
const CERT_LAB_PATTERN = /^[A-Z0-9][A-Z0-9 .&-]{0,15}$/;

/**
 * Normalizes `{ GIA: "https://…" }` (or `[{ lab, url }]`) into a clean lab → https URL map.
 * Drops blank/invalid entries; keys are trimmed and upper-cased.
 */
export function normalizeCertificateLogos(raw) {
  const entries = Array.isArray(raw)
    ? raw.map((row) => [row?.lab, row?.url])
    : raw && typeof raw === "object"
      ? Object.entries(raw)
      : [];
  const out = {};
  for (const [labRaw, urlRaw] of entries) {
    if (Object.keys(out).length >= MAX_CERTIFICATE_LOGOS) break;
    const lab = String(labRaw ?? "").trim().toUpperCase();
    const url = String(urlRaw ?? "").trim();
    if (!CERT_LAB_PATTERN.test(lab) || url.length > 500) continue;
    try {
      if (new URL(url).protocol !== "https:") continue;
    } catch {
      continue;
    }
    out[lab] = url;
  }
  return out;
}

const HEX_PATTERN = /^#([0-9a-f]{6})$/i;
const SHORT_HEX_PATTERN = /^#([0-9a-f]{3})$/i;

/** Validates and upper-cases a 6-digit hex color, expanding 3-digit shorthand. */
export function normalizeHexColor(value, fallback = "#1A1A1A") {
  const clean = String(value ?? "").trim();
  const shortMatch = clean.match(SHORT_HEX_PATTERN);
  if (shortMatch) {
    const [r, g, b] = shortMatch[1].split("");
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const fullMatch = clean.match(HEX_PATTERN);
  if (fullMatch) return `#${fullMatch[1].toUpperCase()}`;
  return fallback;
}

/** Computes WCAG 2.1 relative luminance (`0` black .. `1` white) for any hex color. */
export function getRelativeLuminance(hex) {
  const norm = normalizeHexColor(hex, "#1A1A1A").slice(1);
  const channels = [0, 2, 4].map((idx) => {
    const c = parseInt(norm.slice(idx, idx + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/** Computes WCAG contrast ratio (`1` .. `21`) between two hex colors. */
export function getContrastRatio(hexA, hexB) {
  const l1 = getRelativeLuminance(hexA);
  const l2 = getRelativeLuminance(hexB);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Number(((bright + 0.05) / (dark + 0.05)).toFixed(2));
}

/** Selects the highest-contrast text color (`#111827` dark ink or `#FFFFFF` white) for any background. */
export function getContrastTextColor(bgHex) {
  const ratioWhite = getContrastRatio(bgHex, "#FFFFFF");
  const ratioDark = getContrastRatio(bgHex, "#111827");
  return ratioDark >= ratioWhite ? "#111827" : "#FFFFFF";
}

/** Computes a complete readable text & border token palette for Primary, Secondary, and Accent colors. */
export function getThemeContrastColors({
  primaryColor = DEFAULT_CUSTOMIZATION.primaryColor,
  secondaryColor = DEFAULT_CUSTOMIZATION.secondaryColor,
  accentColor = DEFAULT_CUSTOMIZATION.accentColor,
} = {}) {
  const pText = getContrastTextColor(primaryColor);
  const sText = getContrastTextColor(secondaryColor);
  const aText = getContrastTextColor(accentColor);
  const isSecondaryDark = sText === "#FFFFFF";

  return {
    primaryTextColor: pText,
    secondaryTextColor: sText,
    secondaryMutedColor: isSecondaryDark ? "#CBD5E1" : "#4B5563",
    secondaryBorderColor: isSecondaryDark ? "rgba(255,255,255,0.18)" : "#E5E7EB",
    accentTextColor: aText,
    primaryContrastRatio: getContrastRatio(primaryColor, pText),
    secondaryContrastRatio: getContrastRatio(secondaryColor, sText),
    accentContrastRatio: getContrastRatio(accentColor, aText),
  };
}

/** Snaps border radius cleanly to supported `4`, `10`, or `16` values. */
export function normalizeRadiusPx(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return DEFAULT_CUSTOMIZATION.radiusPx;
  }
  const num = Number(value);
  if (num === 4 || num === 16 || num === 10) return num;
  if (!Number.isFinite(num)) return DEFAULT_CUSTOMIZATION.radiusPx;
  if (num <= 7) return 4;
  if (num >= 13) return 16;
  return 10;
}

/** Normalizes filter layout choice (`"upper"` or `"side"`). */
export function normalizeFilterLayout(value) {
  const clean = String(value ?? "").trim().toLowerCase();
  if (clean === "side" || clean === "sidebar") return "side";
  if (clean === "upper" || clean === "top") return "upper";
  return DEFAULT_CUSTOMIZATION.filterLayout;
}

/** Normalizes storefront container page width (`"1140"`, `"1280"`, `"1440"`, or `"full"`). */
export function normalizePageWidth(value) {
  const clean = String(value ?? "").trim().toLowerCase().replace(/px$/i, "");
  if (clean === "1140" || clean === "compact" || clean === "narrow") return "1140";
  if (clean === "1280" || clean === "standard" || clean === "default") return "1280";
  if (clean === "1440" || clean === "wide") return "1440";
  if (clean === "full" || clean === "100%" || clean === "fullwidth") return "full";
  return DEFAULT_CUSTOMIZATION.pageWidth;
}

/** Resolves a normalized pageWidth key to its CSS max-width value. */
export function resolvePageWidthCss(value) {
  const key = normalizePageWidth(value);
  return PAGE_WIDTH_OPTIONS.find((opt) => opt.id === key)?.cssValue || "1280px";
}

/** Normalizes Detail Page gallery thumbnail layout (`side` or `bottom`). */
export function normalizeDetailGalleryLayout(value) {
  const clean = String(value ?? "").trim().toLowerCase();
  if (clean === "bottom" || clean === "tabs" || clean === "horizontal") return "bottom";
  if (clean === "side" || clean === "rail" || clean === "vertical") return "side";
  return DEFAULT_CUSTOMIZATION.detailGalleryLayout;
}

/** Normalizes Diamond Structure view mode (`2d` or `3d`). */
export function normalizeDiamondStructureView(value) {
  const clean = String(value || "").trim().toLowerCase();
  if (clean === "2d" || clean === "3d") return clean;
  return DEFAULT_CUSTOMIZATION.diamondStructureView;
}

/** Normalizes 3D Diamond visual style preset (`crystal`, `dark_polish`, `polish`, `blueprint`). */
export function normalizeDiamond3dStyle(value) {
  const clean = String(value || "").trim().toLowerCase();
  if (clean === "glass") return "crystal";
  if (DIAMOND_3D_STYLE_OPTIONS.some((opt) => opt.id === clean)) return clean;
  return DEFAULT_CUSTOMIZATION.diamond3dStyle;
}

/** Normalizes 2D Diamond visual style preset (`blueprint`, `minimal`, `crystal`, `obsidian`). */
export function normalizeDiamond2dStyle(value) {
  const clean = String(value || "").trim().toLowerCase();
  if (DIAMOND_2D_STYLE_OPTIONS.some((opt) => opt.id === clean)) return clean;
  return DEFAULT_CUSTOMIZATION.diamond2dStyle;
}

/** Normalizes the full Storefront Customization payload against safe defaults. */
export function normalizeCustomization(raw, fallbackStripStyle = "1") {
  const src = raw && typeof raw === "object" ? raw : {};
  const stripInput = src.stripStyle ?? fallbackStripStyle;
  const resolvedStrip = resolveStripStyleInput(stripInput) ?? normalizeStripStyle(fallbackStripStyle);
  const primaryColor = normalizeHexColor(src.primaryColor, DEFAULT_CUSTOMIZATION.primaryColor);
  const secondaryColor = normalizeHexColor(src.secondaryColor, DEFAULT_CUSTOMIZATION.secondaryColor);
  const accentColor = normalizeHexColor(src.accentColor, DEFAULT_CUSTOMIZATION.accentColor);
  const contrast = getThemeContrastColors({ primaryColor, secondaryColor, accentColor });

  return {
    primaryColor,
    secondaryColor,
    accentColor,
    primaryTextColor: contrast.primaryTextColor,
    secondaryTextColor: contrast.secondaryTextColor,
    secondaryMutedColor: contrast.secondaryMutedColor,
    accentTextColor: contrast.accentTextColor,
    radiusPx: normalizeRadiusPx(src.radiusPx),
    stripStyle: resolvedStrip,
    defaultStartWith:
      src.defaultStartWith === "setting" ? "setting" : DEFAULT_CUSTOMIZATION.defaultStartWith,
    stickyBar:
      typeof src.stickyBar === "boolean" ? src.stickyBar : DEFAULT_CUSTOMIZATION.stickyBar,
    showLiveTotal:
      typeof src.showLiveTotal === "boolean"
        ? src.showLiveTotal
        : DEFAULT_CUSTOMIZATION.showLiveTotal,
    filterLayout: normalizeFilterLayout(src.filterLayout),
    pageWidth: normalizePageWidth(src.pageWidth),
    showCompareOnCards:
      typeof src.showCompareOnCards === "boolean"
        ? src.showCompareOnCards
        : DEFAULT_CUSTOMIZATION.showCompareOnCards,
    showSettingFilters:
      typeof src.showSettingFilters === "boolean"
        ? src.showSettingFilters
        : DEFAULT_CUSTOMIZATION.showSettingFilters,
    enable3DViewer:
      typeof src.enable3DViewer === "boolean"
        ? src.enable3DViewer
        : DEFAULT_CUSTOMIZATION.enable3DViewer,
    detailGalleryLayout: normalizeDetailGalleryLayout(src.detailGalleryLayout),
    diamondStructureView: normalizeDiamondStructureView(src.diamondStructureView),
    diamond3dStyle: normalizeDiamond3dStyle(src.diamond3dStyle),
    diamond2dStyle: normalizeDiamond2dStyle(src.diamond2dStyle),
    enableEngraving:
      typeof src.enableEngraving === "boolean"
        ? src.enableEngraving
        : DEFAULT_CUSTOMIZATION.enableEngraving,
    showVerifiedReviews:
      typeof src.showVerifiedReviews === "boolean"
        ? src.showVerifiedReviews
        : DEFAULT_CUSTOMIZATION.showVerifiedReviews,
    showSimilarDiamonds:
      typeof src.showSimilarDiamonds === "boolean"
        ? src.showSimilarDiamonds
        : DEFAULT_CUSTOMIZATION.showSimilarDiamonds,
    showRecentlyViewed:
      typeof src.showRecentlyViewed === "boolean"
        ? src.showRecentlyViewed
        : DEFAULT_CUSTOMIZATION.showRecentlyViewed,
    showRecentActivity:
      typeof src.showRecentActivity === "boolean"
        ? src.showRecentActivity
        : DEFAULT_CUSTOMIZATION.showRecentActivity,
    showDetailExtras:
      typeof src.showDetailExtras === "boolean"
        ? src.showDetailExtras
        : DEFAULT_CUSTOMIZATION.showDetailExtras,
    showReviewSpecsAndPrice:
      typeof src.showReviewSpecsAndPrice === "boolean"
        ? src.showReviewSpecsAndPrice
        : DEFAULT_CUSTOMIZATION.showReviewSpecsAndPrice,
    showReviewTimeline:
      typeof src.showReviewTimeline === "boolean"
        ? src.showReviewTimeline
        : DEFAULT_CUSTOMIZATION.showReviewTimeline,
    showReviewCombos:
      typeof src.showReviewCombos === "boolean"
        ? src.showReviewCombos
        : DEFAULT_CUSTOMIZATION.showReviewCombos,
    showReviewFaq:
      typeof src.showReviewFaq === "boolean"
        ? src.showReviewFaq
        : DEFAULT_CUSTOMIZATION.showReviewFaq,
    certificateLogos: normalizeCertificateLogos(src.certificateLogos),
  };
}

/** Counts how many merchant-editable fields differ between draft and saved configs. */
export function countCustomizationChanges(draft, saved) {
  const a = normalizeCustomization(draft);
  const b = normalizeCustomization(saved);
  let count = 0;
  for (const key of Object.keys(DEFAULT_CUSTOMIZATION)) {
    const differs =
      a[key] && typeof a[key] === "object"
        ? JSON.stringify(a[key]) !== JSON.stringify(b[key])
        : a[key] !== b[key];
    if (differs) count += 1;
  }
  return count;
}
