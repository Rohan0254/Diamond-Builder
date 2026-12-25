import prisma from "../db.server.js";
import { getPlan } from "../lib/plans.js";

const LIMITS_TTL_MS = 30_000;
const limitsCache = new Map();

export function clearOwnDiamondLimitsCache() {
  limitsCache.clear();
}

/** Key of the store's active plan. Stores without a subscription are on Free. */
export async function getActivePlanKey(shop) {
  const subscription = await prisma.appSubscription.findFirst({
    where: { shop, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    select: { planKey: true },
  });
  return subscription?.planKey || "free";
}

/** Entitlements of the store's active plan. */
export async function getStoreEntitlements(shop) {
  const planKey = await getActivePlanKey(shop);
  const plan = await prisma.plan.findUnique({
    where: { key: planKey },
    select: { entitlements: true },
  });
  return plan?.entitlements || getPlan(planKey)?.entitlements || {};
}

/** How many of each feed's stones a plan shows, given the feed sizes in order. */
export function allowedPerFeed(counts, { ownInventoryPercent, ownInventoryMax } = {}) {
  const percent = Math.min(100, Math.max(0, Number(ownInventoryPercent ?? 100)));
  let remaining = Number(ownInventoryMax) > 0 ? Number(ownInventoryMax) : Infinity;
  return counts.map((count) => {
    const allowed = Math.min(Math.ceil((count * percent) / 100), remaining);
    remaining -= allowed;
    return allowed;
  });
}

/**
 * The store's own feeds that its plan only shows in part, as a map of vendor id
 * to the last stone id shown (`null` when none are). Stones aren't changed, so
 * upgrading shows the rest again. The percentage applies to each feed and the
 * maximum to all of them together, paused feeds included.
 */
export async function getOwnDiamondLimits(shop) {
  const domain = String(shop || "").trim().toLowerCase();
  if (!domain) return new Map();
  const cached = limitsCache.get(domain);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const [feeds, entitlements] = await Promise.all([
    prisma.vendor.findMany({
      where: { ownerShop: domain },
      orderBy: { id: "asc" },
      select: { id: true },
    }),
    getStoreEntitlements(domain),
  ]);
  const counts = await Promise.all(
    feeds.map(({ id }) => prisma.diamond.count({ where: { vendorId: id, status: 1 } })),
  );
  const allowed = allowedPerFeed(counts, entitlements);
  const limits = new Map();
  await Promise.all(
    feeds.map(async ({ id }, index) => {
      if (allowed[index] >= counts[index]) return;
      const last =
        allowed[index] > 0
          ? await prisma.diamond.findFirst({
              where: { vendorId: id, status: 1 },
              orderBy: { id: "asc" },
              skip: allowed[index] - 1,
              select: { id: true },
            })
          : null;
      limits.set(id, last?.id ?? null);
    }),
  );
  if (limitsCache.size > 500) limitsCache.clear();
  limitsCache.set(domain, { value: limits, expiresAt: Date.now() + LIMITS_TTL_MS });
  return limits;
}

export function isWithinOwnDiamondLimits(stone, limits) {
  if (!limits.has(stone.vendorId)) return true;
  const lastId = limits.get(stone.vendorId);
  return lastId !== null && String(stone.id) <= lastId;
}

/** Prisma filter for the stones of `vendorIds` the plan shows, or `null` if unlimited. */
export function ownDiamondLimitFilter(vendorIds, limits) {
  const limited = vendorIds.filter((id) => limits.has(id));
  if (!limited.length) return null;
  return {
    OR: [
      { vendorId: { in: vendorIds.filter((id) => !limits.has(id)) } },
      ...limited
        .filter((id) => limits.get(id) !== null)
        .map((id) => ({ vendorId: id, id: { lte: limits.get(id) } })),
    ],
  };
}
