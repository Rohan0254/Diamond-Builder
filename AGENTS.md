# Shopify app development

This app is scaffolded from a Shopify app template. See the README for framework-specific details.

Use the [Shopify AI Toolkit](https://shopify.dev/docs/apps/build/ai-toolkit) for all Shopify API and platform work. If missing, install it in the agent host per that page (or `npx skills add Shopify/shopify-ai-toolkit --list` for skill-compatible hosts) — do not add tooling to this repo.

## MongoDB performance

Apply these rules to every task in this project that touches the database:

- Reuse the shared Prisma client and its connection pool. Do not open or disconnect a client per request.
- Minimize database round trips and the data returned. Select only needed fields, bound or paginate large reads, and batch operations instead of querying inside loops.
- Design indexes around actual filters and sort orders on frequent queries. Reuse existing indexes and avoid redundant indexes that add write overhead. For expensive queries, check the execution plan against representative data when available.
- Keep database logic simple while preserving authorization, correctness, and consistency.

## Product requirements

For BYOR product work, follow the merchant and customer journey in [BYOR-REQUIREMENTS.md](./BYOR-REQUIREMENTS.md).

## Dynamic Configuration & Zero Hardcoding

- Avoid hardcoding type-specific behavior (`natural`, `lab`, `colored`, `natural_colored`, `gemstones`), duplicated category arrays, fixed CSV column aliases, filter bounds, pricing rules, or multi-branch `if/else` type switches whenever dynamic, data-driven code can resolve them cleanly.
- Drive stone types, key-pair field schemas, normalization dictionaries, per-vendor CSV column mappings, plans, and store settings from MongoDB collections (`StoneTypeConfig`, `Vendor`, `StoreSetting`, `Plan`) and live aggregation queries — keeping in-code defaults strictly limited to initial empty-collection seeding and unreachable-DB fallbacks (see [DIAMOND_BUILDER_ARCHITECTURE.md §9](./DIAMOND_BUILDER_ARCHITECTURE.md#9-stone-types--dynamic-key-pair-configuration-stonetypeconfig)).
- Never hardcode Mongo ObjectIds, `SettingId`/`vendorId`/`userId` values, Shopify Page/Collection/Product IDs, or store-specific URLs (`*.myshopify.com`, dev tunnels) in application code or seed scripts.

## Built for Shopify Backend UI & Sidekick AI

- Every merchant admin route (`app/routes/app*.jsx`) must follow **Built for Shopify** guidelines using official Polaris Web Components (`<s-page>`, `<s-section>`, `<s-stack>`, `<s-grid>`, `<s-select>`, `<s-option>`, `<s-switch>`, `<s-checkbox>`, `<s-button>`, `<s-badge>`, `<s-banner>`, `<s-link>`, `<s-table>`) and App Bridge v4 (`useAppBridge()`, `<s-app-nav>`, `<SaveBar>`). Never render raw HTML `<select>` or `<input type="checkbox">` elements in the merchant admin UI, and always use the App Bridge contextual `<SaveBar>` (`@shopify/app-bridge-react`) for unsaved merchant settings changes.
- Never display internal Shopify Page IDs or Collection IDs (`ID #...`) in visible merchant or customer UI; keep ID-based matching strictly in backend storage/metafields and show live clickable storefront URLs (`https://<storeDomain>/pages/...`) instead.
- Keep Shopify Sidekick AI extensions (`[sidekick]` in `shopify.app.toml`, `admin.app.tools.data`, `admin.app.intent.link`) concise (`extensions_summary` <= 256 tokens, every `tools.json` `inputSchema` strictly < 1 KB), non-promotional, bounded in returned rows, and CORS-compatible with `https://extensions.shopifycdn.com`.
- Whenever any merchant-facing customization or setting is added or updated inside the app (`app/routes/app*.jsx`), also update Shopify Sidekick AI (`extensions/sidekick-tools`, `extensions/sidekick-actions`, `app/routes/api.sidekick.js`, and interactive `shopify.tools.register` handlers) so merchants can inspect and configure it through Sidekick.

## Storefront Liquid & JavaScript Separation

- Keep Theme App Extension `.liquid` files strictly limited to reading server-side Shopify objects (`shop`, `template.name`, `collection.id`, `page.id`, `product`, `metafields`), resolving Shopify `asset_url` links, and outputting a minimal JSON config payload.
- Never put logic in Liquid that JavaScript can manage cleanly: avoid looping over global `collections` or `pages`, avoid multi-branch `if/elsif` page routing, avoid URL query parsing/concatenation, and keep UI state, redirects, and rendering inside external deferred asset scripts (`extensions/theme-extension/assets/*.js`).

## Feature Documentation Sync

- Whenever a new feature implementation passes verification (`npm test`, ESLint, and production build), update `CHANGELOG.md` (and any relevant project `.md` rules/architecture docs) to document the verified changes cleanly.
- For **Stone Center**, read-time retail pricing (`byVendor` → `byCategory` → Store Default), multi-collection BYOR strip (`ringCollections`), page draft/publish sync, and storefront `pageWidth` centering, follow [DIAMOND_BUILDER_ARCHITECTURE.md §10](./DIAMOND_BUILDER_ARCHITECTURE.md#10-stone-center-read-time-markup--storefront-setup).
- For the **On-Hand Ring & Diamond Size Visualizer**, keep `dr-builder.liquid` free of per-image `asset_url` keys; resolve `detail-onhand-*.png` asset URLs in `extensions/theme-extension/assets/diamond-view.js` from the extension script/stylesheet base URL, and keep all carat millimeter scaling, skin-tone blending, ring-size calibration, and "Your hand" upload/camera/drag logic in `diamond-view.js` and `dr-builder.css`.

## Asset & Image Organization

- Place all app-side images inside `app/assets/images/<feature>/` named after the feature/area where they are used (`detail/`, `review/`, `byor/`, `listing/`, `customize/`, `stone-center/`). Never place loose images in `app/` or `public/` root.
- **Shopify Theme App Extension exception**: Shopify CLI and Liquid `asset_url` require `extensions/theme-extension/assets/` to remain strictly flat (subdirectories inside `extensions/theme-extension/assets/` break `shopify app dev` and `shopify app deploy`). Keep storefront extension images directly in `extensions/theme-extension/assets/` using `<feature>-<subfeature>-<name>.<ext>` prefixes so assets stay grouped cleanly by feature (`detail-onhand-model.png`, `detail-onhand-ring-band.png`, `detail-onhand-diamond-*.png`, `detail-cert-*.svg`, `byor-*`, `listing-*`, `review-*`), and resolve their URLs in JS from the extension CDN base URL rather than cluttering `dr-builder.liquid`.

