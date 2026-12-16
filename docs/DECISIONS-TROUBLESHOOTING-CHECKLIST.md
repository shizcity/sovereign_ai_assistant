# Decisions troubleshooting checklist

Use this checklist when the Decisions hub or API returns an authorization error, lifecycle error, missing data, or an unexpected server failure.

The Decisions API is private by default. Every procedure is protected and resolves ownership from the authenticated session. A client-provided user ID must never be used to authorize access.

## Fast triage

Start with these checks before changing code:

- [ ] Confirm the user is authenticated.
- [ ] Confirm the request is calling the `decisions` router namespace.
- [ ] Confirm the Decision identifier is a valid UUID.
- [ ] Confirm the Decision belongs to the authenticated user.
- [ ] Confirm the requested operation is valid for the current Decision status.
- [ ] Confirm child resources belong to the same Decision.
- [ ] Confirm the database is available.
- [ ] Confirm the client renders a friendly message instead of exposing raw server output.
- [ ] Re-run the relevant cross-user and lifecycle regression tests.

The main production routes are:

- `/decisions` — authenticated Decisions hub.
- `/new-decision` — New Decision flow.
- `/decision/:uuid` — Decision detail or Brief flow.

## Error code reference

| tRPC code | Typical cause | Correct client behavior |
|---|---|---|
| `BAD_REQUEST` | Invalid input, invalid lifecycle transition, invalid Brief, or an operation that is not allowed for the current status. | Explain what must change. Keep the user on the current page. |
| `NOT_FOUND` | Invalid UUID, missing Decision, or a resource outside the authenticated user's scope. | Use neutral missing-resource copy. Do not say whether another user's Decision exists. |
| `INTERNAL_SERVER_ERROR` | Database unavailable or an unexpected server failure. | Show a friendly retry state. Log the technical detail server-side only. |
| Authentication failure | No valid authenticated session for a protected procedure. | Redirect or show the normal sign-in state. Do not retry the protected request indefinitely. |

## 1. The Decisions hub shows no data

### Symptoms

- The user sees an empty state even though they expect existing Decisions.
- The query returns an empty array.
- The hub shows `Your next decision starts here.` for an existing account.

### Checks

- [ ] Inspect the network request for `decisions.list`.
- [ ] Confirm the request contains the authenticated session cookie or authorization context.
- [ ] Confirm the request is not being made with `enabled: false` because `user` is missing.
- [ ] Confirm the query is not applying an unintended `status` filter.
- [ ] Confirm `limit` and `offset` values are valid.
- [ ] Query the `decisions` table using the authenticated user's numeric ID.
- [ ] Check whether the expected rows are archived. The hub separates archived rows from Active and Completed sections.
- [ ] Confirm the server ordered the rows by `updatedAt` and did not apply a stale cache.

### Expected implementation

The hub uses an owner-scoped list query similar to:

```tsx
const decisionsQuery = trpc.decisions.list.useQuery(
  { limit: 100, offset: 0 },
  { enabled: Boolean(user), retry: false },
);
```

The server filters by `decisions.userId = ctx.user.id`. It must not list all Decisions and filter them in the browser.

### Fixes

- Restore the authenticated session before loading the query.
- Invalidate `utils.decisions.list` after creating, archiving, or restoring a Decision.
- Remove an accidental status filter or incorrect pagination offset.
- Fix the server query if it is using a client-provided owner ID.
- Add a test proving a user sees their own row and not another user's row.

## 2. `decisions.get` returns `NOT_FOUND`

### Symptoms

- Opening `/decision/:uuid` shows a missing-resource state.
- The API returns `NOT_FOUND` for a UUID that appears valid.
- A Decision is visible in the hub but cannot be opened.

### Checks

- [ ] Confirm the UUID is copied without URL decoding or truncation errors.
- [ ] Confirm the UUID passes `z.string().uuid()`.
- [ ] Confirm the row exists in the `decisions` table.
- [ ] Confirm the row's `userId` equals the authenticated user's ID.
- [ ] Confirm the detail query uses the same user session as the list query.
- [ ] Confirm the Decision was not deleted or replaced by a test fixture cleanup.
- [ ] Check for a stale client route that uses an old identifier format.

### Expected server behavior

`getOwnedDecision(userId, uuid)` must filter by both UUID and owner:

```ts
where(
  and(
    eq(decisions.uuid, uuid),
    eq(decisions.userId, userId),
  ),
)
```

If the row is missing or belongs to another user, the server throws `DecisionNotFoundError`, which maps to `NOT_FOUND`.

Do not change this behavior to return `FORBIDDEN` for another user's Decision. Returning `NOT_FOUND` prevents cross-user existence disclosure.

### Fixes

