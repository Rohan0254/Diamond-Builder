# Diamond Builder Changelog

## 2027-01-01 — Nivoda Vendors (Default Off), Feed URL Privacy, Twice-Daily Auto-Sync & BYOR Strip Navigation
- **Default-Off Global Vendors (`prisma/schema.prisma`, `app/lib/store-config.js`, `app/lib/store-config.test.js`, `app/data/diamonds.js`, `app/routes/app.stone-center.jsx`, `app/routes/admin.stores.jsx`)**:
  - Added `defaultOff Boolean @default(false)` to `model Vendor` so global supplier feeds (such as the 4 Nivoda feeds: `NVD-N`, `NVD-LGN`, `NVD-CD`, `NVD-GEM`) appear for every existing store and new install while remaining **OFF** on storefronts by default until explicitly enabled.
  - Updated `resolveScopedVendorsForShop()` and `groupVendorsByProvider()` to require explicit inclusion in `enabledVendorIds` when `v.defaultOff === true`.
  - Fixed Super Admin `saveVendors` in `admin.stores.jsx` to always persist `enabledVendorIds` (preventing `defaultOff` vendors from flipping back OFF when all boxes are checked) and preserve `shippingDaysByVendor`.
  - Upserted all 4 global Nivoda `Vendor` records directly into MongoDB without committing any feed URLs to the repository.
- **Feed URL Privacy (`app/routes/app.stone-center.jsx`, `app/routes/admin.feeds.vendors.jsx`)**:
  - Masked raw `feedUrl` for global vendors in Stone Center (`feedUrl: ""`, `hasFeedUrl: false` when `!v.ownerShop`).
  - Stripped raw `feedUrl` from all Super Admin vendor loader responses (`vendors`, `viewVendor`, `editVendor`, `importVendor`), showing `"Configured (hidden for security)"` on view and preserving the stored MongoDB URL when the edit field is left blank.
- **Twice-Daily Automated Vendor Sync (`app/vendor-sync.server.js`, `app/routes/api.cron.sync-vendors.js`, `scripts/sync-global-vendors.mjs`, `app/vendor-sync.test.js`)**:
  - Added sequential global supplier sync (`mode: "full_sync"`, default 12-hour interval) reading `Vendor.feedUrl` strictly server-side from MongoDB with URL redaction in logs/responses.
  - Prevents duplicates via existing `(vendorId, stockId)` in-place upserts and skips vendors with active non-stale `RUNNING` imports (2-hour stale lock expiry) or recent syncs.
  - Exposed protected `GET`/`POST /api/cron/sync-vendors` (`CRON_SECRET` via `crypto.timingSafeEqual`) and CLI runner `scripts/sync-global-vendors.mjs` for VPS crontab scheduling (`0 0,12 * * *`).
- **BYOR Strip Step Navigation (`extensions/theme-extension/assets/byor-strip.js`, `extensions/theme-extension/assets/dr-builder.css`)**:
  - Unlocked Step 2 in Style 1 so **Choose a Diamond** and **Choose a Setting** are both always clickable in either order (matching Styles 2–5), keeping Step 3 disabled until both are selected.
  - Prevented reloading when clicking the current step across all 5 strip styles (`aria-current="step"`, `href="#"`, `onclick="return false;"`) and added `cursor: default` for `aria-current="step"` and `aria-disabled="true"` links.
- **CSV Upload UI Cleanup (`app/routes/app.stone-center.jsx`)**:
  - Restricted **Add CSV Feed** and **Feed Settings → Re-upload CSV** file inputs to `accept=".csv"` (`"Accepts .csv files"`) and replaced the full-width dropzone with a compact inline `Upload CSV` button with upload icon.

## 2026-12-31 — Unlimited Chunked CSV Upload & SaveBar Warning Fix
- **Chunked CSV Upload (`app/lib/csv-chunker.js`, `app/lib/csv-chunker.test.js`, `app/routes/app.stone-center.jsx`)**:
  - Removed the 5 MB CSV upload limit (`UPLOAD_LIMIT_MB = null` in `app/lib/plans.js` and bypassed stale DB `uploadLimitMb` checks in Stone Center).
  - Added `splitCsvIntoChunks()` (RFC 4180 quote-safe row splitting, header row prepended to every `~1.5 MB` chunk) with unit tests.
  - Added `import_csv_start`, `import_csv_chunk`, and `import_csv_finish` intents in Stone Center so 100,000-row CSVs upload sequentially without triggering `413 (Content Too Large)` through Dev Tunnels or proxies, showing live chunk/row progress (and chunk-specific error reporting) in both **Add CSV Feed** and **Feed Settings → Re-upload CSV**.
  - Reduced each import request to `250 KB` to keep database work bounded per Dev Tunnel request. A stable upload token makes start/job retries reuse the same vendor and import job, failed uploads can be retried from the same page, and a new feed is enabled on the storefront only after all chunks finish.
  - Routed every chunk through React Router's fetcher action protocol so embedded-app action responses are read as route data instead of the HTML document shell.
  - Auth failures return JSON to the uploader. A fingerprinted upload token lets the merchant reselect the same file after refreshing the page and safely retry the same import without creating a duplicate feed/job.
  - Upload tokens are now bound to the CSV and feed settings in memory as well as session storage. If an old token belongs to a different feed, the uploader creates a fresh session and retries the start request.
  - Increased `BATCH_SIZE` in `app/vendor-import.server.js` from `250` → `1000` (4× fewer MongoDB round trips per import).
  - Bounded **Preview CSV** payloads to the first `250 KB` chunk on large files, displayed the real total file row count, and rendered a compact scrollable preview table (`sampleNormalized`: thumbnail, SKU, shape/carat, color, clarity, cut, cert, price) plus missing-column warnings inside **Add CSV Feed**.
  - Replaced the raw browser file input in **Add CSV Feed** and custom HTML button in **Feed Settings → Re-upload CSV** with native Built for Shopify Polaris `<s-button variant="secondary" size="slim">` file-picker controls (`Choose File` / `Change File` / `Clear` / `Re-upload CSV`).
  - Updated the upload progress banner to show only a clean percentage indicator (`Uploading… X%`) with a progress bar (no row counts).
- **App Bridge Warning Fix (`app/routes/app.stone-center.jsx`)**:
  - Removed the boolean `discardConfirmation` prop on `<SaveBar id="wsc-stone-center-save-bar">` that triggered `"Unexpected value for attribute 'discardconfirmation' on <ui-save-bar>"`.

## 2026-12-30 — Stone Center Feed Settings Modal (Lead Time + CSV URL / Re-upload)
- **Vendor Settings Column & Modal (`app/routes/app.stone-center.jsx`)**:
  - Simplified the Vendors table to **Vendor | Stones | Actions | Edit | Storefront** using borderless `variant="tertiary"` inline controls (Built for Shopify table convention): removed duplicate `Sample [Sample]` badge, dropped `Lead Time` column, placed `Markup` / `Delete` in **Actions**, pencil edit (+ `Sync` on URL feeds) in **Edit**, and the `Storefront` toggle last.
  - Removed the **Copy to all** button from `MarkupSettingsModal.jsx` (keeping **Reset**).
  - Upgraded `wsc-shipping-modal` into a compact **Feed Settings** modal (`400px` for private CSV feeds, `360px` for non-CSV feeds) supporting **shipping lead time** (`5d`/`10d`/`15d`/`20d` presets) alongside:
    - **URL-based private CSV feeds**: editable **CSV Feed URL** input that saves and immediately re-syncs via `full_sync`.
    - **File-upload private CSV feeds**: displays the latest imported filename (batched `DiamondImport` query in loader) + **Re-upload CSV** button with upload icon to replace stones in-place via `full_sync`.
  - Added the `update_vendor_settings` action (keeping `save_vendor_shipping` compatible), enforcing `uploadLimitMb` and calling `clearCategoryFacetsCache()` on save.

