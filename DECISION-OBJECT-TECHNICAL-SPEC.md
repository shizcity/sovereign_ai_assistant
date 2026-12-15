# Decision object technical specification

## Product boundary

The Decision is Glow’s primary product object. A Round Table is the deliberation process attached to a Decision. A Decision stores the user’s question, the council’s structured brief, the chosen option, the next action, the review state, and the eventual outcome.

The system must preserve the existing Round Table transcript and reasoning records. The Decision object should link to those records instead of copying their content.

## Lifecycle states

The `status` field uses this state machine:

```text
draft -> deliberating -> brief_ready -> decided -> in_progress -> review_due -> completed
  |          |              |             |           |             |
  +----------+--------------+-------------+-----------+-------------+
                         archived
```

### State definitions

| State | Meaning | User-visible action |
|---|---|---|
| `draft` | The user has started a Decision but has not run a Round Table. | Edit the question, context, options, and deadline. |
| `deliberating` | A linked Round Table is running. | Watch progress, interrupt, or wait for completion. |
| `brief_ready` | A Round Table completed and produced a structured brief. | Review the council’s recommendation and disagreement. |
| `decided` | The user recorded a choice. | Confirm the next action and expected outcome. |
| `in_progress` | The user has an active action attached to the Decision. | Update or complete the action. |
| `review_due` | The review date has arrived. | Record what happened. |
| `completed` | The user recorded an outcome. | Read the learning summary or archive the Decision. |
| `archived` | The user removed the Decision from active views. | Restore or permanently delete according to retention policy. |

`draft` may move directly to `archived`. `brief_ready` may move back to `deliberating` when the user asks the council to reconsider. `completed` may move to `in_progress` only when the user explicitly creates a follow-up action. The server owns all transitions.

## Core database schema

The following Drizzle/MySQL tables are the recommended additive schema. Table and column names follow the existing camelCase database convention.

### `decisions`

This is the aggregate root. It stores queryable lifecycle data and the latest structured brief. It does not store a duplicate Round Table transcript.

```ts
export const decisions = mysqlTable("decisions", {
  id: int("id").autoincrement().primaryKey(),
  uuid: varchar("uuid", { length: 36 }).notNull().unique(),
  userId: int("userId").notNull(),

  title: varchar("title", { length: 180 }).notNull(),
  question: text("question").notNull(),
  context: text("context"),
  decisionType: varchar("decisionType", { length: 48 }),
  status: mysqlEnum("status", [
    "draft",
    "deliberating",
    "brief_ready",
    "decided",
    "in_progress",
    "review_due",
    "completed",
    "archived",
  ]).default("draft").notNull(),

  deadlineAt: timestamp("deadlineAt"),
  recommendation: text("recommendation"),
  recommendationOptionId: int("recommendationOptionId"),
  confidenceScore: float("confidenceScore"),
  minorityOpinion: text("minorityOpinion"),
  keyRisks: json("keyRisks").$type<string[]>(),
  tradeoffs: json("tradeoffs").$type<string[]>(),
  briefJson: json("briefJson").$type<DecisionBrief>(),
  briefVersion: int("briefVersion").default(1).notNull(),

  chosenOptionId: int("chosenOptionId"),
  choiceReason: text("choiceReason"),
  nextReviewAt: timestamp("nextReviewAt"),
  expectedOutcome: text("expectedOutcome"),
  actualOutcome: text("actualOutcome"),
  learningSummary: text("learningSummary"),

  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  decidedAt: timestamp("decidedAt"),
  completedAt: timestamp("completedAt"),
  archivedAt: timestamp("archivedAt"),
}, (t) => [
  index("idx_decisions_user_status_updated").on(t.userId, t.status, t.updatedAt),
  index("idx_decisions_user_review").on(t.userId, t.status, t.nextReviewAt),
  index("idx_decisions_user_created").on(t.userId, t.createdAt),
]);
```

The application should use `uuid` for URLs, client references, sharing, and analytics identifiers. The numeric `id` remains an internal relational key.

### `decision_options`

Options are separate rows so users can select one without modifying the original council brief.

