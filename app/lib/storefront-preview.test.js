import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_CUSTOMIZATION } from "./storefront-customization.js";
import { buildPreviewConfig, getPreviewSurfaceUrl, PREVIEW_PATH } from "./storefront-preview.js";

const base = { shop: "demo.example", currency: "EUR", ringProduct: null };

test("preview config carries the unsaved draft and keeps links inside the preview", () => {
  const cfg = buildPreviewConfig({
    ...base,
    setting: {
      appUrl: "https://app.example",
      customization: DEFAULT_CUSTOMIZATION,
      ringCollectionUrl: "/collections/rings",
      pages: { lab: { numericId: "9", url: "/pages/lab" } },
    },
    draft: { ...DEFAULT_CUSTOMIZATION, primaryColor: "#14532D", stripStyle: "3" },
  });
  assert.equal(cfg.setting.customization.primaryColor, "#14532D");
  assert.equal(cfg.setting.stripStyle, "3");
  assert.equal(cfg.setting.appUrl, "");
  assert.deepEqual(Object.keys(cfg.setting.pages), ["lab", "detail"]);
  for (const url of [cfg.setting.pages.lab.url, cfg.setting.ringCollectionUrl, cfg.product.url]) {
    assert.ok(url.startsWith(`${PREVIEW_PATH}?`));
  }
  assert.ok(cfg.product.collectionIds.includes(cfg.setting.ringCollectionNumericId));
});

test("listing opens the first visible category", () => {
  const { pages } = buildPreviewConfig({ ...base, setting: {}, draft: DEFAULT_CUSTOMIZATION }).setting;
  assert.equal(getPreviewSurfaceUrl("listing", pages, { natural: false }), pages.lab.url);
  assert.match(getPreviewSurfaceUrl("review", pages, {}), /review=1/);
});