- Correct the route parameter or stored UUID.
- Re-authenticate if the user changed accounts in the same browser.
- Fix an incorrect ownership predicate in the server query.
- Add a regression test for an authenticated user requesting another user's UUID.

## 3. Archive or restore appears to succeed but the hub does not change

### Symptoms

- The mutation completes, but the card stays in its old section.
- Archive works in the API but the UI still shows the Decision as active.
- Restore works in the database but the Archived section is stale.

### Checks

- [ ] Confirm the mutation called `decisions.archive` or `decisions.restore`.
- [ ] Inspect the mutation response for the updated status.
- [ ] Confirm the mutation `onSuccess` invalidates `utils.decisions.list`.
- [ ] Confirm the list query is enabled for the same authenticated user.
- [ ] Check whether a second mutation is still pending and blocking the button.
- [ ] Confirm the server updated `updatedAt`.
- [ ] Reload the page and compare the fresh result with the post-mutation result.

### Archive rules

Archive is implemented as a validated transition to `archived`. It is owner-only because the server loads the Decision with `getOwnedDecision` first.

### Restore rules

Only an archived Decision can be restored. The server chooses the destination:

- Stored Brief exists: restore to `brief_ready`.
- No stored Brief exists: restore to `draft`.

A non-archived restore request returns `BAD_REQUEST` with the message `Only archived Decisions can be restored.`

### Fixes

- Invalidate the list query after a successful mutation.
- Ensure the UI groups `archived` separately from Active and Completed.
- Do not hard-code restore to `draft`; use the server response.
- Add tests for restoring archived Decisions with and without a Brief.

## 4. A lifecycle transition returns `BAD_REQUEST`

### Symptoms

- `decisions.transition` fails.
- `beginDeliberation` fails from an unexpected status.
- A user tries to complete a Decision directly from `draft`.

### Checks

- [ ] Read the current status from the server, not from stale client state.
- [ ] Compare the requested transition with the valid transition matrix.
- [ ] Confirm the operation is using the correct named procedure.
- [ ] Check whether another request changed the status first.
- [ ] Confirm the Decision was not archived between page load and mutation.

### Valid transitions

| Current status | Valid next statuses |
|---|---|
| `draft` | `deliberating`, `archived` |
| `deliberating` | `brief_ready`, `draft`, `archived` |
| `brief_ready` | `deliberating`, `decided`, `archived` |
| `decided` | `in_progress`, `review_due`, `archived` |
| `in_progress` | `review_due`, `completed`, `archived` |
| `review_due` | `in_progress`, `completed`, `archived` |
| `completed` | `in_progress`, `archived` |
| `archived` | `draft`, `brief_ready`, `decided`, `in_progress`, `completed` |

### Named procedure rules

- `updateDraft` works only in `draft`.
- `beginDeliberation` moves `draft` to `deliberating`.
- `markDeliberationComplete` requires `deliberating` plus a validated Brief and linked Round Table session.
- `choose` works only in `brief_ready`.
- `addAction` works in `decided` or `in_progress`.
- `recordReview` works in `review_due`, `in_progress`, or `decided`.
- `archive` uses the transition matrix.
- `restore` works only in `archived`.

### Fixes

- Refresh the aggregate before showing a transition control.
- Disable controls while a mutation is pending.
- Use the named procedure that matches the business action.
- Do not bypass the domain state machine with a direct database update.
- Add a test for every newly supported transition.

## 5. Draft editing fails

### Symptoms

- `decisions.updateDraft` returns `BAD_REQUEST`.
- A title or question change is ignored.
- A user can edit a Decision after deliberation has begun.

### Checks

- [ ] Confirm the current status is exactly `draft`.
- [ ] Validate title length from 1 to 180 characters.
- [ ] Validate question length from 10 to 5,000 characters.
- [ ] Validate context length up to 10,000 characters.
- [ ] Validate `decisionType` length up to 48 characters.
- [ ] Confirm optional nullable fields are sent as `null` when clearing them.
- [ ] Confirm the UUID belongs to the authenticated owner.

### Fixes

- Move editing controls out of non-draft states.
- Show a status-aware message instead of silently dropping the change.
- Use server validation as the authority even when client validation exists.
- Add boundary tests for minimum and maximum field lengths.

## 6. `linkRoundTable` returns `NOT_FOUND` or `BAD_REQUEST`

### Symptoms

- A Round Table session cannot be linked.
- The session exists but the Decision flow cannot see it.
- A session is reported as already linked.

### Checks

- [ ] Confirm `sessionId` is a positive integer.
- [ ] Confirm the session belongs to the authenticated user.
- [ ] Confirm the Decision belongs to the same authenticated user.
- [ ] Check whether `roundTableSessions.decisionId` is already set.
- [ ] If already set, confirm it points to this Decision rather than another one.
- [ ] Confirm the link is not being attempted after a fixture or cleanup removed the session.

