import { beforeEach, describe, expect, it, vi } from "vitest";
import { Redirect, session, state } from "../helpers/mocks";
import { fakeSupabase } from "../helpers/fake-supabase";
import { encryptJSON, decryptJSON } from "@/lib/crypto";
import { deleteEntry, newMultiEntry, quickSpoons, saveEntry, summaryCard } from "@/app/actions/trackers";

const row = (key: string, data: object) => ({ period_key: key, data_enc: encryptJSON(data, `u1:checkin:${key}`), updated_at: "2026-12-13T00:00:00Z" });

describe("saveEntry", () => {
  beforeEach(() => { vi.unstubAllEnvs(); session(); });

  it("rejects unknown trackers and malformed periods", async () => {
    expect(await saveEntry("nope", "2026-12-13", {})).toEqual({ ok: false, error: "Unknown tracker" });
    expect(await saveEntry("activity", "2026-12-09", {})).toEqual({ ok: false, error: "Bad period" });
    expect(await saveEntry("rating", "x", {})).toEqual({ ok: false, error: "Bad period" });
  });

  it("refuses to store anything without consent to collect", async () => {
    session({ settings: { consent_collect_at: null } });
    const r = await saveEntry("checkin", "2026-12-13", { spoons: 4 });
    expect(r.ok).toBe(false);
    expect(state.sb.writes("tracker_entries", "upsert")).toHaveLength(0);
  });

  it("enforces the paywall only when billing is enforced", async () => {
    vi.stubEnv("BILLING_ENFORCED", "true");
    vi.resetModules();
    const fresh = await import("@/app/actions/trackers");
    session({ plan: "free" });
    expect((await fresh.saveEntry("envelope", "2026-12-07", {})).ok).toBe(false);
    expect((await fresh.saveEntry("checkin", "2026-12-13", { spoons: 1 })).ok).toBe(true);
    session({ plan: "plus" });
    expect((await fresh.saveEntry("envelope", "2026-12-07", {})).ok).toBe(true);
  });

  it("validates check-in ranges", async () => {
    for (const bad of [{ spoons: 13 }, { pain: 11 }, { pain: -1 }, { sleep: 25 }, { spoons: 2.5 }, { note: "x".repeat(4001) }]) {
      expect((await saveEntry("checkin", "2026-12-13", bad)).ok).toBe(false);
    }
    expect((await saveEntry("checkin", "2026-12-13", { spoons: 0, pain: "", sleep: 7.5, note: "ok" })).ok).toBe(true);
  });

  it("rejects oversized and non-object entries", async () => {
    expect((await saveEntry("weekly", "2026-12-07", { s: { x: "y".repeat(210_000) } })).ok).toBe(false);
    expect((await saveEntry("weekly", "2026-12-07", ["array"])).ok).toBe(false);
  });

  it("stores only ciphertext, bound to the member, tracker and period", async () => {
    const sb = session();
    await saveEntry("flare", "2026-12-13", { notes: "storm came through" });
    const [w] = sb.writes("tracker_entries", "upsert") as { user_id: string; tracker: string; period_key: string; data_enc: string }[];
    expect(w).toMatchObject({ user_id: "u1", tracker: "flare", period_key: "2026-12-13" });
    expect(w.data_enc).not.toContain("storm");
    expect(decryptJSON(w.data_enc, "u1:flare:2026-12-13")).toEqual({ notes: "storm came through" });
  });

  it("reports database failures without throwing", async () => {
    session({ sb: fakeSupabase({ tracker_entries: { error: { message: "down" } } }) });
    expect(await saveEntry("checkin", "2026-12-13", {})).toEqual({ ok: false, error: expect.stringMatching(/Couldn't save/) });
  });

  it("updates the logging streak after a check-in", async () => {
    const sb = fakeSupabase({
      tracker_entries: (q) => q.calls.some((c) => c.method === "select")
        ? { data: [row("2026-12-10", {}), row("2026-12-11", {}), row("2026-12-12", {}), row("2026-12-13", {})] }
        : {},
    });
    session({ sb });
    await saveEntry("checkin", "2026-12-13", { spoons: 5 });
    expect(sb.writes("profiles", "update")).toEqual([{ streak: 4 }]);
  });

  it("skips the streak when the member hides it", async () => {
    const sb = session({ profile: { show_streak: false } });
    await saveEntry("checkin", "2026-12-13", { spoons: 5 });
    expect(sb.writes("profiles", "update")).toHaveLength(0);
  });
});

describe("other tracker actions", () => {
  beforeEach(() => session());

  it("quick spoons merges into today's check-in and clamps the value", async () => {
    const sb = fakeSupabase({ tracker_entries: (q) => q.calls.some((c) => c.method === "maybeSingle") ? { data: row("2026-12-13", { pain: 6 }) } : { data: [] } });
    session({ sb });
    await quickSpoons(99);
    const [w] = sb.writes("tracker_entries", "upsert") as { data_enc: string }[];
    expect(decryptJSON(w.data_enc, "u1:checkin:2026-12-13")).toEqual({ pain: 6, spoons: 12 });
  });

  it("quick spoons sends members without consent to privacy settings", async () => {
    session({ settings: { consent_collect_at: null } });
    await expect(quickSpoons(4)).rejects.toThrow(new Redirect("/account#privacy"));
  });

  it("creates a multi-entry record and opens it", async () => {
    const sb = session();
    const err = await newMultiEntry("special", { event: "Dinner" }).catch((e) => e);
    expect(err).toBeInstanceOf(Redirect);
    expect((err as Redirect).url).toMatch(/^\/track\/special\?id=[a-z0-9]{8,}$/);
    const [w] = sb.writes("tracker_entries", "upsert") as { period_key: string; data_enc: string }[];
    expect(decryptJSON(w.data_enc, `u1:special:${w.period_key}`)).toMatchObject({ event: "Dinner", before: ["", ""] });
  });

  it("ignores multi-entry creation for dated trackers", async () => {
    expect(await newMultiEntry("checkin")).toBeUndefined();
  });

  it("deletes only the member's own entry", async () => {
    const sb = session();
    await expect(deleteEntry("targets", "abc12345")).rejects.toThrow(Redirect);
    const del = sb.queries.find((q) => q.table === "tracker_entries")!;
    expect(del.calls.map((c) => [c.method, ...c.args])).toEqual([["delete"], ["eq", "user_id", "u1"], ["eq", "tracker", "targets"], ["eq", "period_key", "abc12345"]]);
  });

  it("builds summary cards from the stored entry, not from the browser", async () => {
    session({ sb: fakeSupabase({ tracker_entries: { data: row("2026-12-13", { spoons: 3, pain: 7 }) } }) });
    expect(await summaryCard("checkin", "2026-12-13")).toMatchObject({ stats: expect.arrayContaining([["Spoons", "3"], ["Pain", "7"]]) });
    expect(await summaryCard("weekly", "2026-12-07")).toBeNull(); // no card for schedules
    expect(await summaryCard("checkin", "bad")).toBeNull();
  });
});
