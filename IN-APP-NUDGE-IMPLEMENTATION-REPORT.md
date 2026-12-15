# Glow In-App Re-engagement Nudge Implementation Report

Date: 2026-12-07

## Scope and safety boundary

Glow now has a server-enforced, in-app-only re-engagement card path. The implementation does not create or extend email, push, SMS, browser, or notification-bell delivery. Weekly Glow Digest remains disabled permanently, and the existing Round Table completion notification was not reused for nudges.

The card is rendered in normal document flow, is not modal or blocking, contains one sentence and one dismiss button, and is requested only by a completed action surface. The client does not decide eligibility or caps.

## Where the counters and state live

- `users.lastNudgeShownAt`: the rolling seven-day impression claim timestamp.
- `user_nudge_reasons`: one row per `(userId, reasonKey)`; stores `shownAt` and permanent `dismissedAt`. A unique database index prevents duplicate reason-state rows.
- `user_nudge_events`: immutable `shown`, `clicked`, and `dismissed` audit rows. `shown` rows are the source of truth for the calendar-month count.
- `users.subscriptionStartedAt`: populated on checkout completion and retained through subscription updates for the 45-day annual-switch rule.

The schema source is `drizzle/schema.ts`. The generated migration artifacts are `drizzle/0043_fair_killmonger.sql`, `drizzle/0044_bent_mathemanic.sql`, and `drizzle/0045_strange_wallop.sql`. Because the shared Drizzle ledger is stale, all three additive changes were applied idempotently directly to the managed MySQL database and verified with `information_schema`; the decision is recorded in `MIGRATIONS.md`.

## Exact enforcement queries and checks

### Rule 3: one card per rolling seven days

The server first checks the user's current row and then performs this conditional update inside the claim transaction:

```sql
UPDATE users
SET lastNudgeShownAt = :now
WHERE id = :userId
  AND (lastNudgeShownAt IS NULL OR lastNudgeShownAt < :nowMinus7Days);
```

The claim is accepted only when the update affects exactly one row. A second request immediately after a successful claim affects zero rows and returns no card. This is a database-backed server check; no local storage or client session flag is trusted.

### Rule 4: reason suppression and permanent dismissal

The server reads the reason state with:

```sql
SELECT *
FROM user_nudge_reasons
WHERE userId = :userId AND reasonKey = :reasonKey
LIMIT 1;
```

It rejects the reason when `dismissedAt IS NOT NULL`. Otherwise it rejects it when `shownAt >= :nowMinus30Days`; an absent row or a shown timestamp older than 30 days is eligible. Dismissal is persisted by an insert-or-update operation and is never cleared automatically.

### Rule 5: maximum three cards per calendar month

The server counts only impression rows from the current calendar month:

```sql
SELECT COUNT(*) AS count
FROM user_nudge_events
WHERE userId = :userId
  AND eventType = 'shown'
  AND createdAt >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01');
```

A count of three or more prevents a claim, regardless of reason or action.

### Rule 6: last activity within 30 days

The server reloads the user row and rejects the claim when:

```sql
SELECT * FROM users WHERE id = :userId LIMIT 1;
```

Then it requires `lastSignedIn >= :nowMinus30Days`. This uses the existing authenticated activity field rather than creating a client-maintained activity signal.

### Action-only enforcement

The claim API is `nudges.getForAction`, a protected mutation accepting an action type and action ID. It independently verifies a recent server record before selecting a reason:

- Round Table: `round_table_sessions.userId = :userId`, matching ID, `status = 'completed'`, and `completedAt > :nowMinus30Minutes`.
- Sentinel save: `custom_sentinels.userId = :userId`, matching ID, and `updatedAt > :nowMinus30Minutes`.
- Publish: `sentinel_store_listings.creatorId = :userId`, matching ID, an owned custom Sentinel join, status `pending` or `published`, and `updatedAt > :nowMinus30Minutes`.
- Billing: the API supports `billing_saved`, but no separate in-app billing-setting save mutation exists in the current product; checkout initiation is deliberately not treated as a completed billing-setting save.

No page-load or sign-in query calls the claim API.

## Reason eligibility and exact copy

- `return_to_round_table`: after a verified completed Round Table.
- `sentinel_slot`: Pro or Studio after a verified custom Sentinel save.
- `publish`: Studio after a verified Store publish action and owned Sentinel.
- `annual_switch`: paid monthly subscriber whose `subscriptionStartedAt` is more than 45 days old.

The four copies are stored server-side in `server/nudges.ts` exactly as requested. The server returns at most one card.

## Analytics

The server and client allowlists now include `nudge_shown` and `nudge_clicked`. The server records `nudge_shown` when it inserts the impression row, and records `nudge_clicked` on the click procedure. Only `reason_key` is sent; no message, question, answer, or content is sent.

## UI wiring

`client/src/components/InAppNudgeCard.tsx` is the reusable inline card. It has no fixed positioning, modal, overlay, notification, or stacking behavior.

It is wired after:

- Round Table completion in `client/src/pages/RoundTable.tsx`.
- Custom Sentinel create/edit success in `client/src/pages/MySentinels.tsx`.
- Studio Store publish success in `client/src/pages/SentinelStorePublish.tsx`.

The server's rolling claim remains the primary “not twice in one session” enforcement, even if a client action surface is revisited.

## Tests and validation

Focused nudge suite: **9 tests passed**. It covers the exact Round Table copy, immediate second claim blocked within seven days, disabled flag, 30-day suppression, permanent dismissal, monthly cap, stale activity, verified action requirement, Pro Sentinel-slot copy, Studio publish copy, and annual-switch copy.

Project-wide suite: **42 test files passed; 443 tests passed; 1 skipped**.

TypeScript: `pnpm check` passed.

Production build: `pnpm build` passed.

## Weekly Digest status

Weekly Glow Digest remains disabled. No replacement email, push, SMS, browser notification, or new notification-bell path was added. The replacement is strictly an inline card shown inside a screen the user has already opened after a verified completed action.