### Expected rules

- Missing session or wrong user: `NOT_FOUND`.
- Session linked to another Decision: `BAD_REQUEST` with `Round Table session is already linked to another Decision.`
- A session may be linked only within the owner's scope.

### Fixes

- Use the session ID returned by the authenticated Round Table flow.
- Do not accept a session ID from a shared or public URL without re-checking ownership.
- Add a test for cross-user session linking.

## 7. Brief completion or rebuild fails

### Symptoms

- `markDeliberationComplete` rejects the Brief.
- `rebuildBrief` says no completed linked session exists.
- A Brief is generated without a valid recommendation or option mapping.

### Checks

- [ ] Confirm the Decision is `deliberating`.
- [ ] Confirm a non-null Brief was supplied to `markDeliberationComplete`.
- [ ] Confirm a linked Round Table session exists.
- [ ] For `markDeliberationComplete`, confirm the Brief references stored Decision options.
- [ ] Confirm the Brief references Sentinel participants recorded for the linked session.
- [ ] For `rebuildBrief`, confirm at least one linked session has status `completed`.
- [ ] Confirm the stored Round Table result is readable by the same owner.

### Expected distinction

`rebuildBrief` uses stored Round Table output. It does not run Sentinels again and does not reserve a Free Round Table allowance.

### Fixes

- Complete and link the Round Table before building the Brief.
- Pass a validated Brief shape rather than an arbitrary partial object.
- Fix the stored option or Sentinel IDs in test fixtures.
- Keep Brief validation on the server.

## 8. Choosing an option fails

### Symptoms

- `decisions.choose` returns `BAD_REQUEST`.
- Choosing an option from another Decision returns `NOT_FOUND`.
- The Decision does not move to `decided`.

### Checks

- [ ] Confirm the Decision status is `brief_ready`.
- [ ] Confirm `optionId` is a positive integer.
- [ ] Confirm the option belongs to the same Decision ID.
- [ ] Confirm the selected option is present in the validated Brief.
- [ ] Validate optional choice reason and expected outcome lengths.
- [ ] Validate `nextReviewAt` as a date or null.

### Fixes

- Refresh the aggregate before rendering option buttons.
- Use the option ID from the current Decision aggregate.
- Do not accept an option ID from another Decision or another user's response.
- Add a same-Decision child-resource test.

## 9. Adding or completing actions fails

### Symptoms

- An action cannot be added.
- Completing an action returns `NOT_FOUND`.
- Adding an action does not move the Decision into `in_progress`.

### Checks

- [ ] Confirm the Decision is `decided` or `in_progress` before adding an action.
- [ ] Confirm the description is 1 to 500 characters.
- [ ] Confirm `actionId` is a positive integer.
- [ ] Confirm the action belongs to the Decision.
- [ ] Confirm the authenticated user owns the parent Decision.
- [ ] Check whether the action was already completed by another request.

### Expected behavior

Adding the first action to a `decided` Decision moves it to `in_progress`. Completing an action returns the refreshed Decision aggregate.

### Fixes

- Refresh after completing an action.
- Prevent duplicate submissions while the mutation is pending.
- Use the parent Decision UUID with the action ID.
- Add tests for wrong-parent action IDs.

## 10. Reviews fail or do not complete the Decision

### Symptoms

- `decisions.recordReview` returns `BAD_REQUEST`.
- A review is stored but the status does not become `completed`.
- A review form accepts invalid result values.

### Checks

- [ ] Confirm the status is `review_due`, `in_progress`, or `decided`.
- [ ] Confirm `reviewType` is `scheduled`, `manual`, or `action_completed`.
- [ ] Confirm `outcome` is not empty and is no longer than 10,000 characters.
- [ ] Confirm `result` is one of `better`, `as_expected`, `worse`, or `unclear`.
- [ ] Confirm `confidenceAfter` is between 0 and 1 when provided.
- [ ] Confirm the server writes `completedAt` and updates the actual outcome.

### Fixes

- Enforce the same enum values in the client form and server schema.
- Treat `confidenceAfter` as a normalized value between 0 and 1.
- Reload the aggregate after a successful review.
- Add tests for each accepted review state and invalid enum value.

## 11. The client displays raw error text

### Symptoms

- A database message, stack trace, or internal API detail appears in the UI.
- The error card is blank.
- A mutation failure leaves the user unsure whether data changed.

### Checks

