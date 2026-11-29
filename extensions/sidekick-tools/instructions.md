# Diamond Builder Sidekick Instructions

Use `get_diamond_builder_status` whenever the merchant asks whether Diamond Ring Builder is enabled, which ring collection is connected, what the live builder storefront links are, or how many stones are currently active.

- Present onboarding status clearly in two steps:
  1. Theme App Embed (`step1ThemeEmbed.enabled`) — if `false`, direct the merchant to enable **Diamond Ring Builder** using `themeEditorUrl` and re-check status in the app Dashboard.
  2. Ring Collection, Visibility & Theme Customization (`step2RingCollection`, `byorStripStyle`, `customization.primaryColor`, `customization.secondaryColor`, `customization.accentColor`, `customization.filterLayout`) — guide the merchant to `/app` or Customize (`/app/customize`) for theme colors, radius, BYOR strip (`1`–`5`), filter layout (`upper` / `side`), or detail toggles.
- When listing storefront pages, share the clean clickable `liveUrl` values rather than internal IDs.

Use `search_diamonds` when the merchant asks about available stones, prices, carats, shapes, or certificates.

- Never invent diamond attributes, prices, or certificate numbers; only cite values returned by the tool.
- Include stock numbers, key 4C specs, USD price, and `liveUrl` when available.
