# Decisions developer guide

This guide explains how to create, read, progress, archive, restore, and complete Decisions through Glow's protected tRPC API.

The feature is private by default. Every procedure runs with the authenticated user from `ctx.user`; callers do not pass an owner ID. Server-side ownership checks are applied before a Decision or any child resource is read or changed.

## Where the feature lives

| Concern | File |
|---|---|
| Client hub | `client/src/pages/Decisions.tsx` |
| Protected tRPC router | `server/routers/decisions.ts` |
| Persistence and domain operations | `server/decisions.ts` |
| State machine | `server/decision-domain.ts` |
| Client route | `/decisions` |
| New Decision route | `/new-decision` |
| Detail route | `/decision/:uuid` |

The router is mounted under the `decisions` namespace. Client calls therefore use names such as `trpc.decisions.list.useQuery()` and `trpc.decisions.createDraft.useMutation()`.

## Quick start from a React client

The project uses the generated tRPC React client. A minimal hub query and create flow looks like this:

```tsx
import { trpc } from "@/lib/trpc";

export function DecisionsExample() {
  const utils = trpc.useUtils();
  const decisions = trpc.decisions.list.useQuery({
    limit: 25,
    offset: 0,
  });

  const createDraft = trpc.decisions.createDraft.useMutation({
    onSuccess: () => utils.decisions.list.invalidate(),
  });

  function create() {
    createDraft.mutate({
      title: "Choose a launch date",
      question: "Which launch date best balances readiness and momentum?",
      context: "The team is ready, but support capacity is limited.",
      decisionType: "product",
      options: [
        {
          label: "Launch this month",
          description: "Move quickly with a smaller initial release.",
          pros: ["Earlier learning"],
          cons: ["Less preparation time"],
          riskLevel: "medium",
          sortOrder: 0,
        },
      ],
    });
  }

  if (decisions.isLoading) return <p>Loading Decisions…</p>;
  if (decisions.isError) return <p>Unable to load Decisions.</p>;

  return (
    <>
      <button onClick={create} disabled={createDraft.isPending}>
        Create Decision
      </button>
      <ul>
        {decisions.data?.map((decision) => (
          <li key={decision.uuid}>{decision.title}</li>
        ))}
      </ul>
    </>
  );
}
```

Use the authenticated application client rather than calling the procedures anonymously. All procedures in this reference are `protectedProcedure`s.

## Status model and valid transitions

The supported statuses are:

```text
draft
deliberating
brief_ready
decided
in_progress
review_due
completed
archived
```

The state machine accepts these transitions:

| From | Valid next statuses |
|---|---|
| `draft` | `deliberating`, `archived` |
| `deliberating` | `brief_ready`, `draft`, `archived` |
| `brief_ready` | `deliberating`, `decided`, `archived` |
| `decided` | `in_progress`, `review_due`, `archived` |
| `in_progress` | `review_due`, `completed`, `archived` |
| `review_due` | `in_progress`, `completed`, `archived` |
| `completed` | `in_progress`, `archived` |
| `archived` | `draft`, `brief_ready`, `decided`, `in_progress`, `completed` |

An invalid transition produces a tRPC `BAD_REQUEST` error with a message such as `Decision cannot transition from draft to completed.`

## API reference

### `decisions.createDraft`

Creates an owner-scoped Decision in `draft` status. The server generates the UUID.

**Input:**

```ts
{
  title: string;                 // 1–180 characters
  question: string;              // 10–5000 characters
  context?: string | null;       // up to 10,000 characters
  decisionType?: string | null;  // up to 48 characters
  deadlineAt?: Date | null;
  options?: Array<{
    label: string;               // 1–180 characters
    description?: string | null; // up to 5,000 characters
    pros?: string[];             // up to 20 entries, each up to 1,000 characters
    cons?: string[];             // up to 20 entries, each up to 1,000 characters
    riskLevel?: "low" | "medium" | "high";
    sortOrder?: number;          // integer from 0 to 100
  }>;
}
```

