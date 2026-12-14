import { vi } from "vitest";
import { fakeSupabase, profile, settings } from "./fake-supabase";

/** Thrown by the mocked next/navigation redirect so tests can assert on it. */
export class Redirect extends Error {
  constructor(public url: string) { super(`redirect:${url}`); }
}

export const state: { sb: ReturnType<typeof fakeSupabase>; admin: ReturnType<typeof fakeSupabase>; session: Record<string, unknown> } = {
  sb: fakeSupabase(), admin: fakeSupabase(), session: {},
};

export function session(o: { profile?: Record<string, unknown>; settings?: Record<string, unknown>; plan?: string; sb?: ReturnType<typeof fakeSupabase> } = {}) {
  state.sb = o.sb ?? fakeSupabase();
  state.session = {
    supabase: state.sb, uid: "u1", email: "sam@example.com",
    profile: profile(o.profile), settings: settings(o.settings), plan: o.plan ?? "free",
  };
  return state.sb;
}

vi.mock("@/lib/session", () => ({ getSession: vi.fn(async () => state.session) }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => state.admin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => state.sb }));
vi.mock("@/lib/today", () => ({ todayLocal: async () => ({ ymd: "2026-12-13", date: new Date(2026, 11, 13), tz: "America/New_York" }) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => { throw new Redirect(url); },
  notFound: () => { throw new Redirect("404"); },
}));