## 2026-12-29 — Production Build Fix
- Removed repeated copies of four email functions that stopped the app from building, so every deploy since 27 Dec failed (`app/email.server.js`).

## 2026-12-29 — Delivery Time Management (Stone Center)

- **Delivery Helpers & Config (`app/lib/store-config.js`, `app/lib/store-config.test.js`)**:
  - Added `DEFAULT_SHIPPING_DAYS = 10`, `DELIVERY_DAY_PRESETS` (`1–5`, `1–10`, `1–15`, `1–20`, `Ignore`), `normalizeShippingDays()`, `normalizeMaxDeliveryDays()`, `resolveEffectiveDeliveryDays()`, and `formatShippingLabel()`.
  - Extended `normalizeVendorConfig()` to persist `shippingDaysByVendor` (defaulting cleanly to `10` days when unset) and updated `normalizeFilterConfig()` to normalize `"ignore"` / `""` / `null` to `null`.
- **Runtime Filtering & Precedence (`app/data/diamonds.js`)**:
  - Updated `queryDiamonds()` delivery filter so stones without an explicit `maxDeliveryDays` inherit their vendor's `shippingDays` (fallback `10`) using `where.AND` + `eligibleVendorIds`.
  - Attached resolved `deliveryDays` to every stone returned by `queryDiamonds()` and `getStoreDiamondById()`.
- **Merchant Admin UI (`app/routes/app.stone-center.jsx`)**:
  - Replaced the `Delivery Speed` dropdown inside **Filter Settings** with a **Delivery Days by Supplier** pill selector (`1–5` | `1–10` | `1–15` | `1–20` | `Ignore`) and `<InfoIconButton />` tooltip.
  - Added **Shipping Days** input (default `10`, validated integer `>= 1`) aligned on a 2-column grid inside **Add CSV Feed**, plus a clean **Shipping** column (`{n} days` button with edit icon) that opens a compact `360px` Polaris-styled **Shipping Lead Time** modal (`wsc-shipping-modal`) with a vendor pill badge, inline `days` suffix input, single-row `5d` / `10d` / `15d` / `20d` presets, flat `#303030` primary buttons, dirty-state disabled **Save**, and `save_vendor_shipping` action (clearing facets cache on save).
  - Preserved `shippingDaysByVendor` across `toggle_vendor`, `toggle_sample`, `import_csv`, and `delete_vendor` (removing deleted vendor entries).
- **Vendor Diamonds Modal (`app/components/VendorDiamondsModal.jsx`, `app/routes/app.stone-center.jsx`)**:
  - Made the **Stones** count cell in the Vendors table clickable, opening a paginated, searchable modal showing each diamond's thumbnail image (with SVG fallback), title/SKU, configuration specs (carat, color, intensity, gem type, clarity, cut, polish, symmetry, fluorescence), certificate/report #, retail price, and shipping lead time.
  - Added the store-scoped `list_vendor_diamonds` action (24 stones per page, bounded `select` projection, applying `applyStorePricing` for non-private vendors and `resolveEffectiveDeliveryDays`).
- **Stone Center Cleanup (`app/lib/store-config.js`, `app/routes/app.stone-center.jsx`, `app/components/MarkupSettingsModal.jsx`)**:
  - Removed the `Free` plan badge and redundant top **Configure Pricing** button from Stone Center, removed **Delivery Days by Supplier** from Filter Settings (now managed per vendor via the Shipping column and modal), replaced the redundant **Category** column with **Actions**, and enabled per-row **Markup** on Sample diamonds (replacing the `—` dash).
- **Storefront Display (`extensions/theme-extension/assets/byor-strip.js`, `extensions/theme-extension/assets/diamond-view.js`, `app/lib/storefront-customization.js`, `app/routes/app.stone-center.jsx`)**:
  - Added backend `showDeliveryDate` toggle (default `false`) in `StoreSetting.customization` and Stone Center (`Show delivery date on PDP`), synced to Shopify metafields via `syncStoreSettingMetafield`.
  - **Diamond Detail Page**: Shows the delivery box below the action buttons row only when `showDeliveryDate` is enabled (`Est. delivery by [Date] · [X] business days` / `Free insured shipping · Certified authenticity`, no returns copy).
  - **Review Page**: Shows the **Estimated Delivery** row directly above **Add Complete Ring to Cart** (`Est. delivery by [Date]` + `Free insured shipping`) and `Insured Shipping · Certified Authenticity` below the button (no returns copy).

## 2026-12-29 — Sticky BYOR Strip Navbar Fix, Markup Modal Redesign & Cleanup

- **Markup & Retail Pricing Modal (`app/components/MarkupSettingsModal.jsx`, `app/lib/markup-tiers.js`, `app/lib/plans.js`, `app/lib/store-config.js`, `app/routes/app.stone-center.jsx`)**:
  - Replaced the `"All Stones"`-first markup modal with a Built for Shopify Polaris left-sidebar category navigation modal covering all 5 independent categories (`Natural Diamonds`, `Lab Grown Diamonds`, `Colored Diamonds`, `Natural Colored Diamonds`, `Gemstones`) with live status pills (`35%`, `3 Tiers`, `Off`), CSV-exclusion banner & sidebar footer note, master toggle, Quick Presets, auto-chaining tier table (`From`/`To`/`Markup (%)`/`Multiplier`/Delete), side-by-side **Round Retail Prices** & **Strikethrough Compare-At Discounts** cards, and sticky **Live Price Simulator** footer.
  - Added pure decimal-safe helpers (`chainFrom`, `rechainTiers`, `handleTierBlur`, `handleDeleteTier`, `simulateStonePrice`, `enforceMarkupPlanLimits`) with unit tests (`app/lib/markup-tiers.test.js`) fixing all 5 V2 bugs (dynamic rounding copy, `Carat Weight (ct)` label, `+0.01` overflow fallback with `null` guard, Round-Off/Strikethrough active when `marginStatus === false`, and index-1 delete re-chaining).
  - Restyled `MarkupSettingsModal.jsx` to match the compact mockup design (charcoal active sidebar bar, green tier pills, bordered `Copy to all` / `Reset` icon buttons, pill `Presets`, joined `#1A1A1A` `Apply On` segmented control, `%`-suffixed markup inputs, `Above max tier:` select, side-by-side `Round Prices` & `Compare-At` cards, slim `Simulate:` bar with emerald profit readout, native sticky `Cancel` / `Save Markup` footer).
  - Upgraded the Stone Center top summary card (`app/routes/app.stone-center.jsx`): replaced the stale global `Store Markup` KPI with accurate `Markup Rules` (`X / 5` active) and `Plan` badges, and moved **Configure Pricing**, **Filter Settings**, and **Add CSV Feed** into an always-visible inline action group inside the card so buttons are never clipped in the `<s-page>` title bar.
  - Simplified `MarkupSettingsModal.jsx`, `markup-tiers.js`, and `plans.js`: removed `$/ct` (`ppc`) mode (safely normalizing legacy configs to `price`), removed the 3-way `overflowPolicy` dropdown in favor of always inheriting the last tier (`Above {lastTo} uses the last tier's {lastMargin}% markup.`), removed Quick Presets, removed `.99` rounding (keeping `$10` / `$50` / `$100`), made the simulator `ct` input visible only in `Carat (ct)` mode, and unlocked both `%` & `Flat $` Compare-At on `Basic` and `Advance`.
  - Added `markupLimits` to `app/lib/plans.js` (`free` / `basic` / `advance`) and enforced limits in both the modal UI (with `Upgrade` badges) and the server-side `save_pricing` action, and skipped markup on CSV-uploaded private stones in `applyStorePricing()`.
