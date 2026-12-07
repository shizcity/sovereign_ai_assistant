# Glow database migrations

## Current managed-database state

The managed database migration ledger is stale. It contains only the older migration hashes even though the database already contains schema objects introduced by later local migrations. Do not run the complete historical Drizzle migration sequence blindly: an older statement can attempt to recreate an object that already exists.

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
