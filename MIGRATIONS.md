# Glow database migrations

## Current managed-database state

The managed database migration ledger is stale. It contains only the older migration hashes even though the database already contains schema objects introduced by later local migrations. Do not run the complete historical Drizzle migration sequence blindly: an older statement can attempt to recreate an object that already exists.

## Migration 0042 application record

On 2026-12-07, `drizzle/0042_thick_wallflower.sql` was **not** applied through `pnpm drizzle-kit migrate`. The Drizzle migrator stopped on an earlier table-creation statement because `custom_sentinels` already existed in the managed database while the shared `__drizzle_migrations` ledger was behind the local migration history.

After verifying the live schema, the five additive `users` columns from 0042 were applied directly and idempotently: `subscriptionInterval`, `subscriptionPriceCents`, `grandfatheredPriceCents`, `customSentinelAddonQuantity`, and `stripeCustomSentinelAddonItemId`. All five columns were then verified in the managed database, and the subscription test suite passed.

The shared database ledger does **not** contain a corresponding 0042 row even though the repository's local migration journal lists the 0042 file. This is a known ledger/schema divergence. Before the next real migration, reconcile the ledger against a complete live-schema comparison or establish a new accepted baseline; do not blindly rerun the historical migration sequence and do not insert a fabricated ledger row without that comparison.

## Migration 0043 application record

On 2026-12-07, `drizzle/0043_fair_killmonger.sql` was generated and reviewed but was **not** replayed through the stale Drizzle migrator. Its additive changes were applied directly and idempotently to the managed MySQL database: `users.lastNudgeShownAt`, `user_nudge_reasons`, `user_nudge_events`, and the three supporting indexes. The live schema was queried afterward and verified to contain both tables and the user column. The shared migration ledger remains intentionally unreconciled; do not blindly run the historical sequence.

The generated follow-up `drizzle/0044_bent_mathemanic.sql` adds the unique `(userId, reasonKey)` constraint for reason state. It was also applied directly and idempotently, then verified through `information_schema`; this prevents duplicate state rows during concurrent claims.

The generated `drizzle/0045_strange_wallop.sql` adds `users.subscriptionStartedAt`, which is populated on checkout completion and retained through subscription updates so the annual-switch rule uses the actual subscription age. It was applied directly and idempotently and verified through `information_schema`.

## Migration 0046 application record

On 2026-12-13, `drizzle/0046_unknown_ghost_rider.sql` was generated and reviewed for the Decision object vertical slice. It was **not** replayed through the stale Drizzle migrator. Equivalent idempotent SQL was applied directly to the managed MySQL database for `decisions`, `decision_options`, `decision_actions`, `decision_reviews`, the nullable `round_table_sessions.decisionId` column, and the seven supporting indexes. The live schema was verified through `information_schema` after application. Existing Round Table sessions remain unlinked; no historical backfill was performed.

## Deployment procedure for the next schema change

1. Update `drizzle/schema.ts` and generate the next local migration with `pnpm drizzle-kit generate`.
2. Inspect the generated SQL and the schema diff. Keep the migration additive and narrowly scoped.
3. Compare every statement with the live managed schema. Treat the generated migration as a review artifact, not an instruction to replay stale history.
4. Apply equivalent idempotent SQL directly to the managed database. For columns, guard with an information-schema check or an equivalent `ADD COLUMN IF NOT EXISTS` strategy supported by the managed MySQL version. For tables and indexes, use the corresponding idempotent form.
5. Verify the live schema and run the affected tests, TypeScript check, and production build.
6. Commit the schema, generated migration, snapshot/journal updates, and verification changes together. Record the direct-application decision in the release report.
7. Before the next migration, decide whether to reconcile the managed ledger to the accepted local baseline. Do not mark old migrations as applied or edit the ledger without verifying the full live schema against the intended snapshot.

## Part 1 example

Part 1 adds `users.roundTablesUsedThisMonth` and `users.roundTablesUsageResetAt`. The local generated migration is `drizzle/0041_massive_vector.sql`. The managed database must receive equivalent idempotent `ALTER TABLE users` statements before the checkpoint is released.

## Migration 0047 application record

On 2026-12-16, `drizzle/0047_sleepy_siren.sql` was generated and reviewed for owner-controlled Decision Viewer sharing. The normal `pnpm drizzle-kit migrate` command again stopped on an older `custom_sentinels` table because the managed `__drizzle_migrations` ledger is stale and divergent from the repository history. After verifying that `decision_shares` did not exist, the three statements from 0047 were applied directly through the project database connection. The new table and its decision/status and viewer/status indexes were verified immediately afterward. No existing tables or data were changed, and no historical rows were backfilled.
