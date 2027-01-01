import prisma from "./db.server.js";
import { executeVendorImport } from "./vendor-import.server.js";

const DEFAULT_INTERVAL_HOURS = 12; // 2 times per day
const STALE_LOCK_MS = 2 * 60 * 60 * 1000; // 2 hours
const MIN_BUFFER_MS = 30 * 60 * 1000; // 30 minutes grace window

/**
 * Pure helper to determine whether a global vendor is due for scheduled sync.
 * Skips recently synced vendors and vendors with an active non-stale RUNNING job.
 */
export function shouldSyncVendor(
  vendor,
  activeJob = null,
  {
    now = Date.now(),
    intervalHours = DEFAULT_INTERVAL_HOURS,
    force = false,
  } = {},
) {
  if (!vendor || vendor.enabled === false) {
    return { sync: false, reason: "disabled" };
  }
  if (vendor.sample === true || vendor.ownerShop) {
    return { sync: false, reason: "not_global_supplier" };
  }
  if (!String(vendor.feedUrl || "").trim()) {
    return { sync: false, reason: "missing_feed_url" };
  }

  // Prevent overlapping imports that could race on the same vendor inventory.
  if (activeJob && activeJob.status === "RUNNING") {
    const startedMs = activeJob.startedAt ? new Date(activeJob.startedAt).getTime() : 0;
    if (startedMs && now - startedMs < STALE_LOCK_MS) {
      return { sync: false, reason: "import_already_running" };
    }
  }

  if (!force && vendor.lastImportAt) {
    const lastMs = new Date(vendor.lastImportAt).getTime();
    const minAgeMs = Math.max(MIN_BUFFER_MS, intervalHours * 3600_000 - MIN_BUFFER_MS);
    if (Number.isFinite(lastMs) && now - lastMs < minAgeMs) {
      return { sync: false, reason: "recently_synced" };
    }
  }

  return { sync: true, reason: "due" };
}

/**
 * Strips sensitive fields (such as feedUrl) before returning sync results.
 */
export function sanitizeVendorSyncResult(vendor, outcome) {
  return {
    vendorId: String(vendor?.id || ""),
    vendorCode: String(vendor?.vendorCode || ""),
    stoneKey: String(vendor?.stoneKey || ""),
    category: String(vendor?.category || ""),
    ...outcome,
  };
}

/**
 * Sequentially syncs all eligible global supplier feeds (e.g. Nivoda) using
 * full_sync in-place upserts keyed by unique (vendorId, stockId) so duplicates
 * are never created and stale/sold stones are softly archived (status: 2).
 */
export async function syncScheduledVendors({
  force = false,
  intervalHours = DEFAULT_INTERVAL_HOURS,
} = {}) {
  const vendors = await prisma.vendor.findMany({
    where: {
      enabled: true,
      sample: false,
      ownerShop: null,
      feedUrl: { not: "" },
    },
    orderBy: [{ vendorCode: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      vendorCode: true,
      stoneKey: true,
      category: true,
      feedUrl: true,
      enabled: true,
      sample: true,
      ownerShop: true,
      lastImportAt: true,
      currentImportJobId: true,
    },
    take: 50,
  });

  const jobIds = vendors
    .map((v) => v.currentImportJobId)
    .filter(Boolean);
  const runningJobs = jobIds.length
    ? await prisma.diamondImport.findMany({
        where: { id: { in: jobIds }, status: "RUNNING" },
        select: { id: true, status: true, startedAt: true },
      })
    : [];
  const runningJobById = new Map(runningJobs.map((j) => [j.id, j]));

  const results = [];
  const now = Date.now();

  for (const vendor of vendors) {
    const activeJob = vendor.currentImportJobId
      ? runningJobById.get(vendor.currentImportJobId) || null
      : null;
    const decision = shouldSyncVendor(vendor, activeJob, {
      now,
      intervalHours,
      force,
    });

    if (!decision.sync) {
      results.push(
        sanitizeVendorSyncResult(vendor, {
          status: "skipped",
          reason: decision.reason,
        }),
      );
      continue;
    }

    try {
      const summary = await executeVendorImport({
        vendorId: vendor.id,
        mode: "full_sync",
        source: "url",
      });
      results.push(
        sanitizeVendorSyncResult(vendor, {
          status: "success",
          totalRows: summary.totalRows,
          imported: summary.imported,
          insertedCount: summary.insertedCount,
          updatedCount: summary.updatedCount,
          skippedCount: summary.skippedCount,
          archivedCount: summary.archivedCount,
          diamondCount: summary.diamondCount,
        }),
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Scheduled import failed";
      // Never leak raw feed URLs in logs or responses.
      console.error(
        `[vendor-sync] Failed ${vendor.vendorCode || vendor.id}:`,
        message.replace(/https?:\/\/\S+/gi, "[redacted-url]"),
      );
      results.push(
        sanitizeVendorSyncResult(vendor, {
          status: "failed",
          error: message.replace(/https?:\/\/\S+/gi, "[redacted-url]"),
        }),
      );
    }
  }

  return {
    ok: results.every((r) => r.status !== "failed"),
    checkedAt: new Date(now).toISOString(),
    intervalHours,
    totalVendors: vendors.length,
    synced: results.filter((r) => r.status === "success").length,
    skipped: results.filter((r) => r.status === "skipped").length,
    failed: results.filter((r) => r.status === "failed").length,
    results,
  };
}
