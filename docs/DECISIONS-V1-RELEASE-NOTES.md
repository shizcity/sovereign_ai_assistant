# Decisions V1 release notes

**Release:** Decisions hub V1  
**Production version:** `73f92f59e9a5bc201b1e71805ec67d198229e85c`  
**Released:** December 15, 2026  
**Production domain:** https://glowlabsplus.com

## What shipped

Glow now has a dedicated Decisions hub at `/decisions`. Decisions are presented as a first-class product area rather than only as an entry point from the New Decision flow or as a destination after a Round Table.

The hub provides lifecycle-based organization, privacy messaging, empty states, loading and error states, and owner-only lifecycle controls. It is available from authenticated navigation and connects the existing New Decision and Decision Brief flows back to the hub.

## User-facing behavior

The hub is organized into three sections:

- **Active:** Draft, Deliberating, Brief ready, In progress, and Review due.
- **Completed:** Completed Decisions.
- **Archived:** Archived Decisions.

Supported lifecycle badges are:

| Internal status | Display badge |
|---|---|
| `draft` | Draft |
| `deliberating` | Deliberating |
| `brief_ready` | Brief ready |
| `in_progress` | In progress |
| `review_due` | Review due |
| `completed` | Completed |
| `archived` | Archived |

The first-time state uses the approved copy:

> Your next decision starts here.

The hub provides both **Create your first Decision** and **New Decision** calls to action. An archived empty state uses **No archived Decisions**.

The privacy banner states:

> Private by default. Only you can view a Decision unless you choose to share it.

The current release does not display unsupported sharing controls. Explicit Viewer invitations and read-only sharing require backend sharing endpoints and are planned as a follow-up.

## Permission model

Decisions are private by default.

| Role | V1 access |
|---|---|
| Owner | Full access to the Decisions they own, including viewing, editing, Round Table actions, retry behavior, archive, and restore controls where supported by the flow. |
| Viewer | Not yet available in this release. The planned Viewer role will be read-only and owner-controlled. |
| Editor | Not available in V1. |
| Workspace or platform administrator | No automatic access to Decision content. |

Server-side ownership validation remains mandatory. Decision reads and mutations resolve the Decision through the authenticated user ID and Decision UUID. Client-side route access does not grant content access.

## Archive and restore behavior

Archive is an owner-only action exposed from the Decisions hub.

Restore is also owner-only. The restored status is selected from the Decision's stored content:

- An archived Decision with a Decision Brief returns to `brief_ready`.
- An archived Decision without a Decision Brief returns to `draft`.

This preserves the user's progress without treating every archived Decision as a new draft.

## Application routes

| Route | Purpose | Production behavior |
|---|---|---|
| `/decisions` | Decisions hub | HTTP 200; authenticated client loads private content. |
| `/new-decision` | New Decision flow | HTTP 200; returns to `/decisions` after the flow. |
| `/decision/:uuid` | Decision detail or Brief flow | Unknown private Decision UUID returns HTTP 404. |

The `/decisions` route is registered in:

- `client/src/App.tsx`
- `client/public/manus-routes.json`
- `client/src/entry-server.tsx`
- `client/src/components/DashboardLayout.tsx`

The SSR allowlist entry is required because private Decision pages use a client-only authenticated shell. Without it, production SSR incorrectly marked `/decisions` as not found even though the client route existed.

## Implementation details

### Client

The primary hub implementation is in:

`client/src/pages/Decisions.tsx`

The page contains:

- Lifecycle section grouping.
- Status badges.
- Privacy-by-default messaging.
- First-time and archived empty states.
- Loading and error states.
- Owner-only archive and restore actions.
- Navigation to create and open Decisions.

Navigation integration is in:

`client/src/components/DashboardLayout.tsx`

The Decisions navigation item remains active on:

- `/decisions`
- `/new-decision`
- `/decision/:uuid`

The New Decision and Decision Brief back links now return to `/decisions`.

### Server

Decision persistence and lifecycle behavior are implemented in:

- `server/decisions.ts`
- `server/routers/decisions.ts`

The server uses the existing owner lookup path, `getOwnedDecision(userId, uuid)`, to enforce ownership before Decision operations. The protected tRPC router exposes the restore procedure in addition to the existing Decision operations.

### Route registration and SSR

The production SSR route allowlist is maintained in:

`client/src/entry-server.tsx`

The final route correction added `/decisions` to that allowlist and added a regression test in:

`server/public-entrypoints.test.ts`

## Validation completed

The final validation completed before publication:

- Full test suite: **45 files passed**.
- Tests: **490 passed, 1 skipped**.
- TypeScript check: passed.
- Production build: passed.
- `git diff --check`: passed.
- Mobile visual check: passed at 390px wide.

Live production checks after publication:

- `/decisions`: HTTP 200.
- `/new-decision`: HTTP 200.
- Unknown private Decision URL: HTTP 404.
- `/decisions`: `Cache-Control: no-cache, no-store, must-revalidate`.
- Decisions lazy bundle: `/assets/Decisions-C0Qr9_-p.js`.
- Deployed Decisions chunk: HTTP 200, 12,785 bytes.

The deployed Decisions chunk contains the approved strings:

- `Your Decisions`
- `Private by default`
- `Your next decision starts here.`
- `Create your first Decision`
- `New Decision`
- `No archived Decisions`

## Deployment and source control

The release was published through WebDev using version:

`73f92f59e9a5bc201b1e71805ec67d198229e85c`

The same commit is present on both:

- WebDev `origin/main`
- GitHub `main` at `github.com/shizcity/sovereign_ai_assistant`

## Follow-up work

The next Decisions permissions increment should add explicit owner-controlled Viewer sharing. That work needs server-side sharing records, invitation or access-grant procedures, read-only authorization checks, and tests proving that Viewers cannot edit, archive, restore, retry, trigger Round Tables, or consume the owner's credits.

The V1 hub intentionally does not expose sharing controls until those server endpoints exist.
