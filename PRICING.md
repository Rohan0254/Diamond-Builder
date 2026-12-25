# BYOR plans (USD)

| Plan | Monthly | Yearly | Own diamonds shown | CSV upload |
| --- | --- | --- | --- | --- |
| Free | $0 | $0 | 10% of each feed | 5 MB |
| Basic | $39 | $390 | Up to 1,000 in total | 5 MB |
| Advance | $110 | $1,100 | 100% | 5 MB |

Every plan includes the Ring Builder, Appearance Manager and sample diamonds. The plan page opens on yearly prices.

Annual billing charges the full yearly amount, equivalent to ten monthly payments (approximately 17% savings). Free has no Shopify charge. Paid plans have no free trial: `trialDays` is 0 on every `Plan` row, and the plan page only mentions a trial when that value is above 0.

The own-diamond and upload limits are enforced by `app/data/own-diamond-limits.js` from the plan's `entitlements` (`ownInventoryPercent`, `ownInventoryMax`, `uploadLimitMb`). Stones past the limit are hidden from the storefront and can't be added to the cart; nothing is deleted, so upgrading shows them again. Only advertise features the app has.

The Plan collection remains the billing source of truth. Defaults live in app/lib/plans.js. To deliberately update the deployed catalog after generating Prisma, run node --env-file=.env scripts/sync-byor-plans.mjs. This deactivates any other plan without altering existing subscription records or charging merchants.