`deadlineAt` and other date inputs are accepted through Zod date coercion. ISO date strings are appropriate when using the serialized client transport.

**Returns:** The newly created owner Decision.

**Errors:** Validation errors return `BAD_REQUEST`. Database unavailability returns `INTERNAL_SERVER_ERROR`.

### `decisions.list`

Lists the authenticated user's Decisions, ordered by most recently updated.

**Input:**

```ts
{
  status?: DecisionStatus;
  limit?: number;  // default 25, maximum 100
  offset?: number; // default 0
}
```

The entire input is optional. The default request is equivalent to `{ limit: 25, offset: 0 }`.

**Returns:** An array of Decision rows. Use `status: "archived"` for the Archived section.

### `decisions.get`

Returns a Decision aggregate for the authenticated owner.

**Input:**

```ts
{ uuid: string } // UUID
```

**Returns:**

```ts
{
  decision: DecisionRow;
  options: DecisionOption[];
  actions: DecisionAction[];
  reviews: DecisionReview[];
  sessions: Array<{
    id: number;
    status: string;
    createdAt: Date;
    completedAt: Date | null;
  }>;
}
```

The query checks both the Decision UUID and `ctx.user.id`. A Decision owned by another user is returned as `NOT_FOUND`, preventing cross-user existence disclosure.

### `decisions.updateDraft`

Updates editable draft fields.

**Input:**

```ts
{
  uuid: string;
  title?: string;
  question?: string;
  context?: string | null;
  decisionType?: string | null;
  deadlineAt?: Date | null;
}
```

Only Decisions with status `draft` can be edited. Calling this procedure for another status returns `BAD_REQUEST`.

### `decisions.beginDeliberation`

Moves a Decision from `draft` to `deliberating`.

**Input:** `{ uuid: string }`

Use this before linking or running the Round Table that will produce the Decision Brief.

### `decisions.linkRoundTable`

Associates a user's Round Table session with a Decision.

**Input:**

```ts
{
  uuid: string;
  sessionId: number; // positive integer
}
```

The session must belong to the authenticated user. A session already linked to a different Decision is rejected.

### `decisions.markDeliberationComplete`

Validates a supplied Decision Brief and moves the Decision from `deliberating` to `brief_ready`.

**Input:**

```ts
{
  uuid: string;
  brief?: Record<string, unknown> | null;
}
```

A non-null Brief is required. A linked Round Table session is also required. The server validates the Brief against the stored Decision options and the Sentinels recorded in the linked session before persisting it.

### `decisions.rebuildBrief`

Rebuilds a Decision Brief from the latest completed linked Round Table session.

**Input:** `{ uuid: string }`

This operation does not run Sentinels again and does not reserve a Free Round Table allowance. The Decision must be `deliberating`, and a completed linked session must exist.

### `decisions.transition`

Applies a state-machine transition.

**Input:**

```ts
{
  uuid: string;
  to: DecisionStatus;
}
```

Prefer the named procedures for common transitions. Use this procedure when a workflow needs a validated transition that does not have a dedicated helper.

### `decisions.choose`

Records the selected option from a ready Decision Brief and moves the Decision to `decided`.

**Input:**

```ts
{
  uuid: string;
  optionId: number;
  choiceReason?: string | null;    // up to 5,000 characters
  expectedOutcome?: string | null; // up to 5,000 characters
  nextReviewAt?: Date | null;
}
```

The option must belong to the same Decision. An option from another Decision is rejected as `NOT_FOUND`.

### `decisions.addAction`

Adds an implementation action after an option has been chosen.

**Input:**

```ts
{
  uuid: string;
  description: string; // 1–500 characters
  dueAt?: Date | null;
}
```

The Decision must be `decided` or `in_progress`. Creating the first action automatically moves a `decided` Decision to `in_progress`.

**Returns:**

```ts
{
  actionId: number;
  decision: DecisionRow;
}
```

