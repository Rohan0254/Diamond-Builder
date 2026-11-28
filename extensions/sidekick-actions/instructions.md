# Configure Diamond Ring Builder Settings

Use this action when the merchant asks to customize Diamond Ring Builder settings, such as:
- Hiding or showing diamond categories on the storefront (for example *"I don't want natural diamonds on my storefront, uncheck natural"* or *"Show gemstones on the storefront"*).
- Enabling or pausing the storefront Build Your Own Ring experience (`builderEnabled`).
- Selecting or switching the primary Ring Collection (`ringCollectionTitle`).
- Customizing the storefront BYOR top strip layout (`stripStyle`: `"1"` Architectural 3-Column, `"2"` Compact Pill Stepper, `"3"` Live Slot Mini-Cart, `"4"` Editorial Progress-Line, `"5"` Switchable Flow) or opening `/app/customize` (`openCustomize: true`).

Workflow inside `/app` or `/app/customize`:
1. Call `get_builder_ui_state` if you need to check current checkboxes, active strip style, available styles, or Shopify collections first.
2. Call `configure_builder_settings` passing only the requested flags (e.g., `{ "natural": false, "saveNow": true }` or `{ "stripStyle": "2", "saveNow": true }`).
3. Confirm back clearly which categories or BYOR strip style are active and synced to the storefront.
