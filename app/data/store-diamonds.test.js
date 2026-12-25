import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

const SHOP = "test-store.myshopify.com";
const DIAMOND_ID = "a".repeat(24);
const VENDOR_ID = "b".repeat(24);

let db;

// `db.server.js` reuses `global.prismaGlobal` when it is set, so no database is needed.
global.prismaGlobal = {
  _runtimeDataModel: {
    models: {
      Vendor: { fields: [{ name: "ownerShop" }] },
      StoreSetting: {
        fields: [
          "stripStyle", "customization", "ringCollections",
          "vendorConfig", "filterConfig", "pricingConfig",
        ].map((name) => ({ name })),
      },
    },
  },
  storeSetting: {
    findUnique: async ({ where }) => {
      if (db.failSettings) throw new Error("database unavailable");
      return where.shop === SHOP ? db.setting : null;
    },
  },
  shopProfile: { findUnique: async () => null },
  stoneTypeConfig: { findMany: async () => [], count: async () => 1 },
  vendor: {
    findMany: async (args) => {
      return args.where.enabled && db.vendor.enabled ? [db.vendor] : [];
    },
  },
  diamond: {
    findFirst: async ({ where }) => (where.id === DIAMOND_ID ? db.diamond : null),
    findMany: async () => [db.diamond],
  },
  shopifyDiamondMap: {
    findUnique: async () => null,
    findMany: async () => [{ diamondId: DIAMOND_ID, ringMappingId: null, updatedAt: new Date() }],
    upsert: async () => {},
  },
};

const { prepareDiamondCartItem } = await import("./cart-jit.js");
const { getRecentShopperDiamonds, getStoreDiamondById } = await import("./diamonds.js");
const { getInstalledStoreSetting } = await import("./store-setting.js");

beforeEach(() => {
  db = {
    failSettings: false,
    setting: { shop: SHOP, builderEnabled: true, pricingConfig: { marginPercent: 20 } },
    vendor: {
      id: VENDOR_ID, name: "Vendor", category: "Natural", stoneKey: "natural",
      enabled: true, ownerShop: null,
    },
    diamond: {
      id: DIAMOND_ID, vendorId: VENDOR_ID, stockId: "SKU-1", stoneKey: "natural",
      shape: "Round", carats: 1, price: 1000,
    },
  };
});

function fakeAdmin({ productErrors = [], publishErrors = [] } = {}) {
  const calls = [];
  return {
    calls,
    graphql: async (query, options = {}) => {
      calls.push({ query, variables: options.variables });
      const product = {
        id: "gid://shopify/Product/10", handle: "stone", status: "UNLISTED",
        variants: { nodes: [{ id: "gid://shopify/ProductVariant/20" }] },
      };
      let data = {};
      if (query.includes("productSet(")) {
        data = {
          productSet: { product: productErrors.length ? null : product, userErrors: productErrors },
        };
      } else if (query.includes("publishablePublish")) {
        data = { publishablePublish: { userErrors: publishErrors } };
      } else if (query.includes("publications(")) {
        data = { publications: { nodes: [{ id: "gid://shopify/Publication/1", name: "Online Store" }] } };
      } else if (query.includes("GetPairedRingTitle")) {
        data = { product: { title: "Real Ring" } };
      } else if (query.includes("products(")) {
        data = { products: { nodes: [] } };
      }
      return { json: async () => ({ data }) };
    },
  };
}

const productSetInput = (admin) =>
  admin.calls.find((c) => c.query.includes("productSet("))?.variables.productSet;

test("detail page, recent list and cart all use the store's marked-up price", async () => {
  const setting = await getInstalledStoreSetting(SHOP);
  assert.equal((await getStoreDiamondById(DIAMOND_ID, setting)).price, 1200);
  assert.equal((await getRecentShopperDiamonds({ storeSetting: setting }))[0].price, 1200);

  const admin = fakeAdmin();
  const result = await prepareDiamondCartItem({ shop: SHOP, admin, diamondId: DIAMOND_ID });
  assert.equal(result.ok, true);
  assert.equal(result.diamond.price, 1200);
  assert.equal(result.diamondVariantNumericId, 20);
  assert.equal(productSetInput(admin).variants[0].price, "1200.00");
});

test("supplier prices are never returned for unknown stores or failed settings reads", async () => {
  assert.equal(await getInstalledStoreSetting("stranger.myshopify.com"), null);
  assert.equal(await getInstalledStoreSetting(""), null);
  assert.equal(await getStoreDiamondById(DIAMOND_ID, null), null);
  db.failSettings = true;
  await assert.rejects(getInstalledStoreSetting(SHOP));
});

test("stones from vendors the store can't sell are unavailable", async () => {
  const setting = await getInstalledStoreSetting(SHOP);
  db.vendor.ownerShop = "other-store.myshopify.com";
  assert.equal(await getStoreDiamondById(DIAMOND_ID, setting), null);
  db.vendor.ownerShop = null;
  db.vendor.enabled = false;
  assert.equal(await getStoreDiamondById(DIAMOND_ID, setting), null);
});

test("the cart is refused whenever the diamond can't be charged for", async () => {
  const prepare = (admin) => prepareDiamondCartItem({ shop: SHOP, admin, diamondId: DIAMOND_ID });

  const productFailed = await prepare(fakeAdmin({ productErrors: [{ message: "nope" }] }));
  assert.equal(productFailed.ok, false);

  const publishFailed = await prepare(fakeAdmin({ publishErrors: [{ message: "nope" }] }));
  assert.equal(publishFailed.ok, false);

  const offline = await prepare({ graphql: async () => { throw new Error("offline"); } });
  assert.equal(offline.ok, false);

  db.diamond.price = null;
  const admin = fakeAdmin();
  assert.equal((await prepare(admin)).ok, false);
  assert.equal(admin.calls.length, 0);
});

test("storefront input can't write its own text into the product", async () => {
  const admin = fakeAdmin();
  await prepareDiamondCartItem({
    shop: SHOP,
    admin,
    diamondId: DIAMOND_ID,
    ringProductId: "555",
    ringVariantId: "<b>injected</b>",
    bundleId: "injected text",
    ringTitle: "injected",
    detailPageUrl: "https://injected.example",
  });
  const input = productSetInput(admin);
  assert.doesNotMatch(JSON.stringify(input), /injected/);
  assert.match(input.descriptionHtml, /Real Ring \(555\)/);

  const search = admin.calls.find((c) => c.query.includes("products("));
  assert.equal(search.variables.query, 'sku:"SKU-1" AND tag:diamond-builder-feed');
});
