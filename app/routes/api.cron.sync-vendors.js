import { Buffer } from "node:buffer";
import crypto from "node:crypto";
import process from "node:process";
import { syncScheduledVendors } from "../vendor-sync.server.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function isAuthorized(request) {
  const expected = String(process.env.CRON_SECRET || "").trim();
  if (!expected) return false;

  const authHeader = String(request.headers.get("authorization") || "");
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const headerSecret = String(request.headers.get("x-cron-secret") || "").trim();
  const provided = bearer || headerSecret;
  if (!provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function handleSync(request) {
  if (!isAuthorized(request)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1";
  const envHours = Number(process.env.VENDOR_SYNC_INTERVAL_HOURS);
  const intervalHours =
    Number.isFinite(envHours) && envHours >= 1 ? envHours : 12;

  const summary = await syncScheduledVendors({ force, intervalHours });
  return json(summary, summary.ok ? 200 : 207);
}

export async function loader({ request }) {
  return handleSync(request);
}

export async function action({ request }) {
  return handleSync(request);
}