```ts
export const decisionOptions = mysqlTable("decision_options", {
  id: int("id").autoincrement().primaryKey(),
  decisionId: int("decisionId").notNull(),
  label: varchar("label", { length: 180 }).notNull(),
  description: text("description"),
  pros: json("pros").$type<string[]>(),
  cons: json("cons").$type<string[]>(),
  riskLevel: mysqlEnum("riskLevel", ["low", "medium", "high"]),
  sortOrder: int("sortOrder").default(0).notNull(),
  source: mysqlEnum("source", ["user", "council", "user_and_council"]).default("council").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_decision_options_decision_order").on(t.decisionId, t.sortOrder),
]);
```

The server must verify that `recommendationOptionId` and `chosenOptionId` belong to the same Decision before writing them.

### `decision_actions`

Actions convert the Decision into an observable next step.

```ts
export const decisionActions = mysqlTable("decision_actions", {
  id: int("id").autoincrement().primaryKey(),
  decisionId: int("decisionId").notNull(),
  description: varchar("description", { length: 500 }).notNull(),
  status: mysqlEnum("status", ["open", "completed", "cancelled"]).default("open").notNull(),
  dueAt: timestamp("dueAt"),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, (t) => [
  index("idx_decision_actions_decision_status").on(t.decisionId, t.status),
  index("idx_decision_actions_due").on(t.status, t.dueAt),
]);
```

A Decision can have multiple actions. The first action created after a choice may be marked as the primary action in application state or through a future `isPrimary` column.

### `decision_reviews`

Reviews record what happened without overwriting the original expectation.

```ts
export const decisionReviews = mysqlTable("decision_reviews", {
  id: int("id").autoincrement().primaryKey(),
  decisionId: int("decisionId").notNull(),
  reviewType: mysqlEnum("reviewType", ["scheduled", "manual", "action_completed"]).notNull(),
  outcome: text("outcome").notNull(),
  result: mysqlEnum("result", ["better", "as_expected", "worse", "unclear"]),
  lesson: text("lesson"),
  confidenceAfter: float("confidenceAfter"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_decision_reviews_decision_created").on(t.decisionId, t.createdAt),
]);
```

A completed review updates the Decision’s `actualOutcome`, `learningSummary`, and `status` in the same server transaction that inserts the review.

## Structured brief contract

The first version should use a validated server-side schema. The model may generate the brief, but the server must parse and validate it before storing it.

```ts
export type DecisionBrief = {
  schemaVersion: 1;
  decisionStatement: string;
  options: Array<{
    optionId?: number;
    label: string;
    strongestCase: string;
    risks: string[];
    conditionsForSuccess: string[];
  }>;
  keyDisagreements: Array<{
    topic: string;
    positions: Array<{ sentinelId: number; position: string }>;
  }>;
  recommendation: {
    optionLabel: string;
    rationale: string;
    confidence: number;
  };
  minorityOpinion?: string;
  nextAction?: string;
  suggestedReviewAt?: string;
};
```

Validation rules:

- `decisionStatement` is required and capped at 1,000 characters.
- There must be at least two options and no more than six.
- Confidence values must be between `0` and `1`.
- Each Sentinel position must reference a Sentinel present in the linked Round Table.
- The server rejects unknown fields only if the parser is configured for strict mode; otherwise it ignores them before persistence.
- Model output must never be treated as an authorization decision or a lifecycle transition.

## Existing table changes

### `round_table_sessions`

Add a nullable `decisionId` column and an index:

```ts
decisionId: int("decisionId"),
```

The existing `question`, `finalAnswer`, `contradictions`, reasoning, and token usage fields remain authoritative for the session. `round_table_sessions.decisionId` links the completed deliberation to its Decision.

### `memory_suggestions`

Add a nullable `decisionId` column. A suggestion generated from a Decision can then be accepted into the correct Decision or converted into a private Sentinel memory.

```ts
decisionId: int("decisionId"),
```

### `sentinel_memory_entries`

Add a nullable `decisionId` column. This connects a saved decision insight to a Decision without moving or duplicating its content.

```ts
decisionId: int("decisionId"),
```

### `user_nudge_events`

