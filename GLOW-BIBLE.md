# Glow: the product and technical bible

**Project:** Glow / Sovereign AI Assistant  
**Owner:** Sean Carline  
**Repository:** `sovereign_ai_assistant`  
**Document date:** December 14, 2026  
**Status:** Active build document; the application is not being published by this document.

## 1. The product in one sentence

Glow is a private Decision Intelligence Platform that helps a person frame a consequential question, hear several distinct AI perspectives, choose a path, act on it, review what happened, and learn from the result.

Glow is not primarily a chatbot. Chat is one input surface. The product is the Decision and the repeatable loop around it.

## 2. The product belief

People rarely need one more confident answer. They need a better way to see the shape of a choice.

Glow gives a user a private council of Sentinels with different perspectives. The council challenges assumptions, identifies tradeoffs, exposes disagreement, and turns a vague question into a structured Decision Brief. The user remains the decision-maker. Glow does not make an irreversible choice on the user’s behalf.

The long-term product loop is:

```text
Question → Council → Decision Brief → Choice → Action → Review → Learning
```

Every part of the platform should strengthen this loop or make it easier to return to.

## 3. Product principles

### The Decision is the center

A Decision is the durable record of a choice. A Round Table is the deliberation process attached to that record. Chat, Sentinels, memories, agents, actions, and reviews should connect back to the user’s work rather than exist as disconnected features.

### Private by default

Decision records, questions, context, council output, actions, reviews, memories, and conversations are private unless the user explicitly publishes or shares something. Ownership is enforced on the server. Client-provided IDs are never treated as proof of access.

### Distinct perspectives are more useful than synthetic agreement

Sentinels should have visibly different roles, voices, reasoning styles, and areas of attention. The council should preserve disagreement and minority opinions when they matter.

### The model is not the authority

Model output can propose a brief, recommendation, or transition. It cannot authorize access, choose a lifecycle state, bypass a subscription limit, or expose another user’s data. The server validates model-derived structures before persistence.

### Engagement must be user-initiated

Glow does not use email, push, SMS, browser notifications, or a notification bell for re-engagement. Weekly Glow Digest is permanently disabled. In-app cards may appear only inside a screen the user already opened and immediately after a verified completed action.

### Privacy-safe measurement

Analytics may measure product behavior without collecting message contents, question text, answer content, private memories, email addresses, token counts, or model costs. Decision analytics use an opaque Decision identifier and an allowlisted set of aggregate properties.

### Ship in vertical slices

A working path from user intent to stored product value is more important than a large collection of disconnected screens. Each slice needs server authorization, persistence, UI, tests, and a clear acceptance path.

## 4. Who Glow is for

Glow is for people who make choices with real consequences and want a private thinking partner that can challenge them without taking control away.

Primary users include:

- founders and operators deciding what to build or prioritize;
- creative professionals choosing a direction, client, offer, or project;
- people making career, money, relationship, or personal decisions;
- users who want a reusable council rather than a single generic assistant;
- creators who eventually want to publish a carefully designed Sentinel for an audience.

The first product promise should remain understandable to a new visitor:

> Ask a question. Watch several Sentinels reason about it. Leave with a clearer next step.

## 5. The core objects

| Object | Job in the product | Privacy default |
|---|---|---|
| **Decision** | Durable aggregate for a question, brief, choice, action, review, and outcome | Private |
| **Round Table** | Multi-Sentinel deliberation attached to a Decision or run as a legacy standalone session | Private |
| **Sentinel** | A perspective with a name, voice, persona, expertise, and behavioral constraints | Private unless published |
| **Conversation** | Ongoing chat with one or more Sentinels | Private |
| **Memory** | User-controlled context that can improve future conversations | Private |
| **Agent** | Reusable workflow built on the Sentinel system, including approved retrieval where enabled | Private unless shared |
| **Decision Brief** | Structured output of deliberation | Private |
| **Action** | Observable next step after a choice | Private |
| **Review** | Record of what happened and what was learned | Private |
| **Nudge** | Inline, server-authorized re-entry prompt after a completed action | Private and in-app only |

The system should link objects instead of duplicating their content. A Decision links to Round Table sessions. It should not copy the full transcript into every record.

## 6. The Decision lifecycle

The Decision state machine is implemented in `server/decision-domain.ts` and enforced by the persistence service.

```text
draft → deliberating → brief_ready → decided → in_progress → review_due → completed
  │           │              │            │           │            │
  └───────────┴──────────────┴────────────┴───────────┴────────────┴──→ archived
```

