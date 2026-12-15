import { beforeEach, describe, expect, it, vi } from "vitest";
import { customSentinels, roundTableSessions, userNudgeEvents, userNudgeReasons, users } from "../drizzle/schema";

const env = { nudgesDisabled: false };
vi.mock("./_core/env", () => ({ ENV: env }));
vi.mock("./analytics", () => ({ trackServerEvent: vi.fn() }));

const { getDb } = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("./db", () => ({ getDb }));

const baseUser = () => ({
  id: 7,
  createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
  lastNudgeShownAt: null,
  subscriptionTier: "pro",
  subscriptionInterval: "month",
  subscriptionStartedAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000),
});

function makeDb(options: { monthly?: number; reason?: any; user?: any; action?: boolean } = {}) {
  const state = { user: options.user ?? baseUser(), monthly: options.monthly ?? 0, reason: options.reason, action: options.action ?? true };
  const tx: any = {
    select: () => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: async () => {
            if (table === users) return [state.user];
            if (table === userNudgeReasons) return state.reason ? [state.reason] : [];
            if (table === roundTableSessions || table === customSentinels) return state.action ? [{ id: 99 }] : [];
            return [];
          },
        }),
      }),
    }),
    execute: async () => [[{ count: state.monthly }]],
    update: () => ({
      set: () => ({
        where: async () => {
          if (state.user.lastNudgeShownAt && state.user.lastNudgeShownAt > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)) return { affectedRows: 0 };
          state.user.lastNudgeShownAt = new Date();
          return { affectedRows: 1 };
        },
      }),
    }),
    insert: () => ({ values: async (value: any) => {
      if (value?.eventType === "shown") state.monthly += 1;
      if (value?.shownAt) state.reason = { shownAt: value.shownAt, dismissedAt: null };
    }}),
  };
  return { transaction: async (fn: (tx: any) => unknown) => fn(tx) };
}

describe("server nudge enforcement", () => {
  beforeEach(() => {
    env.nudgesDisabled = false;
    vi.clearAllMocks();
  });

  it("returns the exact Round Table copy and blocks an immediate second claim for seven days", async () => {
    getDb.mockResolvedValue(makeDb());
    const { claimNudge } = await import("./nudges");
    const first = await claimNudge(7, "round_table_complete", 99);
    const second = await claimNudge(7, "round_table_complete", 99);
    expect(first).toEqual({ reasonKey: "return_to_round_table", copy: "Your last Round Table was four days ago. Bring a decision back to the council." });
    expect(second).toBeNull();
  });

  it("returns nothing when NUDGES_DISABLED is true", async () => {
    env.nudgesDisabled = true;
    getDb.mockResolvedValue(makeDb());
    const { claimNudge } = await import("./nudges");
    expect(await claimNudge(7, "round_table_complete", 99)).toBeNull();
  });

  it("suppresses a reason for thirty days and permanently after dismissal", async () => {
    getDb.mockResolvedValue(makeDb({ reason: { shownAt: new Date(), dismissedAt: null } }));
    const { claimNudge } = await import("./nudges");
    expect(await claimNudge(7, "round_table_complete", 99)).toBeNull();
    getDb.mockResolvedValue(makeDb({ reason: { shownAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000), dismissedAt: new Date() } }));
    expect(await claimNudge(7, "round_table_complete", 99)).toBeNull();
  });

  it("enforces the three-impressions-per-calendar-month cap", async () => {
    getDb.mockResolvedValue(makeDb({ monthly: 3 }));
    const { claimNudge } = await import("./nudges");
    expect(await claimNudge(7, "round_table_complete", 99)).toBeNull();
  });

  it("rejects users whose last activity is older than thirty days", async () => {
    getDb.mockResolvedValue(makeDb({ user: { ...baseUser(), lastSignedIn: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000) } }));
    const { claimNudge } = await import("./nudges");
    expect(await claimNudge(7, "round_table_complete", 99)).toBeNull();
  });

  it("requires a verified completed action record", async () => {
    getDb.mockResolvedValue(makeDb({ action: false }));
    const { claimNudge } = await import("./nudges");
    expect(await claimNudge(7, "round_table_complete", 99)).toBeNull();
  });

  it("returns the Pro Sentinel-slot copy after a saved custom Sentinel", async () => {
    getDb.mockResolvedValue(makeDb({ user: { ...baseUser(), subscriptionTier: "pro" } }));
    const { claimNudge } = await import("./nudges");
    expect(await claimNudge(7, "sentinel_saved", 99)).toEqual({ reasonKey: "sentinel_slot", copy: "A second custom Sentinel is $5 a month." });
  });

  it("returns the Studio publish copy after a verified publish action", async () => {
    getDb.mockResolvedValue(makeDb({ user: { ...baseUser(), subscriptionTier: "creator" } }));
    const { claimNudge } = await import("./nudges");
    expect(await claimNudge(7, "publish_complete", 99)).toEqual({ reasonKey: "publish", copy: "Give this Sentinel a public page and a share link." });
  });

  it("returns the annual-switch copy only for an older monthly subscriber", async () => {
    getDb.mockResolvedValue(makeDb({ user: { ...baseUser(), subscriptionTier: "pro", subscriptionInterval: "month" } }));
    const { claimNudge } = await import("./nudges");
    expect(await claimNudge(7, "billing_saved")).toEqual({ reasonKey: "annual_switch", copy: "Switch to annual and get two months free." });
  });
});
