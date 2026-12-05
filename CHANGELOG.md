# Diamond Builder Changelog

## 2026-12-05 — Results Toolbar & Diamond Card Restyle
- **Results Toolbar (`extensions/theme-extension/assets/diamond-view.js`, `dr-builder.css`)**: Heading is now `{count} {noun}` (e.g. `1,284 Diamonds`, noun taken from the category title) without the subtitle; inline `Sort by:` label with a custom-chevron select; grid/list view as two separate 46px square buttons (active = `--wsc-secondary` background with `--wsc-accent` icon, filled grid icon); bordered `Compare (n)` button with a bar-chart icon.
- **Filter Bar: 360° Video & Fast Shipping Toggles**: The upper filter board's footer (Reset All, "X stones match your filters", View Results) is removed; filters already apply live. Below the main filters, one right-aligned row holds "360° video" and "Fast shipping" checkbox pills and a More Filters pill, all 40px and matching in style. The More Filters pill gets a dark border while open. The expanded filters open full width above the row, so the buttons always stay last in the filter board. The pills also show in the side/mobile panel. They come from `TOGGLE_FILTERS` in `diamond-filters.js`, so adding a toggle filter means adding one entry there. A store hides one by listing `hasVideo` or `quickShip` in `filterConfig.hiddenFilters`, and Reset clears both. They send `hasVideo=1` / `quickShip=1` to `/api/diamonds`. `quickShip` reuses the existing ≤4-day `maxDeliveryDays` filter, and the new `hasVideo` filter in `queryDiamonds` keeps only stones with a non-empty `video` URL.
- **Card Compare Icon Alignment**: The compare icon beside the card title now sits the same 10px from the card's right edge as the wishlist heart above it, and matches its size on tablet (`.wsc-lcard-compare` negative right margin).
- **Hidden Theme Page Heading**: The Shopify page title the theme renders above the builder (e.g. "Natural Diamonds") is hidden, since the builder shows its own heading. `diamond-view.js` (`hideThemePageHeading`) tags the first `h1` / `.main-page-title` / `.page-title` before the mount with `.wsc-theme-heading-hidden`. A CSS `:has(.wsc-builder-mount) .main-page-title` rule covers it before the script runs. Headings after the builder are left alone.
- **Centered Category Tabs**: The stone category tabs (`.wsc-cat-tabs`: Natural, Lab Grown, Gemstones, Colored, Natural Colored) are centered above the filters; wrapped rows on small screens center too.
- **Infinite Scroll Instead of Pagination (`diamond-view.js`, `dr-builder.css`)**: Removed the Previous / Next pager. The listing loads the first batch, then an `IntersectionObserver` (600px ahead of the bottom) fetches the next `page` from `/api/diamonds` and appends it (deduped by id) with a spinner and a `Showing X of Y` line; a `Load More` button stays as a fallback and as a retry if a request fails. Filter, sort and category changes reset to page 1 (`fetchDiamonds()` vs `fetchDiamonds({ append: true })`), append requests skip facets, and the saved list state always stores `page: 1` so a reload starts from the top.
- **Shape Icon Placeholders**: Stones without a photo (or whose photo fails to load) now show the same faceted shape icon as the shape filter (`getShapeSvg(shape, size, className)` gained an optional class argument) instead of the shaded `getFacetedDiamondSvg` drawing, on grid cards, list rows, the compare drawer, and the detail page / quick-view stage. Icons are drawn in `#4b5563` at 62% of the card media area. The On-Hand scale view keeps the shaded stone.
- **Card Icon Layout**: Removed the `360°` badge from grid cards (list rows keep it). The compare button now sits on the right of the card title row (`.wsc-lcard-title-row`, `.wsc-lcard-compare`) instead of on the image, leaving only the wishlist heart on the image. The quick-view `+` button appears only on card hover or keyboard focus, and stays visible on touch devices (`@media (hover: none)`).
- **Compare Icon**: `ICON_COMPARE` is now a balance-scale icon, used on grid cards, list rows, the toolbar `Compare (n)` button and the detail page / quick view.
- **Diamond Quick View Popup (`diamond-view.js`, `dr-builder.css`)**: Added a `+` button (`data-wsc-quick`, 30px, bottom-right of the card image) that opens the full diamond detail UI (360°/HD/On-Hand stage, 4Cs scale, Select / Add Loose Diamond, technical dossier) in a modal without leaving the listing. `renderDetailView()` now takes an optional target element (`detailHost`), so the same renderer serves the detail page and the popup; in the popup the breadcrumb is replaced by a sticky `Diamond Details` header with `View Full Page →` and a close button. The popup fetches `/api/diamonds?id=` for full specs, locks page scroll, closes on Esc / × / backdrop click, and re-renders the listing on close so wishlist and compare states stay in sync. Full-screen on mobile.
- **Tighter Card Text Spacing**: Title, spec line and price row use explicit `line-height: 1.3` (so theme body line-heights don't stretch them) with 3px / 5px gaps between them.
- **Results Heading Size**: `{count} Diamonds` uses the same 14px / 600 scale as the other storefront headings and card titles.
- **Full-Bleed Card Media**: Diamond photos fill the whole card media area edge to edge (`object-fit: cover`, 230px tall, 200px on tablet), with the faceted SVG fallback scaled to 78% of the area. The `360°` badge (32px) and wishlist/compare circles (30px, semi-transparent white) now overlay the image at 10px from the corners.
- **Grid Cards**: Round `360°` badge with rotation arc icon, wishlist/compare circles scoped to `.wsc-lcard-icons` (list rows and the detail page keep their sizes), bar-chart compare icon, spec line rendered as spaced segments with `|` separators, softer card border/shadow, and a full-width 40px `Choose This Diamond` button. Typography follows the app's existing storefront scale (title 14px, specs 12.5px, price 17px in page text colour `#111827`, certificate 12px muted), and all toolbar/card controls use `font-family: inherit` so they match the theme font. Added tablet and mobile sizing (toolbar wraps, sort select goes full width).

## 2026-12-05 — Faceted Shape Filter Icons
- **Filled Faceted Shape Icons (`extensions/theme-extension/assets/diamond-filters.js`)**: Added `FACETED_SHAPE_ICONS` (`[viewBox, path]` per shape) for Round, Princess, Cushion, Emerald, Marquise, Oval, Radiant, Pear, Asscher and Heart, rendered by `getShapeSvg()` as `fill="currentColor"` SVGs in the shape filter bar and sidebar. Shapes without a faceted icon (Baguette, Trilliant, European, Square, Other, etc.) still fall back to the outline icons in `SIDEBAR_SHAPE_SVGS`.

## 2026-12-03 — Super Admin Store Setting (`/admin/stores`), Per-Store Vendors, Filters & Read-Time Pricing
- **Per-Store Schema & Config Engine (`prisma/schema.prisma`, `app/lib/store-config.js`, `app/lib/store-config.test.js`)**: Added `StoreSetting.vendorConfig`, `StoreSetting.filterConfig`, `StoreSetting.pricingConfig`, and `Vendor.ownerShop` (`@@index([ownerShop, enabled])`). Built pure DB-driven helpers (`buildStoreFilterCatalog`, `resolveScopedVendorsForShop`, `groupVendorsByProvider`, `normalizeFilterConfig`, `getVisibleStoreFilterChips`, `applyStorePricing`).
- **Store-Scoped Catalog, Filters & Metafield Sync (`app/data/store-setting.js`, `app/data/diamonds.js`, `app/routes/api.diamonds.js`, `extensions/theme-extension/assets/diamond-filters.js`, `diamond-view.js`)**: Connected `StoreSetting.vendorConfig`, `filterConfig` (`hiddenFilters`, `defaultSort`, `maxPrice`, `maxCarat`, `maxDeliveryDays`), and `pricingConfig` (`marginPercent`, `roundoff`) into `queryDiamonds()`, `getCategoryFacetsCached()` (cache keyed by `shop`), and `/api/diamonds`, with `diamond-filters.js` dynamically hiding disabled store filters.
- **Super Admin Store Setting UI (`app/routes/admin.stores.jsx`, `app/routes/admin.jsx`, `app/routes/admin.feeds.vendors.jsx`, `app/components/admin/AdminIcon.jsx`, `app/lib/admin/styles.js`)**: Added `/admin/stores` under `Feeds` with connected-store search, status/plan badges, grouped **Manage Vendors** accordion modal (`Sample`, `Nivoda`, private `ownerShop` feeds), **Configure Filters & Pricing** modal, and `ownerShop` assignment in `/admin/feeds/vendors`.

## 2026-12-02 — Zero-Hardcoding `StoneTypeConfig`, Canonical MongoDB Keys & Intelligent Importer
- **Canonical MongoDB Keys & Live Migration (`prisma/schema.prisma`)**: Added DB-driven `StoneTypeConfig`, enhanced `Vendor` (`stoneKey`, `columnMap`), enhanced `DiamondImport` tracking (`mode`, `stoneKey`, `source`, `fileName`, `totalRows`, `insertedCount`, `updatedCount`, `skippedCount`, `archivedCount`, `columnMapUsed`, `warnings`), and standardized `Diamond` schema (`reportNo`, `color`, `polish`, `symmetry`, `fluorescence`, `stoneKey`, `intensity`, `colorShade`, `gemType`, `treatment`, `pricePerCarat`, `compareAtPrice`, plus unique `[vendorId, stockId]` index). Migrated all `1,446` existing live MongoDB `Diamond` documents (`0` remaining legacy keys), backfilled `stoneKey` and `pricePerCarat` across all `10` vendors, dropped stale legacy indexes, and synced MongoDB indexes via `prisma db push`.
- **DB-Driven Stone Configuration & Zero-Hardcoding Rules (`AGENTS.md`, `DIAMOND_BUILDER_ARCHITECTURE.md`, `app/lib/stone-types.js`, `app/stone-types.server.js`)**: Replaced hardcoded type switches with DB-first `StoneTypeConfig` (seed-on-empty fallback with 5-minute TTL cache), template-driven `formatDynamicStoneTitle()` (fixing Gemstone & Colored Diamond titles), configurable CSV alias detection (`detectCsvColumnMapping`), and combined fancy-color splitter (`splitFancyColorAndIntensity`, e.g. `"Fancy Intense Purplish Pink"` -> `intensity`, `color`, `colorShade`).
- **Intelligent Key-Pair CSV Importer (`app/vendor-import.server.js`)**: Added `parseCsvHeaders`, delimiter auto-detection (`,`, `;`, `\t`), `previewVendorCsvImport` (non-mutating dry-run header/warning/sample inspection), and `executeVendorImport` supporting `full_sync` (in-place batched `(vendorId, stockId)` upserts preserving MongoDB `_id`s + soft archival `status: 2` + active count recalculation) and `merge_update` (updating only mapped key-pairs on existing rows without blanking unrelated media/specs). Switched batched updates to single-round-trip MongoDB `$runCommandRaw` (`ordered: false`), eliminating multi-document transaction timeouts.
- **Backend, Storefront & Super Admin Parity (`app/data/diamonds.js`, `app/data/cart-jit.js`, `app/features/diamonds/diamond-title.js`, `app/routes/api.diamonds.js`, `app/routes/api.sidekick.js`, `app/routes/embed.diamonds.jsx`, `app/routes/admin.feeds.vendors.jsx`, `app/routes/admin.feeds.diamonds.jsx`, `app/lib/admin/styles.js`, `extensions/theme-extension/assets/byor-strip.js`, `diamond-view.js`, `diamond-filters.js`)**: Updated all queries, aggregations, facets (`gemTypes`, `intensities`, `treatments`, `quickShip`), cart JIT specs, and storefront filters/cards/dossiers to canonical keys (keeping legacy `localStorage` fallback reads). Upgraded `/admin/feeds/vendors` with custom `Vendor.columnMap` key-pair mapping, sample CSV template downloads per stone type, and a dry-run **Smart Importer** modal (`Full Sync` vs `Key-Pair Merge Update`); upgraded `/admin/feeds/diamonds` with `stoneKey`/`gemType` filtering, canonical columns, and an inline **Edit Stone Key-Pairs** modal.
- **Tests (`app/lib/stone-types.test.js`, `package.json`)**: Added 7 unit tests covering stone-key resolution, fancy intensity splitting, header alias detection, Gemstone vs Diamond field normalization/clearing, dynamic titles across all 5 categories, partial `merge_update` semantics, and sample CSV generation.

## 2026-11-29 — Ring Product Form Resolution & Dynamic `?review=1` / Choose Setting Fix
- Fixed `HTMLFormElement` `id` / `class` named-control shadowing (`DOM clobbering` from Shopify's `<input type="hidden" name="id">` inside `/cart/add` forms causing `TypeError: pf.id.replace is not a function` on storefront PDPs) by adding `getElementAttr(el, attr)` via `Element.prototype.getAttribute` in `extensions/theme-extension/assets/byor-strip.js` across `findFormSubmitControl`, `resolveRingProductForm`, and `hideAllNativeBuyControls`.
- Fixed `setupRingProductPage()` in `extensions/theme-extension/assets/byor-strip.js` and `extensions/theme-extension/assets/dr-builder.css` so `Choose This Setting` (Case B) and `?review=1` Review UI (Case A) strictly replace native Add to Cart button contents and submit functionality across Dawn, Horizon (`product-form-component`, `add-to-cart-component`, `.add-to-cart-button`, `shopify-accelerated-checkout`), and external `button[form="..."]` themes without attaching to hidden drawers, recommendations, or installment forms (`resolveRingProductForm`, `isFormElementVisible`, `findFormSubmitControl`).
- Added `html.wsc-is-ring-product`, `form[data-wsc-ring-form="1"]`, `[data-wsc-ring-scope="1"]`, `[data-wsc-native-hidden="1"]`, inline `display: none !important` + `hidden` suppression (`suppressNativeControl`), and capture-phase `submit` + native `click` interception across **both** Case B (`Choose This Setting`) and Case A (`?review=1`) so native Add to Cart controls stay invisible and cannot add standalone settings on form submit.
- Added fallback numeric collection ID extraction from `ringCollectionId` in `bootstrapConfig`, preferred active-form variant lookup in `getActiveProductVariant(form)`, deduplicated hash-safe `appendReviewParam()`, and a debounced `MutationObserver` + `shopify:section:load` / variant `change` / `wsc:byor-state-changed` re-sync (`ensureRingPageObserver`) whenever custom buttons are missing or a theme restores an unhidden native submit control.

## 2026-11-29 — Ring Review (`?review=1`) Layout Stacking, Price Precision & Button Polish
- Fixed sticky BYOR strip vs. product section overlap (`extensions/theme-extension/assets/dr-builder.css`) using a clean 3-layer stacking hierarchy: site headers (`z-index: 40`), opaque sticky/base BYOR strip (`z-index: 25`, `background: #ffffff`, `main:has(> .wsc-strip--sticky) { overflow-x: clip; }`), and product content underneath so product images and `<h1>` titles slide cleanly behind the strip instead of covering Steps 1–3.
- Preserved exact 2-decimal cents in `formatMoney()` (`extensions/theme-extension/assets/byor-strip.js`, `extensions/theme-extension/assets/diamond-view.js`) and synced live active product variant prices in `setupRingProductPage()` so values like `$699.95` and combined totals (`$842.95`) match Shopify's product price cleanly without integer rounding to `$700`/`$843`.
- Polished `?review=1` Review UI (`extensions/theme-extension/assets/byor-strip.js`, `extensions/theme-extension/assets/dr-builder.css`): added `.wsc-review-pill` (`Complete Bundle`, `white-space: nowrap`), shortened primary CTA to `"Add Complete Ring to Cart"` with `.wsc-btn-price-nowrap` so `· $price` never orphans onto line 2, hid all duplicate native Shopify `Add to cart` / Shop Pay controls across forms via JS + `html.wsc-is-ring-review` CSS, and replaced Step 3's self-referencing `Review & Buy` CTA with a `"Reviewing"` active-step badge on `?review=1`.

## 2026-11-29 — Sticky BYOR Strip Navbar-Aware Positioning
- Updated `.wsc-strip--sticky` in `extensions/theme-extension/assets/dr-builder.css` from hardcoded `top: 0; z-index: 90;` to `top: var(--wsc-sticky-top, 0px); z-index: 2;` with subtle blur/border-bottom and smooth `top` transitions so the BYOR strip never covers Shopify theme navbars, dropdowns, search overlays, or mobile drawers.
- Added rAF-throttled sticky header detection (`computeStickyNavbarOffset`, `syncStickyNavbarOffset`) in `extensions/theme-extension/assets/byor-strip.js` so `--wsc-sticky-top` tracks visible fixed/sticky storefront headers on scroll and resize (docking cleanly below Dawn "Always" headers and gliding smoothly to `0px` when "On scroll up" headers hide).

## 2026-11-29 — Dynamic DB Stone Filters, Gemstones Parity & Zero-Reload Category Switcher
- Added `app/lib/stone-filter-config.js` defining per-stone filter schemas (`STONE_FILTER_SCHEMAS` — configuring `gemstones` distinctly with gemstone color hues and without default diamond fluorescence/table/depth filters unless populated in DB) and `buildCategoryFacetsFromRaw()` for canonical option ordering and rounded slider ranges.
- Extended `queryDiamonds()` (`app/data/diamonds.js`) and `GET /api/diamonds` (`app/routes/api.diamonds.js`) with single-query indexed MongoDB `$group` aggregation facets (`includeFacets=1`, 30s cache, Extended-JSON safe), `"gemstone"` -> `"gemstones"` normalization, `"M+"` faint color expansion, `"Other"` non-standard certificate mapping, and live `storefrontMeta` (`enabledCategories`, `pages`) synchronization.
- Added zero-reload category switching (`history.pushState` / `popstate` + DOM/heading/strip `wsc:page-changed` events) in `extensions/theme-extension/assets/diamond-filters.js`, `extensions/theme-extension/assets/diamond-view.js`, `extensions/theme-extension/assets/byor-strip.js`, and `extensions/theme-extension/assets/dr-builder.css` while keeping real `<a href>` attributes and cleanly handling 1-value pill fallback without division-by-zero slider steps.
- Added interactive 5-category switcher pills (including **Gemstones** and **Natural Colored Diamonds**) with category-aware filter previews in `app/components/CustomizePreviewPane.jsx` and expanded unit tests in `app/lib/storefront-customization.test.js` (`69/69` passing).

## 2026-11-29 — Dynamic DB Stone Filters, Gemstones Parity & Zero-Reload Category Switcher
- Added `app/lib/stone-filter-config.js` defining per-stone filter schemas (`STONE_FILTER_SCHEMAS` — configuring `gemstones` distinctly with gemstone color hues and without default diamond fluorescence/table/depth filters unless populated in DB) and `buildCategoryFacetsFromRaw()` for canonical option ordering and rounded slider ranges.
- Extended `queryDiamonds()` (`app/data/diamonds.js`) and `GET /api/diamonds` (`app/routes/api.diamonds.js`) with single-query indexed MongoDB `$group` aggregation facets (`includeFacets=1`, 30s cache, Extended-JSON safe), `"gemstone"` -> `"gemstones"` normalization, `"M+"` faint color expansion, `"Other"` non-standard certificate mapping, and live `storefrontMeta` (`enabledCategories`, `pages`) synchronization.
- Added zero-reload category switching (`history.pushState` / `popstate` + DOM/heading/strip `wsc:page-changed` events) in `extensions/theme-extension/assets/diamond-filters.js`, `extensions/theme-extension/assets/diamond-view.js`, `extensions/theme-extension/assets/byor-strip.js`, and `extensions/theme-extension/assets/dr-builder.css` while keeping real `<a href>` attributes and cleanly handling 1-value pill fallback without division-by-zero slider steps.
- Added interactive 5-category switcher pills (including **Gemstones** and **Natural Colored Diamonds**) with category-aware filter previews in `app/components/CustomizePreviewPane.jsx` and expanded unit tests in `app/lib/storefront-customization.test.js` (`69/69` passing).

## 2026-11-29 — Storefront Contrast, Slider Tracks, Shape Icons & Empty-State Polish
- Fixed WCAG category pill contrast (`a.wsc-cat-tab.wsc-cat-tab--active`) and CTA link contrast (`a.wsc-mini-cta`, `a.wsc-btn-primary-sm`, `a.wsc-btn-cart-link`) in `extensions/theme-extension/assets/dr-builder.css` so Dawn/OS 2.0 `.rte a` link styles no longer override white-on-primary text.
- Restored visible dual-range, discrete, and stepped slider tracks and active fills across `extensions/theme-extension/assets/diamond-filters.js`, `extensions/theme-extension/assets/diamond-view.js`, and `extensions/theme-extension/assets/dr-builder.css` using CSS `::before` tracks, non-empty `&#8203;` spans, and explicit `display: block !important` overrides to bypass Shopify `div:empty { display: none; }` rules.
- Updated `Cushion` (soft pillow silhouette + star facets) and `Asscher` (wide 45° chamfered octagon + nested hall-of-mirrors steps + corner X diagonals) icons in `extensions/theme-extension/assets/diamond-filters.js`, and auto-hid non-overflowing Shape carousel `<` / `>` controls while disabling boundary arrows on scroll.
- Refined BYOR Top Strip (`extensions/theme-extension/assets/byor-strip.js`, `extensions/theme-extension/assets/dr-builder.css`, `app/components/CustomizePreviewPane.jsx`) so long product titles wrap cleanly up to 2 lines with full `title` hover tooltips, Style 3 Step 3 avoids duplicate `"Review Ring"` labels and uses muted estimated total hierarchy until Steps 1–2 are complete.
- Cleaned up empty-state (`0` matches) controls in `diamond-filters.js` and `diamond-view.js` (hiding `View Diamonds →`, `Sort by`, grid/list tabs, and empty `Compare (0)`), widened price/carat inputs (`$ 50,000+` without clipping `+`), and standardized US English `Color` / `color` copy across storefront filters, empty states, and admin previews.

## 2026-11-29 — Natural Colored Diamonds Category + Luxury Listing & Diamond Detail Extraction
- Added **Natural Colored Diamonds** (`naturalColored`, `/pages/natural-colored-diamonds`) end-to-end across `app/lib/storefront-categories.js`, Shopify page provisioning (`app/data/shopify-pages.js`, `app/routes/app.jsx`), diamond queries/counts/titles (`app/data/diamonds.js`, `app/features/diamonds/diamond-title.js`, `app/routes/api.diamonds.js`), Merchant Dashboard (`app/routes/app._index.jsx`), Super-Admin Vendor & Diamond feeds (`app/routes/admin.feeds.vendors.jsx`, `app/routes/admin.feeds.diamonds.jsx`, `app/lib/admin/styles.js`), storefront assets (`byor-strip.js`, `diamond-filters.js`, `diamond-view.js`), and Shopify Sidekick AI (`extensions/sidekick-actions`, `extensions/sidekick-tools`, `app/routes/api.sidekick.js`) while keeping every `tools.json` `inputSchema` under 1 KB.
- Extended `queryDiamonds()` (`app/data/diamonds.js`) and `/api/diamonds` with `polish` (`pol`), `symmetry` (`symm`), `fluorescence` (`flo`), `minTable`/`maxTable`, `minDepth`/`maxDepth`, and `minLwRatio`/`maxLwRatio` filters plus multi-value / fancy-hue filtering cleanly backed by Prisma.
- Wired **Customize Storefront** (`/app/customize`) theme tokens (`--wsc-primary*`, `--wsc-secondary*`, `--wsc-accent*`, `--wsc-radius`, `--wsc-btn-radius`) and flags (`stickyBar`, `showLiveTotal`, `filterLayout`, `showCompareOnCards`, `enable3DViewer`) across all 5 BYOR strip designs (`byor-strip.js`), Listing Page (`diamond-filters.js`, `diamond-view.js`), and Diamond Detail Page (`diamond-view.js`, `dr-builder.css`) with zero Liquid routing overhead and without altering the `?review=1` Review UI.
- Extracted the HTML prototype's luxury monochrome Listing UI (upgraded **Upper View Filter Board** with Shape carousel + dual-thumb Price/Carat/Table/Depth/L/W sliders, discrete Color `D–M+` w/ `White | Fancy` toggle, discrete Clarity `FL–I1+`, stepped Cut/Polish/Symmetry/Fluorescence scales, Certificate chips, and expandable **More Filters**; **Side View Sidebar** with collapsible 2×5 shapes, dual-thumb Price/Carat sliders, horizontal scrollable Color & Clarity pills, inline More Filters, and Apply footer; `< 980px` Mobile Unified Filter Box; Grid/List studio cards, Wishlist, and conditional 4-stone Compare Slide-Over Drawer) and Diamond Detail Page UI (`360° Interactive / Vendor Video`, `HD Photo`, proportional `On-Hand Scale`, `Certificate Verification Modal`, 4-box quick highlights, 4Cs visual grading bars, Trust Badges, and 2-column Technical Specifications Dossier).

## 2026-11-29 — Customize Storefront Visual Editor (Phase 1 Admin + Sidekick Parity)
- Upgraded `/app/customize` (`app/routes/app.customize.jsx`, `app/components/CustomizePreviewPane.jsx`) into a smooth 4-step guided **Built for Shopify** Visual Editor using official Polaris Web Components (`<s-page>`, `<s-section>`, `<s-choice-list>`, `<s-choice>`, `<s-checkbox>`, `<s-switch>`, `<s-clickable>`, `<s-color-field>`) and App Bridge `<SaveBar>` with clickable step navigation and Next/Back controls.
- Made **Step 1: Theme & Brand Colors** (`primaryColor`, `secondaryColor`, `accentColor`, `radiusPx`, plus 4 one-click `THEME_PRESETS`) the default view, with WCAG 2.1 automatic contrast text calculation (`getContrastTextColor`, `getThemeContrastColors`) computing readable `primaryTextColor`, `secondaryTextColor`, `secondaryMutedColor`, and `accentTextColor` across both admin Catalog / Detail & Review previews and persisted metafields.
- Added Steps 2–4: **BYOR Top Strip** (`stripStyle` `1`–`5`, `stickyBar`, `showLiveTotal`), **Catalog Filters & Cards** (`filterLayout` `upper` vs `side`, `showCompareOnCards`), and **Detail & Review Experience** (`enable3DViewer`, `enableEngraving`, `showVerifiedReviews`).
- Added shared customization normalization, contrast math, and unit tests (`app/lib/storefront-customization.js`, `app/lib/storefront-customization.test.js`), persisted `StoreSetting.customization` in `prisma/schema.prisma` and `app/data/store-setting.js` (with unregenerated-Prisma fallback), and synced all fields into `diamond_builder.store_setting` Shop Metafield.
- Extended Shopify Sidekick AI (`app/routes/api.sidekick.js`, `app/routes/app.customize.jsx`, `app/routes/app._index.jsx`, `extensions/sidekick-actions`, `extensions/sidekick-tools`) with a dedicated `customize_storefront_ui` tool alongside `configure_builder_settings` so every tool's `inputSchema` stays under Shopify's 1 KB limit while exposing all theme colors, auto contrast tokens, corner radius, filter layout, strip, and detail/review flags.

## 2026-11-28 — BYOR Strip Customizer, Sidekick Sync & Liquid-to-JS Separation
- Added **Customize** navigation link directly below **Dashboard** (`app/routes/app.customize.jsx`) using Built-for-Shopify Polaris Web Components and App Bridge `<SaveBar>` so merchants can preview and choose between 5 BYOR top strip styles (`1` Architectural 3-Column, `2` Compact Pill Stepper, `3` Live Slot Mini-Cart, `4` Editorial Progress-Line, `5` Switchable Flow).
- Persisted `StoreSetting.stripStyle` in MongoDB (`prisma/schema.prisma`, `app/data/store-setting.js` with unregenerated-Prisma fallback) and synced it into `diamond_builder.store_setting` Shop Metafield.
- Enabled Shopify Sidekick AI (`extensions/sidekick-actions`, `extensions/sidekick-tools`, `app/routes/api.sidekick.js`, `app/routes/app._index.jsx`, `app/routes/app.customize.jsx`) to inspect available BYOR strip styles (`byorStripStyle`), switch strip designs by ID or style name, or navigate straight to `/app/customize`.
- Simplified `extensions/theme-extension/blocks/dr-builder.liquid` to inject minimal server-side Shopify context JSON while delegating storefront routing, diamond PDP shield redirection, and all 5 `wsc-` strip layouts to external JS/CSS (`byor-strip.js`, `dr-builder.css`).
- Documented **Storefront Liquid & JavaScript Separation** and **Feature Documentation Sync** rules in `AGENTS.md`.

---

# @shopify/shopify-app-template-react-router

## 2026.02.09
- Add declarative product metafield definition and demonstrate metafield usage in the product creation flow
- Add declarative metaobject definition and demonstrate metaobject upsert in the product creation flow

## 2026.01.08
- [#170](https://github.com/Shopify/shopify-app-template-react-router/pull/170) - Update React Router minimum version to v7.12.0

## 2025.12.11

- [#151](https://github.com/Shopify/shopify-app-template-react-router/pull/151) Update `@shopify/shopify-app-react-router` to v1.1.0 and `@shopify/shopify-app-session-storage-prisma` to v8.0.0, add refresh token fields (`refreshToken` and `refreshTokenExpires`) to Session model in Prisma schema, and adopt the `expiringOfflineAccessTokens` flag for enhanced security through token rotation. See [expiring vs non-expiring offline tokens](https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/offline-access-tokens#expiring-vs-non-expiring-offline-tokens) for more information.

## 2025.10.10

- [#95](https://github.com/Shopify/shopify-app-template-react-router/pull/95) Swap the product link for [admin intents](https://shopify.dev/docs/apps/build/admin/admin-intents).

## 2025.10.02

- [#81](https://github.com/Shopify/shopify-app-template-react-router/pull/81) Add shopify global to eslint for ui extensions

## 2025.10.01

- [#79](https://github.com/Shopify/shopify-app-template-react-router/pull/78) Update API version to 2025-10.
- [#77](https://github.com/Shopify/shopify-app-template-react-router/pull/77) Update `@shopify/shopify-app-react-router` to V1.
- [#73](https://github.com/Shopify/shopify-app-template-react-router/pull/73/files) Rename @shopify/app-bridge-ui-types to @shopify/polaris-types

## 2025.08.30

- [#70](https://github.com/Shopify/shopify-app-template-react-router/pull/70/files) Upgrade `@shopify/app-bridge-ui-types` from 0.2.1 to 0.3.1.

## 2025.08.17

- [#58](https://github.com/Shopify/shopify-app-template-react-router/pull/58) Update Shopify & React Router dependencies.  Use Shopify React Router in graphqlrc, not shopify-api
- [#57](https://github.com/Shopify/shopify-app-template-react-router/pull/57) Update Webhook API version in `shopify.app.toml` to `2025-07`
- [#56](https://github.com/Shopify/shopify-app-template-react-router/pull/56) Remove local CLI from package.json in favor of global CLI installation
- [#53](https://github.com/Shopify/shopify-app-template-react-router/pull/53) Add the Shopify Dev MCP to the template

## 2025.08.16

- [#52](https://github.com/Shopify/shopify-app-template-react-router/pull/52) Use `ApiVersion.July25` rather than `LATEST_API_VERSION` in `.graphqlrc`.

## 2025.07.24

- [14](https://github.com/Shopify/shopify-app-template-react-router/pull/14/files) Add [App Bridge web components](https://shopify.dev/docs/api/app-home/app-bridge-web-components) to the template.

## July 2025

Forked the [shopify-app-template repo](https://github.com/Shopify/shopify-app-template-remix)

# @shopify/shopify-app-template-remix

## 2025.03.18

-[#998](https://github.com/Shopify/shopify-app-template-remix/pull/998) Update to Vite 6

## 2025.03.01

- [#982](https://github.com/Shopify/shopify-app-template-remix/pull/982) Add Shopify Dev Assistant extension to the VSCode extension recommendations

## 2025.01.31

- [#952](https://github.com/Shopify/shopify-app-template-remix/pull/952) Update to Shopify App API v2025-01

## 2025.01.23

- [#923](https://github.com/Shopify/shopify-app-template-remix/pull/923) Update `@shopify/shopify-app-session-storage-prisma` to v6.0.0

## 2025.01.8

- [#923](https://github.com/Shopify/shopify-app-template-remix/pull/923) Enable GraphQL autocomplete for Javascript

## 2024.12.19

- [#904](https://github.com/Shopify/shopify-app-template-remix/pull/904) bump `@shopify/app-bridge-react` to latest
-
## 2024.12.18

- [875](https://github.com/Shopify/shopify-app-template-remix/pull/875) Add Scopes Update Webhook
## 2024.12.05

- [#910](https://github.com/Shopify/shopify-app-template-remix/pull/910) Install `openssl` in Docker image to fix Prisma (see [#25817](https://github.com/prisma/prisma/issues/25817#issuecomment-2538544254))
- [#907](https://github.com/Shopify/shopify-app-template-remix/pull/907) Move `@remix-run/fs-routes` to `dependencies` to fix Docker image build
- [#899](https://github.com/Shopify/shopify-app-template-remix/pull/899) Disable v3_singleFetch flag
- [#898](https://github.com/Shopify/shopify-app-template-remix/pull/898) Enable the `removeRest` future flag so new apps aren't tempted to use the REST Admin API.

## 2024.12.04

- [#891](https://github.com/Shopify/shopify-app-template-remix/pull/891) Enable remix future flags.

## 2024.11.26

- [888](https://github.com/Shopify/shopify-app-template-remix/pull/888) Update restResources version to 2024-10

## 2024.11.06

- [881](https://github.com/Shopify/shopify-app-template-remix/pull/881) Update to the productCreate mutation to use the new ProductCreateInput type

## 2024.10.29

- [876](https://github.com/Shopify/shopify-app-template-remix/pull/876) Update shopify-app-remix to v3.4.0 and shopify-app-session-storage-prisma to v5.1.5

## 2024.10.02

- [863](https://github.com/Shopify/shopify-app-template-remix/pull/863) Update to Shopify App API v2024-10 and shopify-app-remix v3.3.2

## 2024.09.18

- [850](https://github.com/Shopify/shopify-app-template-remix/pull/850) Removed "~" import alias

## 2024.09.17

- [842](https://github.com/Shopify/shopify-app-template-remix/pull/842) Move webhook processing to individual routes

## 2024.08.19

Replaced deprecated `productVariantUpdate` with `productVariantsBulkUpdate`

## v2024.08.06

Allow `SHOP_REDACT` webhook to process without admin context

## v2024.07.16

Started tracking changes and releases using calver