- **Sticky BYOR Strip Stacking & Offset (`extensions/theme-extension/assets/dr-builder.css`, `byor-strip.js`)**:
  - Expanded header `z-index: 40 !important` selectors to include Shopify OS 2.0 header wrappers (`.shopify-section-group-header-group`, `.section-header`, `[id$="__header"].shopify-section`) so the theme navbar stays above `.wsc-strip--sticky` (`z-index: 25`).
  - Removed the lagging `transition: top 0.14s ease-out` on `.wsc-strip--sticky`, added `MutationObserver` + `transitionend` syncing on header wrappers, published `--wsc-sticky-top` and `--wsc-strip-height` on `:root`, and replaced the hardcoded side-filter column `top: 104px` with `calc(var(--wsc-sticky-top, 0px) + var(--wsc-strip-height, 84px) + 16px)`.
- **BYOR Flows (`extensions/theme-extension/assets/byor-strip.js`)**:
  - Switched **Change** / **Edit** buttons across Styles 1, 3, 4 and the Review summary box to `data-wsc-change="diamond|setting"`: clicking **Change** resolves the saved category/collection URL first, clears only the selected part being changed (preserving the paired item and updating step order), re-renders immediately, and navigates (or scrolls smoothly on the same listing). Also wired completed step links in **Style 2** and **Style 5** to `data-wsc-change` and added a **Start Over** link to **Style 5** when an item is selected.
  - Added `normalizePathname()`, `resolveDiamondListingUrl()`, and `resolveSettingCollectionUrl()` so changing a diamond returns to its own category page (`natural`, `lab`, `gemstones`, `colored`, `naturalColored`), changing a setting returns to its saved `collectionUrl`, and same-page changes smoothly scroll to the catalog grid.
  - Updated `Choose This Setting` to record `collectionUrl` and `setStartWithFlow("setting")` (when chosen first), updated `chooseDiamond()` to record `pageType`, append `&from=<pageType>` to `detailUrl`, and set `setStartWithFlow("diamond")` (when chosen first), and fixed `openDiamondSelectedPopup()` so replacing a diamond when a setting is already paired always routes straight to Review.
- **Dead Code Removal & Render Guards (`extensions/theme-extension/assets/byor-strip.js`)**:
  - Removed the duplicate `setStartWithFlow()` definition and two unreachable `if (false && ...)` blocks (~145 lines of disabled inline setting filter bar and setting-only fallback button).
  - Guarded `:root` token application (`rootTokensApplied`) and `strip.innerHTML` writes (`strip.dataset.wscMarkup`) against redundant updates, and consolidated `[data-wsc-start-with]` clicks into the single delegated listener.

## 2026-12-27 — Touch & Small Screen Fixes

- Small controls (Change / Start Over links, info icons, Back to All, color and clarity grades) have larger tap areas on touch screens (`dr-builder.css`, `app/components/InfoIconButton.jsx`).
- Diamond card buttons no longer slide open when tapped; the slide-open label stays on desktop hover.
- The Detail page's floating bar is also slim on tablets, and its four thumbnails stay in one row at 320px.
- Step strip style 2 fits phones without swiping; only a long stone or ring name is shortened.
- `/embed/diamonds`: the list table scrolls inside its own box, and **Previous** / **Next** work again (`app/routes/embed.diamonds.jsx`).

## 2026-12-26 — Responsive Fixes Across Storefront & Admin

- Removed the vendor search box; the category buttons filter the list (`app/routes/app.stone-center.jsx`).

## 2026-12-25 — Plan Features

- Plans no longer list "Sample diamonds included", and the plan comparison has no sample diamonds row (`app/lib/plans.js`, `Plan` collection).

## 2026-12-25 — Rate Us

- The Dashboard's top bar has a **Rate Us** button that opens Shopify's review window. When Shopify doesn't allow it, a message says why and links to the App Store page once the app is listed (`app/components/useReviewRequest.js`, `app/routes/app.review-link.jsx`).
- The Dashboard also asks for a review every 3 days until the merchant leaves one, starting 3 days after the first visit and only while the builder is live (`app/lib/review-prompt.js`). Shopify shows its window at most once in 60 days and 3 times a year.

## 2026-12-25 — Upgrade Button

- Stores on the Free plan see an **Upgrade** button in the Dashboard's top bar that opens the Plan page (`app/routes/app._index.jsx`, `app/routes/app.jsx`).
- App embed messages no longer include the theme's name.

## 2026-12-25 — Black Accent Color

- The default accent color is now `#1A1A1A` (**Obsidian**), which replaces the Champagne choice (`app/lib/storefront-customization.js`). Stores that saved a color keep it.

## 2026-12-25 — Live Status

- The Dashboard shows a green **Live** badge next to its title in Shopify's top bar instead of the green bar. If the builder isn't live, a message says what to do (`app/lib/setup-status.js`).
- The app embed is checked when the Dashboard opens and again when the merchant returns to its tab (`app/routes/app.embed-status.jsx`). Checking no longer discards unsaved changes.

## 2026-12-25 — Dashboard Setup

- **Step 2** now only holds the ring collections; the visible diamond categories have their own card (`app/routes/app._index.jsx`).
- Additional strip collections are a dropdown with checkboxes that shows what is chosen (`app/components/CollectionMultiSelect.jsx`). Changing the primary collection replaces it instead of keeping the old one as an additional collection.
- Added a View button for the primary collection.
- Removed the storefront switch and **Sync Storefront Pages**. A paused builder can be turned on from the banner, and a deleted builder page is created again when the app is next opened.

## 2026-12-25 — Ring Review Variant

- The review page shows the ring's metal or color when it has that option, and no longer shows "Default Title" (`byor-strip.js`, `dr-builder.liquid`).
- The review page keeps the ring variant the shopper picked, with its price. It used to switch back to the default variant.

## 2026-12-25 — No Free Trial

- Paid plans no longer have a 14-day free trial (`app/lib/plans.js`). The plan page only mentions a trial when a plan's stored `trialDays` is above 0.
- The Free card shows the **Current plan** tag when no paid plan is active (`app/routes/app.plan.jsx`).

## 2026-12-25 — CSV Import Fix

- **CSVs with extra columns import again (`app/vendor-import.server.js`)**: A column the app doesn't know, such as `markupPrice`, made the whole import fail. Those columns are now ignored.
- A feed whose first import fails is no longer left behind empty, and syncing a feed now reports the real result (`app/routes/app.stone-center.jsx`).
- Removed the **All** tab from the Stone Center vendor list.

## 2026-12-25 — Honest Plans & Own Diamond Limits

- **Plan text (`app/lib/plans.js`)**: Removed features the app doesn't have (earring and pendant builders, AI score, Nivoda, engraving, logo removal, add-ons, CSS, language manager) from the plans and comparison table.
- **Own diamond limits (`app/data/own-diamond-limits.js`)**: Free shows 10% of each of the store's own feeds, Basic up to 1,000 stones in total, Advance all. Applied to listings, filters, detail pages, recent activity and the cart.
- **CSV upload limit**: 5 MB, checked in the browser and on the server.
- **Plan page** opens on yearly prices, except for merchants already paying monthly.

## 2026-12-25 — Automatic Deploy Retry

- A failed VPS deploy is re-run automatically on a new GitHub runner, up to 3 attempts (`.github/workflows/retry-deploy.yml`). An unreachable VPS now fails in about a minute instead of over two.

## 2026-12-25 — Shorter Cart Line Details

- Cart lines no longer list the report number, shape, carat, color, clarity, cut, measurements, diamond price, setting price, combined total or detail link (`byor-strip.js`). The title, SKU, certificate lab and paired setting stay, and the full specs remain on the diamond's Shopify product.

## 2026-12-25 — Retail Price Filter & Sorting, Remove Button, Unused Switches

- **Price filter, sorting and slider range (`app/lib/retail-price-query.js`, `app/data/diamonds.js`)**: These now use the store's marked-up price instead of the supplier price. One store-wide markup is converted to a supplier price range so the `price` index still applies; supplier, category or tiered markups are calculated in MongoDB. Stone Center price limits now also apply to the marked-up price.
- **Removing a chosen diamond or setting (`byor-strip.js`)** and **Choose Setting on recommended diamond cards (`diamond-view.js`)**: Both called functions that didn't exist.
- **Removed the "Complimentary Engraving" and "Verified Customer Reviews" switches** from Customize, its preview and Sidekick, because the storefront never used them.