- [ ] Inspect the mutation's `onError` handler.
- [ ] Confirm the UI branches on `error.data?.code` rather than rendering the whole error object.
- [ ] Confirm server-only details are not returned as user-facing copy.
- [ ] Confirm the loading state ends after success and failure.
- [ ] Confirm the user can retry without submitting duplicate mutations.

### Recommended client copy

- Load failure: `We could not load your Decisions. Please try again. Your Decisions have not been changed.`
- Missing Decision: `This Decision is no longer available.`
- Invalid transition: `This Decision has changed. Refresh and try again.`
- Internal failure: `Something went wrong. Please try again.`

Do not expose raw SQL, stack traces, database connection details, user IDs, or another user's Decision metadata.

## 12. The route returns HTTP 404 in production

### Symptoms

- `/decisions` works in local client navigation but returns 404 after publishing.
- `/new-decision` works while `/decisions` fails.
- The page exists in `App.tsx` but production SSR marks it as not found.

### Checks

- [ ] Confirm `/decisions` is registered in `client/src/App.tsx`.
- [ ] Confirm `/decisions` is in `client/public/manus-routes.json`.
- [ ] Confirm `/decisions` is in the private route allowlist in `client/src/entry-server.tsx`.
- [ ] Confirm the route-fix commit was included in the published version.
- [ ] Run a cache-busted request against the live domain.
- [ ] Confirm `Cache-Control` remains `no-cache, no-store, must-revalidate` for the private shell.

### Expected behavior

- `/decisions`: HTTP 200 for the private client shell.
- `/new-decision`: HTTP 200.
- Unknown `/decision/:uuid`: HTTP 404.

Do not make the private Decision content SSR-visible just to avoid the route issue. The production shell is client-only, and the authenticated client performs the content query.

## 13. Cross-user authorization regression checklist

Run this test pattern whenever changing a Decision procedure:

- [ ] Create a Decision as User A.
- [ ] Authenticate as User B.
- [ ] Call `decisions.get` with User A's UUID.
- [ ] Confirm the response is `NOT_FOUND`.
- [ ] Call `decisions.updateDraft` with User A's UUID.
- [ ] Confirm the response is `NOT_FOUND`.
- [ ] Call `decisions.archive` with User A's UUID.
- [ ] Confirm the response is `NOT_FOUND`.
- [ ] Call `decisions.restore` with User A's UUID.
- [ ] Confirm the response is `NOT_FOUND`.
- [ ] Try User A's option ID with User B's Decision UUID.
- [ ] Try User A's action ID with User B's Decision UUID.
- [ ] Try User A's Round Table session ID with User B's Decision UUID.
- [ ] Confirm no cross-user row is changed.

The test should assert both the response code and database state.

## 14. Logging and observability checklist

Server logs should identify the operation and safe technical context without logging Decision content.

- [ ] Log procedure name and normalized error class.
- [ ] Log the authenticated internal user ID only where operational access is controlled.
- [ ] Log the Decision UUID only if it is already treated as non-content operational metadata.
- [ ] Do not log the question, context, Brief text, choice reason, outcome, lesson, or email address.
- [ ] Do not log raw authorization headers or session cookies.
- [ ] Record whether the failure occurred during input validation, ownership lookup, child lookup, state validation, or persistence.
- [ ] Keep user-facing error messages neutral.

For analytics metadata, use the allowlisted fields from `toDecisionAnalyticsMetadata`. Decision content and identity fields must be dropped.

## 15. Safe change checklist

Before merging a change to Decisions:

- [ ] Add or update the Zod input schema.
- [ ] Keep the procedure protected.
- [ ] Use `getOwnedDecision` for the parent lookup.
- [ ] Check child rows against the parent Decision ID.
- [ ] Keep lifecycle changes inside `transitionDecisionStatus`.
- [ ] Map domain errors through the router's error mapper.
- [ ] Add a happy-path test.
- [ ] Add an invalid-input test.
- [ ] Add an invalid-transition test where relevant.
- [ ] Add a cross-user authorization test.
- [ ] Add a stale-state or concurrent-mutation test when the UI can submit from an old page state.
- [ ] Invalidate relevant tRPC queries after successful mutations.
- [ ] Confirm no raw error output reaches the UI.
- [ ] Run the full test suite, typecheck, production build, and `git diff --check`.

## Procedure inventory

The protected router currently exposes:

```text
decisions.createDraft
decisions.list
decisions.get
decisions.updateDraft
decisions.beginDeliberation
decisions.linkRoundTable
decisions.markDeliberationComplete
decisions.rebuildBrief
decisions.transition
decisions.choose
decisions.addAction
decisions.completeAction
decisions.recordReview
decisions.archive
decisions.restore
```

Viewer sharing, Editor access, and sharing invitation procedures are not part of the current V1 API. Do not infer authorization behavior for those roles from the owner-only router.