| State | Meaning | Primary user action |
|---|---|---|
| `draft` | The question exists but has not been deliberated | Edit the question, context, options, or deadline |
| `deliberating` | A linked Round Table is running | Watch, interrupt, or wait |
| `brief_ready` | Deliberation produced a structured brief | Review the recommendation, tradeoffs, and disagreement |
| `decided` | The user recorded a choice | Confirm the next action and expected outcome |
| `in_progress` | An action is active | Update or complete the action |
| `review_due` | The review date has arrived | Record what happened |
| `completed` | The outcome and learning were recorded | Read the learning or create a follow-up |
| `archived` | The Decision is removed from active views | Restore or retain according to policy |

The server owns transitions. Invalid transitions are rejected. The user’s choice is separate from the council’s recommendation. The product must preserve that distinction.

## 7. The Decision data model

The additive Decision schema is present in `drizzle/schema.ts` and was applied to the managed database through an idempotent direct procedure recorded in `MIGRATIONS.md`.

### `decisions`

The aggregate root stores the user’s title, question, context, type, lifecycle status, deadline, latest brief, recommendation, chosen option, next review, expected outcome, actual outcome, and learning summary. It uses an internal numeric ID for relationships and a UUID for URLs, client references, and analytics identifiers.

### `decision_options`

Options are separate rows. Each option can contain a label, description, pros, cons, risk level, order, and source. The server verifies that recommendation and choice option IDs belong to the same Decision.

### `decision_actions`

Actions turn a choice into observable work. An action has a description, status, due date, completion timestamp, and Decision relationship.

### `decision_reviews`

Reviews preserve the original expectation while recording the actual outcome, result, lesson, and confidence after the event. A completed review updates the Decision outcome and learning fields.

### `round_table_sessions.decisionId`

The nullable link preserves legacy Round Table sessions while allowing new sessions to belong to a Decision. Existing sessions were not backfilled.

## 8. The Decision Brief contract

The first structured brief should be validated before storage. The intended contract contains:

- a decision statement;
- two to six options;
- the strongest case for each option;
- risks and conditions for success;
- key disagreements with Sentinel positions;
- a recommendation with rationale and confidence;
- an optional minority opinion;
- a next action;
- a suggested review date.

Confidence is bounded between zero and one. Sentinel positions must reference Sentinels that participated in the linked Round Table. Unknown or malformed model output is rejected or normalized before persistence. Model output never directly performs an authorization-sensitive action.

## 9. The current Decision vertical slice

The current Phase 1 slice contains:

1. An authenticated `/new-decision` route.
2. A New Decision form with title, question, optional context, decision type, options, and built-in Sentinel selection.
3. Server-side `decisions.createDraft` persistence.
4. Navigation to `/round-table?decision=<uuid>` after creation.
5. Server-side ownership validation before Round Table model calls.
6. Question preloading in Round Table.
7. Initial Sentinel selection without overriding user changes.
8. `decisionUuid` passed to `roundTable.start`.
9. Decision status movement from `draft` to `deliberating`, then `brief_ready` after completion.
10. A private Decision workspace banner in Round Table.
11. Legacy Round Table behavior without a Decision.

The route is lazy-loaded in `client/src/App.tsx`. Direct navigation is covered by the SSR route allowlist in `client/src/entry-server.tsx`.

The next product screen is the Decision Brief view. It should make the council’s work useful without requiring the user to reread a long transcript.

## 10. The user experience we are building

### New user

A visitor can run one anonymous trial Round Table without an account. The trial is rate-limited by a signed HTTP-only browser cookie and a server-side rolling IP-hash counter. When the allowance is used, the client shows a friendly account-creation card rather than raw model or API output.

After sign-up, the user should be guided toward creating a real Decision. The first successful account message is measured once per user account, not once per browser page.

### Decision creator

The user names a Decision, asks a specific question, adds context, chooses at least two perspectives, and optionally lists options. Glow creates a private draft. The user convenes the council and watches the Round Table work.

### Decision owner

When the brief is ready, the user should be able to compare options, inspect disagreement, record a choice, create a next action, set a review date, and later record what happened.

### Sentinel builder

Pro users can create custom Sentinels within their allowance. Studio users receive the larger allowance and can publish Sentinels to the Store. The internal plan key remains `creator` for compatibility, but the user-facing label is Studio.

### Returning user

Returning engagement appears only after a completed action. The server enforces one card per rolling seven days, one reason suppression window, a three-card calendar-month cap, recent activity, and permanent dismissal. The card is inline, one sentence, and non-blocking.

## 11. Chat, Sentinels, agents, and voice

Chat remains a useful entry point for exploration and ongoing work. It supports conversation history, model selection, streaming, message editing and regeneration, templates, memories, folders, tags, export, and relationship-aware Sentinel context.

