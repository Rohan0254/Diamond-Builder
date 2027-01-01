import assert from "node:assert/strict";
import test from "node:test";
import {
  sanitizeVendorSyncResult,
  shouldSyncVendor,
} from "./vendor-sync.server.js";

test("shouldSyncVendor allows eligible global feeds when due", () => {
  const vendor = {
    id: "v1",
    vendorCode: "NVD-N",
    enabled: true,
    sample: false,
    ownerShop: null,
    feedUrl: "https://example.invalid/feed.csv",
    lastImportAt: null,
  };
  assert.deepEqual(shouldSyncVendor(vendor, null, { intervalHours: 12 }), {
    sync: true,
    reason: "due",
  });
});

test("shouldSyncVendor skips sample, private, disabled, recently synced, and active running imports", () => {
  const now = Date.UTC(2027, 0, 1, 12, 0, 0);
  const base = {
    id: "v1",
    vendorCode: "NVD-N",
    enabled: true,
    sample: false,
    ownerShop: null,
    feedUrl: "https://example.invalid/feed.csv",
    lastImportAt: null,
  };

  assert.equal(shouldSyncVendor({ ...base, sample: true }, null, { now }).sync, false);
  assert.equal(
    shouldSyncVendor({ ...base, ownerShop: "store.myshopify.com" }, null, { now }).sync,
    false,
  );
  assert.equal(shouldSyncVendor({ ...base, enabled: false }, null, { now }).sync, false);
  assert.equal(shouldSyncVendor({ ...base, feedUrl: "" }, null, { now }).sync, false);

  // Recently synced 2 hours ago (12h interval) -> skip
  const recent = { ...base, lastImportAt: new Date(now - 2 * 3600_000).toISOString() };
  assert.deepEqual(shouldSyncVendor(recent, null, { now, intervalHours: 12 }), {
    sync: false,
    reason: "recently_synced",
  });

  // Synced 12 hours ago -> due
  const dueAgain = { ...base, lastImportAt: new Date(now - 12 * 3600_000).toISOString() };
  assert.equal(shouldSyncVendor(dueAgain, null, { now, intervalHours: 12 }).sync, true);

  // Active running job started 10 min ago -> skip to prevent overlap/duplicates
  const activeJob = { status: "RUNNING", startedAt: new Date(now - 10 * 60_000).toISOString() };
  assert.deepEqual(shouldSyncVendor(dueAgain, activeJob, { now, force: true }), {
    sync: false,
    reason: "import_already_running",
  });

  // Stale running job (> 2 hours) -> allow recovery sync
  const staleJob = { status: "RUNNING", startedAt: new Date(now - 3 * 3600_000).toISOString() };
  assert.equal(shouldSyncVendor(dueAgain, staleJob, { now }).sync, true);
});

test("sanitizeVendorSyncResult never exposes feedUrl", () => {
  const vendor = {
    id: "v1",
    vendorCode: "NVD-N",
    stoneKey: "natural",
    category: "Natural",
    feedUrl: "https://secret.example/private-token",
  };
  const out = sanitizeVendorSyncResult(vendor, { status: "success", insertedCount: 10 });
  assert.equal("feedUrl" in out, false);
  assert.equal(out.vendorCode, "NVD-N");
  assert.equal(out.insertedCount, 10);
});
