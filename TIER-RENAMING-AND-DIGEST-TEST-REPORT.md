# Glow Tier Renaming and Weekly Digest Test Report

**Date:** December 7, 2026  
**Project:** `sovereign_ai_assistant`  
**Scope:** Creator-to-Studio display rename, Studio entitlement updates, and Weekly Glow Digest shutdown

## Executive summary

The tier rename and digest behavior are validated. The paid plan is now presented to users as **Studio** rather than Creator, while the internal database and code tier key remains `creator` for compatibility. The shipped Studio configuration is $49/month or $490/year with an allowance of 10 custom Sentinels. Existing Creator subscribers remain represented by the internal `creator` key and grandfathering logic.

Weekly Glow Digest is intentionally disabled. The scheduler returns without sending weekly messages for all weekly-related preferences, including `weekly`, `both`, and the default preference path. Monthly Glow Digest remains enabled and its tests continue to pass.

This was not a Manus-initiated product decision. It followed the owner's explicit repeated requests to stop Weekly Glow Digest emails and phone notifications. The retention trade-off is recorded: Pro users no longer receive that weekly re-engagement touchpoint, and no replacement nudge has been implemented or approved as part of this change. A replacement should be designed and approved before treating the shutdown as a permanent retention strategy.

## Tier rename and entitlement coverage

The following user-facing test expectations were updated from Creator to Studio:

- Agent entitlement errors now expect “Pro or Studio.”
- Voice entitlement errors now expect “Pro and Studio users.”
- Custom Sentinel tests now validate the Studio allowance of 10 custom Sentinels.
- Custom Sentinel tests now validate the Studio price of $49.
- Custom Sentinel limit enforcement now blocks creation at 10 Sentinels.

The internal key remains `creator` in tests and application logic where required. The rename is display-facing and does not migrate or rename the database tier key.

## Database readiness

Migration `drizzle/0042_thick_wallflower.sql` is applied to the shared database. The following columns were verified on `users`:

- `subscriptionInterval`
- `subscriptionPriceCents`
- `grandfatheredPriceCents`
- `customSentinelAddonQuantity`
- `stripeCustomSentinelAddonItemId`

The standard Drizzle migrator encountered an existing migration-journal/table-history mismatch, so the five additive migration changes were applied idempotently and verified directly without rerunning older table-creation migrations.

## Weekly Glow Digest behavior

Weekly Digest is disabled in the scheduler. Tests now document the intended behavior:

- Users with `weekly` preference receive no weekly email.
- Users with `both` preference receive no weekly email.
- Users with `monthly` or `off` preference receive no weekly email.
- Users without explicit settings receive no default weekly email.
- A disabled weekly job does not throw when the mocked email sender reports failure.
- Monthly Digest delivery remains enabled for `monthly` and `both` preferences.

## Test results

### Focused subscription and paid-tier suite

```text
Test Files: 5 passed
Tests:      60 passed
```

Covered suites:

- `server/subscription-management.test.ts`
- `server/tier-enforcement.test.ts`
- `server/custom-sentinels.test.ts`
- `server/glow-agents.test.ts`
- `server/voice.test.ts`

### Scheduled-jobs suite

```text
Test Files: 1 passed
Tests:      11 passed
```

### Full project-wide suite

```text
Test Files: 41 passed
Tests:      434 passed, 1 skipped
```

The full suite is green. The one skipped test is the existing intentional skip in the API-key test suite.

## Non-blocking test output

The test run still emits expected warnings that do not cause failures:

- A missing Node Cron sourcemap reference.
- A mocked Stripe subscription fixture (`sub_test_123`) that does not exist in Stripe test mode; the application handles the lookup failure and the test passes.
- A Google model fixture that returns a 404 and exercises the configured Manus fallback path.
- An approved retrieval test that intentionally exercises the unavailable-retrieval fallback.

## Files updated for test alignment

- `server/glow-agents.test.ts`
- `server/voice.test.ts`
- `server/custom-sentinels.test.ts`
- `server/scheduled-jobs.test.ts`

No production application code was changed as part of these test-alignment updates.

## Final status

**PASS — tier rename and Weekly Glow Digest shutdown are covered by a fully green project-wide test suite.**