The Sentinel system provides multiple built-in perspectives and custom Sentinel creation. The product should keep the voices meaningfully different rather than turning every Sentinel into the same general assistant.

Glow Agents build reusable workflows on top of the Sentinel system. Approved web-search retrieval with citations is available as a controlled capability. Retrieval failures should degrade gracefully without exposing raw provider errors.

Voice input and voice output are tier-gated features. Client copy uses Pro and Studio. Server checks remain authoritative.

The anonymous Chat page and the Chat shell must remain readable on phones and iPads. The responsive sidebar breakpoint was moved to the large breakpoint so tablet-width screens do not compress the main experience into a narrow strip.

## 12. Monetization and entitlements

The plans are presented as follows:

| Plan | Positioning | Current display |
|---|---|---|
| **Free** | Try the full council with no card | Two authenticated Round Tables per calendar month; message allowance remains listed beneath |
| **Pro** | For decisions made every week | Unlimited Round Tables, all six built-in Sentinels, voice, one custom Sentinel |
| **Studio** | For people whose thinking is worth sharing | Pro capabilities, ten custom Sentinels, publishing and sharing capabilities |

Studio is displayed as `$49/month` or `$490/year`. The internal subscription key remains `creator` so existing data and server logic do not require a breaking rename.

Existing $29 Creator subscribers are grandfathered through `grandfatheredPriceCents`. They keep the actual price they are on while they remain on that plan and do not cancel. Account and billing surfaces must show the true interval and amount paid.

A repeatable custom Sentinel slot add-on is available to Pro and Studio at `$5/month`. The subscription stores its quantity and Stripe item ID. Removal must be explicit and must not silently delete a user’s existing Sentinel.

Annual and monthly checkout prices remain distinct. Webhooks record the true amount paid in cents. Annual payments are not represented as a monthly figure.

Chosen billing edge cases:

- Monthly to annual switching should use a deliberate Stripe subscription update or customer-portal path and show the resulting interval clearly.
- Pro annual to Studio annual should preserve the true Stripe proration and effective date rather than silently rewriting history.
- Annual cancellation should end renewal while access continues through the paid period, subject to the final billing implementation and Stripe event state.

## 13. Privacy, security, and trust boundaries

Every protected Decision procedure loads the record server-side and checks `decision.userId === ctx.user.id`. Child records are authorized against both the parent Decision and the requesting user. This prevents cross-user access through guessed UUIDs or child IDs.

Analytics allowlists intentionally drop question, context, recommendation, outcome, email, memory, answer, token, and cost fields. Decision analytics may include an opaque Decision ID, status, Decision type, Sentinel count, duration bucket, and transition metadata.

Anonymous trial abuse controls store a salted IP hash, never the raw IP. Rejections are logged with the hash and no question text.

Private content must not be used as an analytics payload. Public sharing must be an explicit user action with a separate authorization path.

Weekly Glow Digest is disabled permanently. No code path should restore weekly email, push, SMS, browser, or notification-bell delivery without a new explicit product decision.

## 14. Analytics and operational measurement

The product tracks behavior, not private content. The approved event vocabulary includes:

- `landing_viewed` with referrer and UTM fields;
- `cta_clicked` with placement;
- `signup_started` and `signup_completed`;
- `first_message_sent` once per account;
- `trial_round_table_started`, `trial_round_table_completed`, and `trial_limit_hit`;
- `upgrade_clicked` with the internal plan value and placement;
- `checkout_completed` server-side with plan and true amount;
- `session_started` for returning users;
- `nudge_shown` and `nudge_clicked` with reason key only.

PostHog is intended for product behavior. Sentry is intended for frontend and trial-endpoint failures. Server-side money and trial events exist so ad blockers cannot hide the most important operational signals.

Token accounting exists for messages and Round Tables. Stored usage includes input, output, total tokens, call count, token source, model, latency, and per-call detail where available. Provider-reported usage is preferred. Local estimates are labeled as estimated when provider usage is absent. Token counts and costs never go to PostHog and never appear to normal users.

## 15. Technical architecture

The application is a React and Vite client with TypeScript, Tailwind-style UI components, Wouter routing, and tRPC React hooks. The server uses Express, tRPC, Drizzle ORM, and MySQL.

Important boundaries:

- `client/src/pages/` contains route-level product experiences.
- `client/src/components/` contains reusable UI surfaces.
- `client/src/App.tsx` owns lazy route registration.
- `server/routers.ts` owns broad application procedures.
- `server/routers/decisions.ts` owns the protected Decision API.
- `server/decisions.ts` owns Decision persistence and authorization-aware service methods.
- `server/decision-domain.ts` owns pure lifecycle and privacy policy.
- `server/roundtable.ts` owns deliberation execution and session persistence.
- `drizzle/schema.ts` is the schema source.
- `MIGRATIONS.md` records managed-database application decisions.