### `decisions.completeAction`

Marks an action as completed.

**Input:**

```ts
{
  uuid: string;
  actionId: number;
}
```

The action must belong to the supplied Decision and the authenticated owner.

### `decisions.recordReview`

Records an outcome review and completes the Decision.

**Input:**

```ts
{
  uuid: string;
  reviewType: "scheduled" | "manual" | "action_completed";
  outcome: string; // 1–10,000 characters
  result?: "better" | "as_expected" | "worse" | "unclear";
  lesson?: string | null; // up to 10,000 characters
  confidenceAfter?: number | null; // 0 to 1
}
```

Reviews are accepted when the Decision is `review_due`, `in_progress`, or `decided`. The operation stores the review, sets the actual outcome and learning summary, marks the Decision `completed`, and records `completedAt`.

### `decisions.archive`

Archives a Decision.

**Input:** `{ uuid: string }`

This is equivalent to a transition to `archived`, subject to the state machine. The hub uses this procedure for its owner-only Archive control.

### `decisions.restore`

Restores an archived Decision.

**Input:** `{ uuid: string }`

Only an archived Decision can be restored. The server selects the restore status:

- `brief_ready` when a stored Decision Brief exists.
- `draft` when no stored Decision Brief exists.

The hub uses this procedure for its owner-only Restore Decision control.

## Error handling

The router maps domain errors to these tRPC codes:

| Condition | Code |
|---|---|
| Invalid state transition | `BAD_REQUEST` |
| Input or lifecycle validation failure | `BAD_REQUEST` |
| Decision or child resource outside the user's scope | `NOT_FOUND` |
| Database unavailable | `INTERNAL_SERVER_ERROR` |

A client should show a friendly retry or validation message. Do not expose database errors or use client-provided ownership fields in error messages.

Example mutation handling:

```tsx
const archive = trpc.decisions.archive.useMutation({
  onSuccess: () => utils.decisions.list.invalidate(),
  onError: (error) => {
    if (error.data?.code === "NOT_FOUND") {
      setMessage("That Decision is no longer available.");
    } else {
      setMessage("We could not archive this Decision. Please try again.");
    }
  },
});
```

## Authorization rules for new procedures

When adding a Decisions procedure, follow this sequence:

1. Declare it with `protectedProcedure`.
2. Accept a Decision UUID, never a user ID, as the resource selector.
3. Load the Decision through `getOwnedDecision(ctx.user.id, uuid)`.
4. Load child rows using both the parent Decision ID and the authenticated user scope where applicable.
5. Use `canAccessDecisionChild` for option and action ownership checks.
6. Map missing or out-of-scope resources to `NOT_FOUND`.
7. Add a cross-user regression test.

The authorization helper intentionally evaluates ownership from the server-loaded row. A client-supplied owner ID must never be used to grant access.

## Testing checklist

A Decisions change should include tests for:

- Creating a draft with and without options.
- Pagination and status filtering in `list`.
- Reading an aggregate with options, actions, reviews, and linked sessions.
- Every valid state transition needed by the flow.
- Invalid transitions returning `BAD_REQUEST`.
- Editing only while `draft`.
- Linking only the authenticated user's Round Table session.
- Rejecting a session already linked to another Decision.
- Brief validation and rebuild behavior.
- Choosing only an option belonging to the same Decision.
- Action and review status rules.
- Owner-only archive and restore behavior.
- A user being unable to read or mutate another user's Decision, option, action, or session.

The production release includes lifecycle and SSR route regression coverage. The public route check confirms that `/decisions` is registered for SSR while unknown private Decision URLs still return HTTP 404.

## Current V1 boundary

Decisions are owner-only in the shipped V1 implementation. The product permission model reserves a Viewer role for explicit owner-controlled, read-only sharing, but invitation and sharing endpoints are not part of the current API. Do not build a Viewer UI against assumed procedures until those server endpoints are added and tested.
