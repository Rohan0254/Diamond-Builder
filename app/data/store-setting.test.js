import assert from "node:assert/strict";
import test from "node:test";

const SHOP = "test.myshopify.com";
const page = (n, handle) => ({ id: `gid://shopify/Page/${n}`, numericId: String(n), title: handle, url: `/pages/${handle}` });

let record;
let saves;
global.prismaGlobal = {
  storeSetting: {
    findUnique: async () => record,
    update: async ({ data }) => {
      saves.push(data);
      record = { ...record, ...data };
      return record;
    },
  },
  $runCommandRaw: async () => ({ cursor: { firstBatch: [] } }),
};
const { refreshStoreSettingFromShopify } = await import("./store-setting.js");

/** Shopify answers with only the natural page; the lab page is missing (null). */
const adminReturning = (extra) => ({
  graphql: async (query) => ({
    json: async () =>
      query.includes("GetStoreNodesByIds")
        ? { data: { nodes: [{ __typename: "Page", id: page(1).id, title: "natural", handle: "natural" }, null] }, ...extra }
        : { data: {} },
  }),
});

test.beforeEach(() => {
  saves = [];
  record = { shop: SHOP, builderEnabled: true, pages: { natural: page(1, "natural"), lab: page(2, "lab") } };
});

test("a builder page deleted in Shopify is forgotten so it can be created again", async () => {
  await refreshStoreSettingFromShopify(adminReturning(), SHOP);
  assert.deepEqual(Object.keys(record.pages), ["natural"]);
});

test("pages are kept when Shopify returns an error", async () => {
  await refreshStoreSettingFromShopify(adminReturning({ errors: [{ message: "Throttled" }] }), SHOP);
  assert.deepEqual(Object.keys(record.pages), ["natural", "lab"]);
  assert.equal(saves.length, 0);
});