The server is the source of truth for authorization, limits, lifecycle, billing state, nudge eligibility, and persistence. The client is responsible for presenting state and collecting intent.

## 16. Database migration rule

The shared Drizzle migration ledger is stale relative to the live managed MySQL schema. The project must not blindly replay the historical chain.

For the next schema change:

1. Update `drizzle/schema.ts`.
2. Generate the migration with `pnpm drizzle-kit generate`.
3. Review every statement against the live schema.
4. Apply equivalent idempotent SQL directly when the ledger cannot safely replay history.
5. Verify the live result through `information_schema`.
6. Run the affected tests, typecheck, and production build.
7. Record the decision in `MIGRATIONS.md`.
8. Reconcile the ledger only after comparing the full live schema with the accepted baseline.

No historical backfill should be added unless the product explicitly requires it and privacy and cost implications are reviewed.

## 17. Current implementation status

Completed and validated:

- existing Chat, Sentinel, memory, agent, voice, billing, analytics, and trial foundations;
- Creator-to-Studio display rename with internal compatibility key;
- annual billing support and actual-price display work;
- grandfathered pricing fields and custom Sentinel add-on fields;
- Weekly Glow Digest shutdown;
- server-enforced in-app nudges;
- Decision schema, policy, persistence service, protected router, and tests;
- New Decision screen and Round Table handoff;
- SSR registration for `/new-decision`;
- tablet-responsive Chat shell adjustment.

Latest project validation before this document:

- TypeScript check passed.
- Full project suite passed with 43 test files, 476 tests passed, and 1 skipped.
- Production build passed.
- Git whitespace check passed.
- No publishing or deployment was performed for the current Decision work.

The remaining manual gap is an authenticated browser test of creating a Decision on a signed-in account. The available sandbox browser had no authenticated Glow session. That test should be completed from a computer with an active login.

## 18. The build order from here

### Next: finish the Decision Brief vertical slice

Build the authenticated Decision detail and Brief view. It should show the question, context, options, council conclusion, recommendation, confidence, disagreement, risks, next action, and session link. It should keep the transcript available without making the transcript the main product surface.

The first acceptance test is:

```text
Create private Decision → convene council → save linked session → produce Brief → display Brief
```

### Then: choice and action

Allow the user to choose an option, record why, set an expected outcome and review date, and create an action. Move the Decision through `decided` and `in_progress` using server transitions.

### Then: review and learning

Add the review surface. Show the original expectation beside the actual outcome. Save the lesson and confidence after the event. Make the learning reusable without exposing it to analytics.

### Then: Decision index and retrieval

Create a private Decision home with filters for active, review due, completed, and archived Decisions. Provide search over the user’s own records. Never broaden access through search.

### Then: product polish

Improve onboarding around the Decision concept, add clear entry points from Chat and Round Table, make upgrade surfaces appear at useful moments, and test mobile layouts at phone and iPad widths.

### Longer-term platform direction

Glow can become a personal decision memory and operating system. It can connect repeated decisions, surface patterns in outcomes, let users refine their councils, and offer publishable Sentinels without exposing the user’s private Decision history.

## 19. What Glow must not become

Glow must not become:

- a generic chat wrapper with no durable user value;
- a hidden automated decision-maker;
- a public social feed of private deliberation by default;
- an analytics system that monetizes private questions and memories;
- an always-on notification engine;
- a billing system that hides the actual amount or interval paid;
- a collection of features that do not connect back to a decision, action, or learning loop.

## 20. Working glossary

**Decision:** The durable object representing a question, choice, action, review, and outcome.

**Round Table:** A multi-Sentinel deliberation attached to a Decision or run independently for legacy compatibility.

**Sentinel:** A perspective with a defined persona, expertise, and voice.

**Decision Brief:** A validated structured summary of options, disagreements, recommendation, confidence, and next step.

**Council:** The selected group of Sentinels deliberating on one question.

**Studio:** The user-facing name for the internal `creator` tier.

**Nudge:** A server-authorized inline re-engagement card shown after a completed user action.

**Private by default:** The server assumes user ownership and denies access unless an explicit authorized sharing path exists.

## 21. The north-star acceptance test

Glow is moving in the right direction when a new user can ask a meaningful question, see several distinct perspectives, understand why the council disagrees, make a choice, take a concrete action, return later, and record what happened without losing privacy or control.

That is the product. Every new feature should make that sequence clearer, safer, or more useful.