Add a nullable `decisionId` column. This lets product analytics distinguish a review card from a generic action card while keeping all content out of analytics.

```ts
decisionId: int("decisionId"),
```

Only the opaque Decision UUID or internal ID may be used in server storage and analytics properties. Never send `question`, `context`, `recommendation`, outcome text, or action text to PostHog.

## API specification

All Decision procedures are protected procedures except explicitly public share reads. Every protected procedure checks `decision.userId === ctx.user.id`.

### Decision creation and deliberation

```text
decisions.createDraft
Input: title?, question, context?, decisionType?, deadlineAt?, options[]?
Returns: decision { uuid, status: "draft" }

roundTable.start
Input: decisionUuid, question?, sentinelIds, maxRounds, deliberationMode
Server action:
  1. Resolve and authorize the Decision.
  2. Set status to deliberating.
  3. Create the Round Table session with decisionId.
  4. Run the existing deliberation engine.
  5. Generate and validate DecisionBrief.
  6. Store the brief and set status to brief_ready.
Returns: session and decision summary.
```

The existing Round Table endpoint can remain backward-compatible for sessions without a Decision during migration. New product flows should always provide `decisionUuid`.

### Brief and choice

```text
decisions.get
Input: uuid
Returns: decision, options, actions, latest review, linked sessions

 decisions.updateDraft
Input: uuid, title?, question?, context?, decisionType?, deadlineAt?, options[]?
Allowed status: draft

 decisions.regenerateBrief
Input: uuid, sessionId
Allowed status: brief_ready or decided
Server verifies session ownership and decisionId before regenerating.

 decisions.choose
Input: uuid, optionId, choiceReason?, expectedOutcome?, nextReviewAt?
Allowed status: brief_ready
Server action:
  1. Verify option ownership.
  2. Store chosenOptionId and choice fields.
  3. Set decidedAt and status to decided.
```

### Action and review

```text
decisions.addAction
Input: uuid, description, dueAt?
Allowed status: decided or in_progress
Sets status to in_progress when the first open action is created.

decisions.completeAction
Input: uuid, actionId
Verifies action ownership and marks it completed.

decisions.recordReview
Input: uuid, reviewType, outcome, result?, lesson?, confidenceAfter?
Server action:
  1. Insert decision_reviews row.
  2. Update actualOutcome and learningSummary.
  3. Set status to completed.
  4. Clear or retain nextReviewAt according to the review result.

decisions.archive
Input: uuid
Allowed status: any except deliberating
Sets status archived and archivedAt.

decisions.restore
Input: uuid
Sets status to the last non-archived state stored in an audit record.
```

### Decision history

```text
decisions.list
Input: status?, decisionType?, cursor?, limit?
Returns only the caller’s Decisions.

 decisions.reviewDue
Input: limit?, cursor?
Returns user-owned Decisions where status = review_due or nextReviewAt <= NOW().
```

Review eligibility must be evaluated when the user opens the app or Decision area. It must not trigger an email, push, SMS, browser notification, or notification-bell event.

## Server-side transition rules

Implement transitions in one service, such as `server/decisions.ts`. Routers should call the service rather than update status fields directly.

```ts
const transitions = {
  draft: ["deliberating", "archived"],
  deliberating: ["brief_ready", "draft", "archived"],
  brief_ready: ["deliberating", "decided", "archived"],
  decided: ["in_progress", "review_due", "archived"],
  in_progress: ["review_due", "completed", "archived"],
  review_due: ["in_progress", "completed", "archived"],
  completed: ["in_progress", "archived"],
  archived: ["draft", "brief_ready", "decided", "in_progress", "completed"],
} as const;
```

Each transition should record `fromStatus`, `toStatus`, `actorUserId`, and `createdAt` in a lifecycle history table if auditability is required. The minimum viable release can use the Decision’s timestamps and reviews, but a history table is recommended before collaboration is added.

## Optional lifecycle history table