## 2026-12-25 — App Renamed to WS Diamond Ring Builder

- The login page, Help page, FAQ and cart error text now use the app's new name. The theme app embed is still called **Diamond Ring Builder**, as shown in the theme editor.

## 2026-12-25 — App Store Review Fixes, Signed Cart Requests & Consistent Markup

- **Signed cart requests (`app/routes/api.proxy.cart-prepare.js`, `shopify.app.toml`, `byor-strip.js`)**: The public `/api/cart-prepare` endpoint is removed. The storefront now calls `/apps/diamond-builder/cart-prepare` through the Shopify app proxy, and the shop comes from Shopify's signature. Ring names come from Shopify, and product lookup by SKU only matches products this app created.
- **Markup applied everywhere (`app/data/diamonds.js`, `app/data/cart-jit.js`, `app/routes/api.diamonds.js`, `app/routes/api.sidekick.js`)**: The detail page, recent activity, cart and Sidekick search now use the store's marked-up price and vendor selection, like the listing. `/api/diamonds` and `/embed/diamonds` return no stones without an installed `shop`, so supplier prices are not public.
- **No uncharged diamonds**: The `properties_only` fallback is removed. If a diamond has no price or its Shopify product can't be created or published, nothing is added to the cart and the shopper sees why.
- **No built-in store promises (`diamond-view.js`, `byor-strip.js`, `DetailReviewPreview.jsx`)**: Removed fixed shipping, returns, warranty, gift and delivery-date claims that merchants never entered.
- **App Store requirements**: `/auth/login` no longer asks for a shop domain, and the Brevo chat loads after App Bridge (`app/lib/chat-widget.js`).
- **Scopes**: Removed unused `write_metaobjects` and `write_metaobject_definitions` (and the template's example metaobject); added `write_app_proxy`.

## 2026-12-25 — Storefront Config Guard for Products Without an Image

- **Missing featured image (`extensions/theme-extension/blocks/dr-builder.liquid`)**: `__WSC_DR_CONFIG__.product.image` now outputs an empty string when a product has no featured image, instead of passing a blank value to `image_url`, which could output a Liquid error into the inline config script.
  \=======

## 2026-12-26 — Responsive Fixes Across Storefront & Admin

- **Storefront (`dr-builder.css`, `diamond-structure-3d.js`)**: On phones the floating Detail CTA shows only its button, listing card actions wrap below the price when space is tight, stacked BYOR strip cells no longer clip "Change" and the total, and the 2D/3D structure viewer keeps its controls, measurements, and anatomy row clear of each other.
- **Merchant admin (`app.customize.jsx`, `app.stone-center.jsx`)**: The Customize page no longer overflows below 420px, Stone Center overview figures wrap, and range-limit, pricing-tier, and custom-field rows reflow in narrow modals.
- **Super admin (`app/lib/admin/styles.js`)**: Below 900px the menu is one swipeable row beside a compact account bar, and the Diamonds filter buttons stay inside their card at 901–1100px.

## 2026-12-26 — Customize Preview Runs the Real Storefront UI

- **Live preview (`app/components/CustomizePreviewPane.jsx`, `app/features/storefront-preview/boot.js`, `app/lib/storefront-preview.js`, `app/routes/storefront-preview.js`, `app/routes/storefront-preview_.assets.$file.js`)**:
  - Replaced the hand-drawn Listing / Detail / Review mock-ups with an iframe that loads the unmodified theme-extension scripts and `dr-builder.css` with the unsaved draft, real store stones, and one real ring setting, at true device width (1280px / 375px).
  - Shopper storage, cart calls, and navigation are sandboxed inside the preview. Sample stones or a sample ring appear only when the store has none.
- **Shared payload (`app/data/store-setting.js`)**: Extracted `buildStorefrontSettingPayload()` so the Shop Metafield and the preview use the same settings object.

## 2026-12-26 — Customize Settings Applied on the Storefront & Mobile Detail Width

- **Settings that were saved but ignored (`extensions/theme-extension/assets/byor-strip.js`)**: `resolveCustomization()` now passes through `defaultStartWith`, `certificateLogos`, `showSimilarDiamonds`, `showRecentlyViewed`, `showRecentActivity`, and `showDetailExtras`.
- **Start with Setting in every strip style (`byor-strip.js`)**: Strip styles 2, 3, and 4 now order, number, and highlight their steps from the start-with flow, matching styles 1 and 5.
- **Change / Remove / Start Over (`byor-strip.js`)**: Added the missing `setStartWithFlow()` helper; its absence threw an error that stopped the strip from refreshing after a selection was cleared.
- **Mobile Detail width (`dr-builder.css`)**: `.wsc-pdp-hero` uses `minmax(0, 1fr)` and the trust badges wrap, so the page no longer scrolls sideways at 375px.

## 2026-12-25 — Stone Center Vendors

- Removed the vendor search box; the category buttons filter the list (`app/routes/app.stone-center.jsx`).

## 2026-12-25 — Plan Features

- Plans no longer list "Sample diamonds included", and the plan comparison has no sample diamonds row (`app/lib/plans.js`, `Plan` collection).

## 2026-12-25 — Rate Us

- The Dashboard's top bar has a **Rate Us** button that opens Shopify's review window. When Shopify doesn't allow it, a message says why and links to the App Store page once the app is listed (`app/components/useReviewRequest.js`, `app/routes/app.review-link.jsx`).
- The Dashboard also asks for a review every 3 days until the merchant leaves one, starting 3 days after the first visit and only while the builder is live (`app/lib/review-prompt.js`). Shopify shows its window at most once in 60 days and 3 times a year.

## 2026-12-25 — Upgrade Button

- Stores on the Free plan see an **Upgrade** button in the Dashboard's top bar that opens the Plan page (`app/routes/app._index.jsx`, `app/routes/app.jsx`).
- App embed messages no longer include the theme's name.

## 2026-12-25 — Black Accent Color

- The default accent color is now `#1A1A1A` (**Obsidian**), which replaces the Champagne choice (`app/lib/storefront-customization.js`). Stores that saved a color keep it.

## 2026-12-25 — Live Status

- The Dashboard shows a green **Live** badge next to its title in Shopify's top bar instead of the green bar. If the builder isn't live, a message says what to do (`app/lib/setup-status.js`).
- The app embed is checked when the Dashboard opens and again when the merchant returns to its tab (`app/routes/app.embed-status.jsx`). Checking no longer discards unsaved changes.

## 2026-12-25 — Dashboard Setup

- **Step 2** now only holds the ring collections; the visible diamond categories have their own card (`app/routes/app._index.jsx`).
- Additional strip collections are a dropdown with checkboxes that shows what is chosen (`app/components/CollectionMultiSelect.jsx`). Changing the primary collection replaces it instead of keeping the old one as an additional collection.
- Added a View button for the primary collection.
- Removed the storefront switch and **Sync Storefront Pages**. A paused builder can be turned on from the banner, and a deleted builder page is created again when the app is next opened.

## 2026-12-25 — Ring Review Variant

- The review page shows the ring's metal or color when it has that option, and no longer shows "Default Title" (`byor-strip.js`, `dr-builder.liquid`).
- The review page keeps the ring variant the shopper picked, with its price. It used to switch back to the default variant.

## 2026-12-25 — No Free Trial

- Paid plans no longer have a 14-day free trial (`app/lib/plans.js`). The plan page only mentions a trial when a plan's stored `trialDays` is above 0.
- The Free card shows the **Current plan** tag when no paid plan is active (`app/routes/app.plan.jsx`).

## 2026-12-25 — CSV Import Fix

- **CSVs with extra columns import again (`app/vendor-import.server.js`)**: A column the app doesn't know, such as `markupPrice`, made the whole import fail. Those columns are now ignored.
- A feed whose first import fails is no longer left behind empty, and syncing a feed now reports the real result (`app/routes/app.stone-center.jsx`).
- Removed the **All** tab from the Stone Center vendor list.

## 2026-12-25 — Honest Plans & Own Diamond Limits

- **Plan text (`app/lib/plans.js`)**: Removed features the app doesn't have (earring and pendant builders, AI score, Nivoda, engraving, logo removal, add-ons, CSS, language manager) from the plans and comparison table.
- **Own diamond limits (`app/data/own-diamond-limits.js`)**: Free shows 10% of each of the store's own feeds, Basic up to 1,000 stones in total, Advance all. Applied to listings, filters, detail pages, recent activity and the cart.
- **CSV upload limit**: 5 MB, checked in the browser and on the server.
- **Plan page** opens on yearly prices, except for merchants already paying monthly.

## 2026-12-25 — Automatic Deploy Retry

- A failed VPS deploy is re-run automatically on a new GitHub runner, up to 3 attempts (`.github/workflows/retry-deploy.yml`). An unreachable VPS now fails in about a minute instead of over two.

## 2026-12-25 — Shorter Cart Line Details

- Cart lines no longer list the report number, shape, carat, color, clarity, cut, measurements, diamond price, setting price, combined total or detail link (`byor-strip.js`). The title, SKU, certificate lab and paired setting stay, and the full specs remain on the diamond's Shopify product.

## 2026-12-25 — Retail Price Filter & Sorting, Remove Button, Unused Switches

- **Price filter, sorting and slider range (`app/lib/retail-price-query.js`, `app/data/diamonds.js`)**: These now use the store's marked-up price instead of the supplier price. One store-wide markup is converted to a supplier price range so the `price` index still applies; supplier, category or tiered markups are calculated in MongoDB. Stone Center price limits now also apply to the marked-up price.
- **Removing a chosen diamond or setting (`byor-strip.js`)** and **Choose Setting on recommended diamond cards (`diamond-view.js`)**: Both called functions that didn't exist.
- **Removed the "Complimentary Engraving" and "Verified Customer Reviews" switches** from Customize, its preview and Sidekick, because the storefront never used them.

## 2026-12-25 — App Renamed to WS Diamond Ring Builder

- The login page, Help page, FAQ and cart error text now use the app's new name. The theme app embed is still called **Diamond Ring Builder**, as shown in the theme editor.

## 2026-12-25 — App Store Review Fixes, Signed Cart Requests & Consistent Markup

- **Signed cart requests (`app/routes/api.proxy.cart-prepare.js`, `shopify.app.toml`, `byor-strip.js`)**: The public `/api/cart-prepare` endpoint is removed. The storefront now calls `/apps/diamond-builder/cart-prepare` through the Shopify app proxy, and the shop comes from Shopify's signature. Ring names come from Shopify, and product lookup by SKU only matches products this app created.
- **Markup applied everywhere (`app/data/diamonds.js`, `app/data/cart-jit.js`, `app/routes/api.diamonds.js`, `app/routes/api.sidekick.js`)**: The detail page, recent activity, cart and Sidekick search now use the store's marked-up price and vendor selection, like the listing. `/api/diamonds` and `/embed/diamonds` return no stones without an installed `shop`, so supplier prices are not public.
- **No uncharged diamonds**: The `properties_only` fallback is removed. If a diamond has no price or its Shopify product can't be created or published, nothing is added to the cart and the shopper sees why.
- **No built-in store promises (`diamond-view.js`, `byor-strip.js`, `DetailReviewPreview.jsx`)**: Removed fixed shipping, returns, warranty, gift and delivery-date claims that merchants never entered.
- **App Store requirements**: `/auth/login` no longer asks for a shop domain, and the Brevo chat loads after App Bridge (`app/lib/chat-widget.js`).
- **Scopes**: Removed unused `write_metaobjects` and `write_metaobject_definitions` (and the template's example metaobject); added `write_app_proxy`.

## 2026-12-25 — Storefront Config Guard for Products Without an Image

- **Missing featured image (`extensions/theme-extension/blocks/dr-builder.liquid`)**: `__WSC_DR_CONFIG__.product.image` now outputs an empty string when a product has no featured image, instead of passing a blank value to `image_url`, which could output a Liquid error into the inline config script.

## 2026-12-09 — PDP Media Gallery Polish & Glassmorphic On-Hand Ring Try-On UI

- **Full-Bleed Photo, Loupe360 Auto-Rotate & Rail Cleanup (`extensions/theme-extension/assets/diamond-view.js`, `dr-builder.css`)**:
  - Renamed **HD Photo** labels to **Photo** with icon-only uniform-size thumbnail cards (`72×72` desktop, `64×64` mobile), full-bleed edge-to-edge diamond photo cropping (`object-fit: cover`, `transform: scale(1.10)` from `center top` to remove bottom whitespace), and moved **Certificate** to the last thumbnail slot.
  - Updated the floating **`360°`** stage toggle to append `/true` to Loupe360 video URLs (`https://loupe360.com/diamond/<id>/video/<w>/<h>/true?...`) so 360° videos auto-rotate immediately when opened, and enabled auto-rotate by default on the **3D Structure** canvas.
- **Glassmorphic On-Hand Ring Try-On Overlay (`extensions/theme-extension/assets/diamond-view.js`, `dr-builder.css`)**:
  - Replaced the vertical Skin Tone drawer and multi-element Carat slider bar with compact frosted-glass overlay pills (`.wsc-hand-glass`): top-left zoom toggle (`.wsc-hand-expand-btn`), top-right horizontal **Skin Tone** pill (`.wsc-hand-tone-pill`, starting at `skinTone: 0` for the first tone), and bottom single-row calibrated **Carat** ruler pill (`.wsc-hand-carat-pill`, `0.2`–`6.0` ct in `0.05` ct steps with 31 ticks, pointer drag, and keyboard arrow support).
  - Rendered the ruler thumb as a `<span class="wsc-hand-ruler-thumb">` with `display: block !important` so Shopify theme `div:empty { display: none; }` rules do not hide it.
  - Removed the fixed `540px` / `460px` height override on `.wsc-pdp-stage--hand` so all PDP media stages share the same `aspect-ratio: 1 / 1; max-height: 540px;` dimensions without layout shift or flickering when switching thumbnails.

## 2026-12-08 — Interactive 2D Studio, Transparent Stage & In-Place PDP Tab Switching

- **Interactive 2D Diamond Structure Studio (`extensions/theme-extension/assets/diamond-structure-3d.js`, `dr-builder.css`, `app/components/CustomizePreviewPane.jsx`)**:
  - Replaced `mount2DStage` with `build2DSvgMarkup()` rendering enlarged, interactive `<svg>` diagrams (`R = 128` Top View, `sideW = 296` Side Profile) across all supported diamond shapes, with directional crystal shading (`crystal`) and dark radial glow (`obsidian`).
  - **Strict Attribute Filtering & Compact Labels**: Anatomy pills (`buildAnatomyItems`) and CAD dimension callouts show only attributes that exist on the selected diamond. Added `formatShortGirdle()` (`Med–Sl. Thick`, `V. Thin`, etc.) and positioned the Side Profile `Girdle` label cleanly outside the pavilion with a leader line inside the `460 × 360` viewBox.
  - **Always-On Measurements & Zero-Jiggle Tooltip**: Removed the 2D toggle toolbar so measurements and facet geometry always display cleanly, shortened anatomy descriptions, and locked `.wsc-2d-tooltip` to a fixed single-line height (`18px`) with ellipsis overflow so hovering facets never shifts the diagram.
  - **Transparent Page-Inherited Stage**: Updated `.wsc-pdp-stage--diagram`, `.wsc-pdp-stage--3d`, `.wsc-3d-shell`, `.wsc-3d-toolbar`, `.wsc-3d-viewport`, `.wsc-3d-anatomy-row`, `.wsc-2d-shell`, `.wsc-2d-footer`, and light `STYLES_2D` canvases (`svgBg: "transparent"`) to inherit the Shopify theme's main background color.
  - **Feature-Prefixed Extension Assets (`extensions/theme-extension/assets/`, `dr-builder.liquid`, `AGENTS.md`)**: Renamed extension images with `<feature>-<subfeature>-<name>.<ext>` prefixes (`detail-onhand-model.png`, `detail-onhand-ring-band.png`, `detail-onhand-diamond-*.png`, `detail-cert-*.svg`) to group assets cleanly by feature while keeping `extensions/theme-extension/assets/` flat for Shopify CLI `asset_url` compatibility.
- **Simplified Detail Page Media Rail & Legacy `360°` Removal (`extensions/theme-extension/assets/diamond-view.js`, `dr-builder.css`)**:
  - Removed the duplicate legacy `360°` interactive diamond canvas (`#wsc-pdp-360-stage`, `#wsc-pdp-3d-canvas`, `wire360Stage`, `stop360Loop`, `Studio`/`Fire`/`Loupe` lighting, `Auto Spin`, and `.wsc-stage-360`/`.wsc-3d-bottom-bar`/`.wsc-rail-360-tag` CSS), keeping only **HD Photo** (default), **View Size (On-Hand)**, **Structure** (`3D Structure` or `Top View` / `Side View`), and **Certificate** in the Detail Page rail.
  - Made **HD Photo** (`wsc-pdp-stage--hd`, `padding: 0`, `object-fit: cover`) fill the full media panel edge-to-edge, added a floating **`360° View`** / **`HD Photo`** stage toggle when `diamond.video` exists to switch in-place to a full-bleed 360° Loupe `<iframe>`/`<video>`, and upgraded `.wsc-pdp-gallery--bottom` / `.wsc-pdp-rail--bottom` and mobile rails into clean evenly-spaced thumbnail cards.
- **In-Place Detail Page Tab Switching (`extensions/theme-extension/assets/diamond-view.js`)**:
  - Added `swapDetailMediaStage()` and `activateDetailMediaStage()` so clicking any PDP thumbnail tab (`360° View`, `HD Photo`, `Top View`, `Side View`, `3D Structure`, `On-Hand`) or toggling 360° mode swaps only `.wsc-pdp-stage` in-place instead of calling `renderDetailView()` and re-fetching `/cart.json`.
- **Customize Preview & `Dark Obsidian Polish` 3D Style (`app/lib/storefront-customization.js`, `extensions/sidekick-actions/tools.json`, `extensions/theme-extension/assets/byor-strip.js`, `app/components/CustomizePreviewPane.jsx`)**:
  - Replaced `glass` with `dark_polish` (`Dark Obsidian Polish`) paired with 2D `obsidian` (legacy `"glass"` normalizes safely to `"crystal"`).
  - Enlarged `DetailReviewPreview`, added `wscStructFade` 2D↔3D transition animations, and added interactive 2D facet/pill hover highlighting in Customize.

## 2026-12-07 — Interactive On-Hand Ring & Diamond Size Visualizer

- **Photorealistic Hand, Band & Diamond Assets (`extensions/theme-extension/assets/`, `extensions/theme-extension/blocks/dr-builder.liquid`)**:
  - Added transparent studio PNG assets: `model-hand.png`, `ring-band.png` (shallow wrap-around platinum solitaire arch), and shape-specific top-down diamonds (`diamond-round.png`, `diamond-emerald.png`, `diamond-oval.png`, `diamond-princess.png`, `diamond-pear.png`, `diamond-cushion.png`, `diamond-marquise.png`).
  - Exposed `modelHandUrl`, `ringBandUrl`, and `handDiamondUrls` via `asset_url` inside `window.__WSC_DR_CONFIG__` in `dr-builder.liquid`.
- **Interactive On-Hand Visualizer (`extensions/theme-extension/assets/diamond-view.js`, `dr-builder.css`)**:
  - Replaced the static SVG hand in the Diamond Details **On-Hand** tab with `renderOnHandStageHtml` and `wireOnHandStage`.
  - **Model Hand Mode**: Anchors the platinum band (`1.04×` finger width at `left: 35.15%`, `top: 38.2%`) with metallic claw prongs (`getRingProngsSvg`) and a subtle focus ring. Scales the stone proportionally to real-world millimeter dimensions (`getHandDiamondMm`: $6.5 \times \sqrt[3]{\text{Carat}}$ with shape aspect ratios in `HAND_SHAPE_RATIOS`).
  - **Skin Tone Drawer (Top-Right)**: Collapsible vertical gradient slider (`0–100`) applying `getSkinToneCssFilter` directly to the transparent `model-hand.png` without darkening the studio backdrop.
  - **Carat Size Slider (Bottom)**: Range `0.2` to `6.0` ct (`step="0.01"`) with ticks (`0.5, 1, 2, 3, 4, 5, 6`), a hollow diamond marker at the stone's actual carat weight, a live floating badge showing carat & millimeter size, and a **Reset (`↺`)** button.
  - **US Ring Size Selector (Bottom-Right)**: `US 4.0`–`US 10.5` selector recalculating `pxPerMm` dynamically (`getHandCanvasDims`).
  - **Your Hand Mode (Top-Left Toggle)**: Supports photo upload or live camera capture (`getUserMedia`), pointer drag-to-position, and **Rotate** (`-45°` to `45°`) + **Calibrate** (`0.5×` to `2.0×`) controls.
  - **Expand / Fullscreen (Bottom-Left)**: Opens a synced lightbox modal (`#wsc-hand-fullscreen-modal`).

## 2026-12-06 — Stone Center, Markup Modal, Multi-Collection BYOR & Page Width

- **2D & 3D Diamond Structure Viewer (`app/lib/storefront-customization.js`, `app/routes/app.customize.jsx`, `extensions/sidekick-actions/tools.json`, `extensions/theme-extension/assets/diamond-structure-3d.js`, `extensions/theme-extension/assets/diamond-view.js`, `extensions/theme-extension/blocks/dr-builder.liquid`, `extensions/theme-extension/assets/dr-builder.css`)**:
  - Added `diamondStructureView` (`3d` | `2d`), `diamond3dStyle` (`crystal` | `dark_polish` | `polish` | `blueprint`), and `diamond2dStyle` (`blueprint` GIA Blueprint | `minimal` Luxury Minimalist | `crystal` Crystal Shaded 2D | `obsidian` Dark Obsidian) to Customize → Detail & Review Pages (with an enlarged Detail Page live preview featuring camera presets, anatomy chips, and 2D↔3D transition animations) and Sidekick AI (`customize_storefront_ui`). Style selection is controlled solely from Customize (no storefront style switcher).
  - Integrated the **2D Diamond Structure Studio** interactive SVG **Top View** / **Side View** renderer (`mount2DStage`, `build2DSvgMarkup`) and the interactive Three.js **3D Structure** canvas (`mount3DStage`) directly into the Detail Page media stage (`wsc-pdp-media-col` / `wsc-pdp-stage`), automatically omitted for Gemstones.
  - Upgraded the 2D viewer with interactive facet hovering & clicking (`Table`, `Crown`, `Star`, `Bezel`, `Girdle`, `Pavilion`, `Culet`), synchronized anatomy legend pills with live geometry tooltips & real-stone values, directional crystal shading (`crystal`), dark obsidian radial glow (`obsidian`), overlay toggles (`Measurements`, `Facets`, `Light Rays` with animated optics rays & 8-arrow symmetry), and matching interactive hover highlighting in the Customize 2D preview.
  - Added a procedural studio environment reflection map (`createStudioEnvTexture()`) for realistic translucent `crystal` / `dark_polish` (`Dark Obsidian Polish`) / `polish` rendering, orientation-aware CAD dimension callouts (`Width`, `Length`, `Depth`, `Table %`, `Crown`, `Pavilion`, `Girdle`, `Culet`), on-canvas attribute callouts (`wsc-3d-attr-callout`), strict omission of missing stone attributes, and zoom `+`/`−`/`Reset` + mobile touch pinch-to-zoom controls.
- **Merchant Stone Center (`app/routes/app.stone-center.jsx`, `app/routes/app.jsx`, `app/data/store-setting.js`, `app/lib/store-config.js`)**:
  - Added **Stone Center** (`/app/stone-center`) to `<s-app-nav>` using Built for Shopify Polaris Web Components and `<SaveBar>`.
  - Added per-store vendor & Sample diamond `<s-switch>` toggles, private CSV feed creation (`Vendor.ownerShop`) with file upload or URL preview/import, sample CSV downloads, and Sidekick AI `configure_stone_center` support.
  - Added Polaris `<s-modal id="wsc-markup-modal">` for **Markup & Retail Pricing** with plain-English explanation, simple default view + expandable **Advanced Rules** (`cost_markup`, `gross_margin`, `flat`, `minProfitFloor`, `compareAtMode`, tiered brackets by `price`/`carat`/`ppc`, starter presets, and live simulator). Precedence: `byVendor` → `byCategory` → Store Default (excluding `Sample`, `My Diamonds`, and `My Gemstones` from per-vendor markup buttons).
  - Added **Filter Settings & Shape Icons Modal** (`<s-modal id="wsc-filter-modal">`) in Stone Center for configuring `defaultSort`, `maxDeliveryDays`, unified **Range Limits (Min – Max)** (`minPrice`/`maxPrice`, `minCarat`/`maxCarat`, plus `minLwRatio`/`maxLwRatio`, `minTable`/`maxTable`, `minDepth`/`maxDepth` for colorless diamonds) with live active-vendor inventory bounds, per-category **Show These Filters on Storefront** & **Restrict Values for Attribute** (`buildStoreFilterCatalog` scoped by `stoneKey` per `FEED_CENTER_FILTERS_BY_CATEGORY.md`, excluding `treatment`, with `DEFAULT_STONE_TYPES` fallback so `hiddenFilters` always persists on save), custom shape slug additions + per-shape icon uploads (`shapeIcons`) with per-shape reset/remove and **Reset All Shape Icons**, and CSV-vendor-gated **Custom CSV Fields** (`hasActiveCsvVendor`).
  - Updated `extensions/theme-extension/assets/diamond-filters.js` (`applyHiddenStoreFilters`, `buildUpperMarkup`, `buildSideMarkup`) and `app/data/diamonds.js` (`applyStoreFilterVisibilityToFacets`) so unchecked storefront filters (including `Shape`, `Price`, and `Carat`) are hidden completely and remaining filters reflow in order without empty slots, falling back directly to built-in inline shape SVGs when no custom `shapeIcons` entry is set.
  - Added a pathname/handle fallback in `extensions/theme-extension/assets/byor-strip.js` (`resolve` of `cfg.pageType`) so storefront builder pages (`/pages/natural-diamonds`, etc.) still mount if the Shop Metafield `numericId` is out of sync.
- **Category Normalization (`app/lib/stone-types.js`, `app/lib/stone-types.test.js`)**:
  - Moved `"Lab Grown Colored"` to `stoneKey: "colored"` (`Colored Diamonds`) and removed redundant 0-stone `"Lab Grown Colored"` vendor records.
- **Multi-Collection BYOR Strip & Draft Page Sync (`app/routes/app._index.jsx`, `app/data/shopify-pages.js`, `extensions/theme-extension/assets/byor-strip.js`)**:
  - Added `StoreSetting.ringCollections` (`normalizeRingCollections()`) with a compact additional-collections `<s-select>` + active pills UI while guaranteeing one Primary Ring Collection.
  - Added `syncBuilderPagesPublishState()` to set unchecked category pages to Draft (`isPublished: false`) and checked pages to Published (`isPublished: true`).
- **Storefront Page Width, Centering & Single Embed Toggle (`app/lib/storefront-customization.js`, `app/routes/app.customize.jsx`, `extensions/theme-extension/assets/dr-builder.css`, `extensions/theme-extension/blocks/dr-builder.liquid`)**:
  - Added `pageWidth` (`1140`, `1280`, `1440`, `full`) in Customize and Sidekick AI, CSS Grid centering (`grid-column: 1 / -1; justify-self: center;`) across Shopify themes, and simplified `dr-builder.liquid` (`settings: []`).

## 2026-12-05 — Results Toolbar & Diamond Card Restyle

- **Results Toolbar (`extensions/theme-extension/assets/diamond-view.js`, `dr-builder.css`)**: Heading is now `{count} {noun}` (e.g. `1,284 Diamonds`, noun taken from the category title) without the subtitle; inline `Sort by:` label with a custom-chevron select; grid/list view as two separate 46px square buttons (active = `--wsc-secondary` background with `--wsc-accent` icon, filled grid icon); bordered `Compare (n)` button with a bar-chart icon.
- **Filter Bar: 360° Video & Fast Shipping Toggles**: The upper filter board's footer (Reset All, "X stones match your filters", View Results) is removed; filters already apply live. Below the main filters, one right-aligned row holds "360° video" and "Fast shipping" checkbox pills and a More Filters pill, all 40px and matching in style. The More Filters pill gets a dark border while open. The expanded filters open full width above the row, so the buttons always stay last in the filter board. The pills also show in the side/mobile panel. They come from `TOGGLE_FILTERS` in `diamond-filters.js`, so adding a toggle filter means adding one entry there. A store hides one by listing `hasVideo` or `quickShip` in `filterConfig.hiddenFilters`, and Reset clears both. They send `hasVideo=1` / `quickShip=1` to `/api/diamonds`. `quickShip` reuses the existing ≤4-day `maxDeliveryDays` filter, and the new `hasVideo` filter in `queryDiamonds` keeps only stones with a non-empty `video` URL.
- **Mobile List Rows Use the Space Beside the Photo**: Below 980px, list view puts the title, specs, price and certificate beside a 96px photo instead of below it. The 200px minimum width on `.wsc-lrow-info` is dropped there. The heart, compare, Details and Choose buttons take a full-width row underneath, Choose stretches to fill its line, and the stray price "|" separator is hidden. Desktop rows are unchanged.
- **Two Cards per Row on Phones**: Grid view now keeps 2 cards per row up to 520px (and in the loading skeleton) instead of dropping to 1. The phone card is compact: 10px padding and gap, a square image area, smaller title, specs, price and icons. The heart and compare icons are both 26px on one vertical line, 10px from the card edge. The quick-view + button is hidden below 980px. the certificate on its own line, and a button label that can wrap.
- **Mobile Toolbar & Filter Bottom Sheet**: Below 980px the results toolbar is reorganised.
  - **Toolbar:** a filter icon button (with an active-filter badge) sits on the left, and sort, grid, list and compare sit on the right as 38px icon buttons, with Compare showing its count as a badge. The result count (e.g. "1,000 Diamonds") sits on its own line underneath, under the filter icon. The old full-width "Filter Diamonds · Show +" toggle is removed.
  - **Sort:** the sort icon opens the options as a bottom sheet with a "Sort by" header and a close (×) button over a dimmed backdrop. The × button and a backdrop tap close it without changing the sort, and focus returns to the sort icon.
  - **Filter sheet:** the filter icon opens the filters as a bottom sheet that slides up to 80% of the screen. It grows to full screen once its content is scrolled.
    - Header: grip, "Filters" title with count, Reset all (when filters are set) and a close button. Footer: a sticky Apply button.
    - Changing a filter keeps the sheet's height and scroll position.
    - Close, backdrop tap, Escape and Apply close it with a slide-down. Page scroll is locked while it is open.
  - **Desktop:** unchanged.
  - `countActiveFilters` is now exported from `WscDiamondFilters`.
- **Custom Sort Dropdown**: The results toolbar's native "Sort by" `<select>` is replaced by a styled dropdown. A single 40px trigger pill holds a sort icon, a muted "Sort by" and the current choice in bold, with a chevron that flips when open. It opens a floating menu with fade-and-slide motion, Price/Carat/Other groups split by thin dividers, and a tinted row plus accent check for the selected option.
  - Options come from one `SORT_OPTIONS` list.
  - The menu is keyboard-accessible (`listbox`/`option` roles, ↑/↓, Enter/Space, Escape returns focus to the trigger) and closes on an outside click.
  - On phones the trigger and menu take the full toolbar width.
  - It follows the corner radius setting, and theme button styles cannot resize it.
  - Theme list styles (`ul` indent, `li` margins, bullets) are neutralised so every option row spans the full menu width.
- **360° Video Filter Removed; More Filters Follows Fast Shipping**: The 360° video toggle is no longer offered on the storefront. It was removed from `TOGGLE_FILTERS` and the listing `defaultState`; the `/api/diamonds` `hasVideo` param still works. Fast shipping and then the More Filters button (unchanged look, icon included) always appear together: at the right of the bottom bar when closed, and right-aligned in the free grid cell beside Certificate (`.wsc-up-card-actions`, no right padding) when open, so the More Filters button keeps the same right edge in both states. The bottom bar then carries only selected-filter chips.
- **Price Card Matches the Clarity Column**: Row 1 of the upper filter board now gives Price exactly one row-2 column (`calc((100% - (cols - 1) * 14px) / cols)`, with at least 2 columns), so it lines up with Clarity in width and left edge. Shape takes the remaining width. `--wsc-row2-cols` now sits on `.wsc-upper-board` so both rows read the same column count.
- **List View Photo Fills Its Thumbnail**: In list view, the diamond photo now covers the full 112px thumbnail box (`object-fit: cover`, clipped to the box's rounded corners) instead of sitting at 90% with a tinted border, with the same gentle zoom on hover as the grid cards. Shape placeholders for diamonds without photos are unchanged.
- **No Number Scale Under Range Sliders**: Price, Carat, Table, Depth and Length/Width Ratio sliders no longer print a scale of values under the track (e.g. `0 · 31.3K · 62.5K …`). The min/max inputs and preset buttons already show the selected values. Removed `.wsc-range-ticks` and the unused `buildDynamicPriceTicks`, `buildDynamicCaratTicks`, `buildNumericTicks` and `formatShortPriceTick` helpers.
- **Stepper Grade Sliders**: The Color, Clarity, Cut, Polish, Symmetry and Fluorescence sliders now break the track with a small blank gap at every grade stop (`.wsc-dual-step`, 4px wide, drawn above the fill). The gap is painted in `--wsc-step-gap`, which `syncStepGapColor` sets from the first opaque background behind the filters, so it reads as empty space on any theme background. Grade labels are positioned on the same stops as the thumb centres, with the first and last labels flush to the track edges. Previously they were spread with `space-between`, which drifted up to 25px off the stops.
- **Shape Row Without Slider on Wide Screens**: From 1024px up, all shape tiles (10 by default) share the Shape card width in one row and the ‹ › slider arrows are hidden. Narrower screens keep the scrollable track, which shows its arrows only when the tiles overflow. A `button.wsc-up-shape-item` rule pins the label font (12px) and line height so theme button styles cannot widen the tiles and push the last shape out of view.
- **Animated More Filters Panel**: The expanded grid now slides open and shut (height plus fade, 280ms open, 220ms close) instead of appearing instantly. Each animation finishes once, a timeout fallback stops a paused animation from leaving the panel half-closed, and `prefers-reduced-motion` skips the animation.
- **Certificate Pills Match the Toggle Pills**: The Certificate filter pills now use the same 40px height, padding and 13px text as the 360° video and Fast shipping pills, with 18px lab logos. A shared `button.wsc-toggle-pill, button.wsc-cert-filter-pill, button.wsc-up-more-head` rule (box-sizing, height, font size, line height, letter spacing, min-height) stops theme button styles from enlarging any filter pill, so every pill button renders at one size on live stores.
- **Toggles Fill the Free Grid Cell While More Filters Is Open**: With More Filters open, the 360° video and Fast shipping pills move into the next free cell of the expanded grid (`.wsc-up-card--toggles`, e.g. the blank space beside Certificate). An empty card header keeps them level with the neighbouring options. The bottom row then holds only the selected-filter chips and the More Filters button. With More Filters closed, the toggles return to the bottom row.
- **Filter Pills Follow the Corner Radius Setting**: These controls were hard-coded to `border-radius: 999px`. They now use `var(--wsc-btn-radius)`, which comes from Customize → Corner radius (`radiusPx` 4 / 10 / 16, capped at 12px for buttons), matching the presets, inputs and Sort/Compare buttons:
  - category tabs
  - 360° video / Fast shipping toggles
  - More Filters button
  - Certificate logo pills
  - selected-filter chips

  Without the setting they stay fully rounded. Slider tracks, slider handles and circular icon buttons are unchanged.

- **Two-Handle Cut, Polish, Symmetry and Fluorescence Sliders**: These filters were single-handle "up to" sliders. They now use the same two-handle grade range as Color and Clarity (`buildDiscreteDualHtml`), so shoppers can set both ends, e.g. Excellent–Good. Clicking one grade label picks just that grade. This applies to the upper board and the side/mobile panel. The old stepped-slider helpers and wiring were removed, and saved values still load correctly because both store a comma-separated grade list.
- **Certificate Filter Logo Pills**: Certificate options in the upper More Filters board and in the side/mobile panel are now large rounded pills, each showing a lab logo beside the lab name (`.wsc-cert-filter-pill`). A selected pill gets a dark outline.
  - Logos come from a new store setting, `customization.certificateLogos` (lab code → https image URL). `normalizeCertificateLogos` in `app/lib/storefront-customization.js` checks it: upper-case lab codes, https only, at most 12 entries.
  - Merchants edit the logos in Customize → Filters → Certificate logos, or through Sidekick (`customize_storefront_ui` → `certificateLogos`, where an empty string removes a logo).
  - The extension ships GIA, IGI and GCAL badges as `assets/cert-gia.svg`, `cert-igi.svg` and `cert-gcal.svg`. They were checked for scripts, event handlers and external references; GCAL contains only an embedded PNG.
  - `diamond-filters.js` resolves those badges from its own CDN folder (`document.currentScript`), so Liquid stays untouched. A merchant logo set in Customize overrides a bundled badge, and any other lab shows a neutral seal icon.
  - `countCustomizationChanges` now compares object fields by value, so the SaveBar counts logo edits correctly.
- **Borderless Shape Tiles**: The upper filter board's shape tiles (`.wsc-up-shape-item`) no longer have borders, and their icons grow from 24px to 38px. Hovering shows a light grey tint. A selected shape gets the `--wsc-secondary` background with its icon in `--wsc-accent`.
- **Selected Filter Chips**: The left side of the 360° video / Fast shipping / More Filters row lists every active filter as a removable chip, followed by a "Clear all" link. That link brings back a desktop reset, using the existing `data-wsc-reset` handler.
  - Shapes, certificates, gem types, intensities, treatments and color hues get one chip each.
  - Graded spans collapse to one chip: "D–F", "VS2–IF", "Cut Ideal–Very Good".
  - Ranges read as "$5K–$10K", "1–2 ct", "Table 52–79%", "1.5+ ct" or "Up to 2 ct", and the toggles show their own label.
  - Clicking a chip removes only that value or range.
  - Chips are built from the filter state by `buildActiveChipsHtml` in `diamond-filters.js`, and their tint follows `--wsc-accent`.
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

- [#58](https://github.com/Shopify/shopify-app-template-react-router/pull/58) Update Shopify & React Router dependencies. Use Shopify React Router in graphqlrc, not shopify-api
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
