# Configure Diamond Ring Builder Settings

Use this action when the merchant asks to customize Diamond Ring Builder settings, such as:
- Hiding or showing diamond categories on the storefront (for example *"I don't want natural diamonds on my storefront, uncheck natural"* or *"Show natural colored diamonds on the storefront"* using `natural`, `lab`, `gemstones`, `colored`, `naturalColored`).
- Enabling or pausing the storefront Build Your Own Ring experience (`builderEnabled`).
- Selecting or switching the primary Ring Collection (`ringCollectionTitle`).
- Customizing theme colors (`primaryColor`, `secondaryColor`, `accentColor` — contrast-safe text colors adapt automatically) and corner radius (`radiusPx`: `4`, `10`, `16`).
- Customizing the storefront BYOR top strip layout (`stripStyle` `"1"`–`"5"`, `stickyBar`, `showLiveTotal`), listing filter layout (`filterLayout`: `"side"` or `"upper"`), card compare toggle (`showCompareOnCards`), Certificate filter lab logos (`certificateLogos`: `{ "GIA": "https://…" }`, empty string removes one), or detail/review features (`enable3DViewer`, `enableEngraving`, `showVerifiedReviews`).
- Opening the Customize Storefront editor `/app/customize` (`openCustomize: true`).

Workflow inside `/app` or `/app/customize`:
1. Call `get_builder_ui_state` to check current categories, theme colors, strip style, filter layout, and collections first.
2. Call `configure_builder_settings` for diamond categories, `builderEnabled`, `ringCollectionTitle`, or `openCustomize: true`.
3. Call `customize_storefront_ui` for `primaryColor`/`secondaryColor`/`accentColor` hex, `radiusPx` (`4`, `10`, `16`), `stripStyle` (`"1"`–`"5"`), `stickyBar`, `showLiveTotal`, `filterLayout` (`"upper"`/`"side"`), `showCompareOnCards`, `certificateLogos`, `enable3DViewer`, `enableEngraving`, or `showVerifiedReviews` (with `saveNow: true`).
4. Confirm back clearly which settings are active and synced to the storefront.
