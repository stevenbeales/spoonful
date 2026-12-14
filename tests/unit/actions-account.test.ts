import { beforeEach, describe, expect, it, vi } from "vitest";
import { Redirect, session, state } from "../helpers/mocks";
import { fakeSupabase } from "../helpers/fake-supabase";
import { completeOnboarding, deleteAccount, deleteHealthData, saveProfile, saveSettings } from "@/app/actions/account";

const form = (o: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) f.append(k, x);
  return f;
};

describe("profile", () => {
  beforeEach(() => session());
  it("validates handles", async () => {
    expect(await saveProfile(null, form({ name: "Sam", handle: "Sa", bio: "", since: "", tags: "" }))).toHaveProperty("error");
    expect(await saveProfile(null, form({ name: "Sam", handle: "sam!", bio: "", since: "", tags: "" }))).toHaveProperty("error");
  });
  it("lower-cases the handle and splits tags", async () => {
    expect(await saveProfile(null, form({ name: "Sam", handle: "SamT", bio: "hi", since: "2020", tags: "Pacing, Sleep,, " }))).toEqual({ ok: true });
    expect(state.sb.writes("profiles", "update")).toEqual([{ name: "Sam", handle: "samt", bio: "hi", since: "2020", tags: ["Pacing", "Sleep"] }]);
  });
  it("reports a taken handle", async () => {
    session({ sb: fakeSupabase({ profiles: { error: { code: "23505" } } }) });
    expect(await saveProfile(null, form({ name: "Sam", handle: "taken", bio: "", since: "", tags: "" }))).toEqual({ error: "That handle is taken." });
  });
});

describe("settings and consent", () => {
  it("keeps the original consent time when consent stays on", async () => {
    session({ settings: { consent_collect_at: "2026-01-01T00:00:00Z", consent_share_at: null } });
    await saveSettings(null, form({ consent_collect: "on", consent_share: "on", default_audience: "followers", dm_policy: "nobody" }));
    const [s] = state.sb.writes("user_settings", "update") as Record<string, unknown>[];
    expect(s.consent_collect_at).toBe("2026-01-01T00:00:00Z");
    expect(typeof s.consent_share_at).toBe("string");
    expect(s.default_audience).toBe("followers");
    expect(state.sb.writes("profiles", "update")).toEqual([{ dm_policy: "nobody", show_streak: false }]);
  });

  it("withdraws consent when unticked and sanitises choices", async () => {
    session();
    await saveSettings(null, form({ default_audience: "world", dm_policy: "anyone" }));
    const [s] = state.sb.writes("user_settings", "update") as Record<string, unknown>[];
    expect(s).toMatchObject({ consent_collect_at: null, consent_share_at: null, default_audience: "everyone" });
    expect(state.sb.writes("profiles", "update")).toEqual([{ dm_policy: "followers", show_streak: false }]);
  });

  it("onboarding needs the terms, then records consents and joins groups", async () => {
    session({ settings: { onboarded_at: null } });
    await expect(completeOnboarding(form({}))).rejects.toThrow(new Redirect("/welcome?error=terms"));
    await expect(completeOnboarding(form({ terms: "on", name: "Sam", consent_collect: "on", groups: ["g1", "g2"] }))).rejects.toThrow(new Redirect("/home"));
    expect(state.sb.writes("group_members", "insert")).toEqual([[{ group_id: "g1", user_id: "u1" }, { group_id: "g2", user_id: "u1" }]]);
    const [s] = state.sb.writes("user_settings", "update") as Record<string, unknown>[];
    expect(s.consent_share_at).toBeNull();
    expect(typeof s.consent_collect_at).toBe("string");
  });
});

describe("deletion", () => {
  it("won't delete the account unless the email matches", async () => {
    session();
    const del = vi.fn(async () => ({}));
    state.admin = Object.assign(fakeSupabase(), { auth: { admin: { deleteUser: del } } }) as never;
    await expect(deleteAccount(form({ confirm: "someone@else.com" }))).rejects.toThrow(/error=confirm/);
    expect(del).not.toHaveBeenCalled();
    await expect(deleteAccount(form({ confirm: "SAM@example.com" }))).rejects.toThrow(new Redirect("/?deleted=1"));
    expect(del).toHaveBeenCalledWith("u1");
  });

  it("deleting health logs also withdraws consent and resets the streak", async () => {
    const sb = session();
    await expect(deleteHealthData()).rejects.toThrow(Redirect);
    expect(sb.queries.some((q) => q.table === "tracker_entries" && q.calls[0].method === "delete")).toBe(true);
    expect(sb.writes("user_settings", "update")).toEqual([{ consent_collect_at: null, consent_share_at: null }]);
    expect(sb.writes("profiles", "update")).toEqual([{ streak: 0 }]);
  });
});
