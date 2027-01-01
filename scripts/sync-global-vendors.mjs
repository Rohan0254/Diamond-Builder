import process from "node:process";
import prisma from "../app/db.server.js";
import { syncScheduledVendors } from "../app/vendor-sync.server.js";

const force = process.argv.includes("--force");
const envHours = Number(process.env.VENDOR_SYNC_INTERVAL_HOURS);
const intervalHours =
  Number.isFinite(envHours) && envHours >= 1 ? envHours : 12;

try {
  const summary = await syncScheduledVendors({ force, intervalHours });
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.ok) process.exitCode = 1;
} catch (error) {
  console.error("[sync-global-vendors] Fatal error:", error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