```ts
export const decisionEvents = mysqlTable("decision_events", {
  id: int("id").autoincrement().primaryKey(),
  decisionId: int("decisionId").notNull(),
  userId: int("userId").notNull(),
  eventType: varchar("eventType", { length: 48 }).notNull(),
  fromStatus: varchar("fromStatus", { length: 24 }),
  toStatus: varchar("toStatus", { length: 24 }),
  metadata: json("metadata").$type<Record<string, string | number | boolean | null>>(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, (t) => [
  index("idx_decision_events_decision_created").on(t.decisionId, t.createdAt),
  index("idx_decision_events_user_created").on(t.userId, t.createdAt),
]);
```

`metadata` must contain identifiers and categories only. It must not contain user question text, action text, answer text, or private memory content.

## Privacy and authorization requirements

- Every read, update, archive, choice, action, and review operation must verify ownership through the Decision row.
- The client may use the Decision UUID, but it may not supply `userId` as an authorization field.
- Public sharing must use a separate share-token table and an explicit `isPublic` or share permission. A Decision is private by default.
- Public Decision pages must never expose private context, memory snippets, unselected options, internal reasoning chains, or account information.
- Delete must remove or anonymize dependent Decision records according to the existing account-deletion policy.
- Analytics may include `decision_id`, `decision_type`, `status`, `sentinel_count`, and duration buckets. It must not include Decision content.
- Decision content must not be included in nudge copy or server analytics properties.

## Index and query requirements

The first release needs these query paths:

1. User’s active Decisions ordered by most recently updated.
2. User’s Decisions due for review.
3. Decision by UUID with ownership check.
4. Options, actions, reviews, and sessions by Decision ID.
5. Aggregate decision counts by status for the Today dashboard.

The indexes listed above support those paths. Add a composite index on `(decisionId, createdAt)` to each dependent table that is queried chronologically. Do not add foreign keys until the live managed schema and the stale Drizzle ledger have been reconciled; follow the project’s additive, idempotent migration process.

## Migration sequence

Use separate additive migrations and apply them directly after reviewing the generated SQL:

1. Create `decisions`.
2. Create `decision_options`.
3. Create `decision_actions`.
4. Create `decision_reviews`.
5. Add nullable `decisionId` columns to `round_table_sessions`, `memory_suggestions`, `sentinel_memory_entries`, and `user_nudge_events`.
6. Add indexes for user status, review dates, and dependent lookups.
7. Add `decision_events` before collaboration or audit-sensitive actions are released.

Existing Round Table sessions remain unlinked. No historical backfill should be performed in the first release.

## Implementation order

### Slice 1: Decision Brief

- Add the core tables and schema types.
- Add `decisionId` to new Round Table sessions.
- Create a Decision draft from the New Decision flow.
- Run the existing Round Table against that Decision.
- Generate and validate `DecisionBrief`.
- Render the brief and save it privately.

### Slice 2: Choice and action

- Add `decisions.choose`.
- Add `decision_actions` and the action panel.
- Add mobile layouts and empty states.
- Add product analytics with identifiers only.

### Slice 3: Review and outcome

- Add `decision_reviews`.
- Add the Today review-due surface.
- Add in-app review cards using the existing server-enforced nudge framework.
- Add expected-versus-actual comparison.

### Slice 4: Council quality

- Add structured Sentinel contributions and disagreement summaries.
- Add helpfulness ratings.
- Add evaluation fixtures for brief quality, persona distinction, and recommendation clarity.

### Slice 5: Sharing

- Add explicit private-room and public-share permissions.
- Add a separate share-token model.
- Keep private Decision context and memory excluded from public pages.

## Acceptance criteria for the first release

- A user can create a Decision without creating a duplicate transcript.
- A completed Round Table is linked to exactly one owned Decision.
- A valid Round Table result produces a schema-valid Decision Brief.
- A user can select an existing option and create a next action.
- A user can set a review date and later record an outcome.
- Invalid status transitions return a typed client error and do not mutate data.
- Every Decision query enforces ownership server-side.
- Analytics contains no question text, answer text, context, memory content, or action text.
- Existing Round Table sessions without a Decision continue to work.
- Weekly Glow Digest remains disabled, and no external notification path is added.
- Schema changes are additive, idempotently applied, and documented in `MIGRATIONS.md`.
