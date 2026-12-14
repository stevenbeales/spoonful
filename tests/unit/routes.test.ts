import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { session, state } from "../helpers/mocks";
import { fakeSupabase } from "../helpers/fake-supabase";
import { encryptJSON } from "@/lib/crypto";

const constructEvent = vi.fn();
vi.mock("@/lib/stripe", async (orig) => ({ ...(await orig<typeof import("@/lib/stripe")>()), stripe: () => ({ webhooks: { constructEvent } }) }));

describe("data export", () => {
  it("includes decrypted health logs and the member's own social data", async () => {
    session({
      sb: fakeSupabase({
        posts: { data: [{ id: "p1", body: "hi" }] },
        tracker_entries: { data: [
          { tracker: "checkin", period_key: "2026-12-13", data_enc: encryptJSON({ spoons: 5 }, "u1:checkin:2026-12-13") },
          { tracker: "checkin", period_key: "2026-12-12", data_enc: "v1.x.y.z" },
        ] },
      }),
    });
    const { GET } = await import("@/app/api/export/route");
    const res = await GET();
    expect(res.headers.get("content-disposition")).toMatch(/attachment; filename="spoonful-export-/);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const body = await res.json();
    expect(body.email).toBe("sam@example.com");
    expect(body.posts).toEqual([{ id: "p1", body: "hi" }]);
    expect(body.health_logs[0]).toMatchObject({ tracker: "checkin", period: "2026-12-13", data: { spoons: 5 } });
    expect(body.health_logs[1].data).toBe("unreadable");
    const postsQuery = state.sb.queries.find((q) => q.table === "posts")!;
    expect(postsQuery.calls).toContainEqual({ method: "eq", args: ["author_id", "u1"] });
  });
});

describe("Stripe webhook", () => {
  beforeEach(() => {
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
    vi.stubEnv("STRIPE_PRICE_PLUS", "price_plus");
    state.admin = fakeSupabase();
  });
  afterEach(() => vi.unstubAllEnvs());
  const req = (sig?: string) => new Request("http://x/api/stripe/webhook", { method: "POST", body: "{}", headers: sig ? { "stripe-signature": sig } : {} });

  it("rejects requests without a valid signature", async () => {
    const { POST } = await import("@/app/api/stripe/webhook/route");
    expect((await POST(req() as never)).status).toBe(400);
    constructEvent.mockImplementationOnce(() => { throw new Error("bad sig"); });
    expect((await POST(req("t=1,v1=bad") as never)).status).toBe(400);
    expect(state.admin.queries).toHaveLength(0);
  });

  it("records the plan from a subscription update", async () => {
    constructEvent.mockReturnValueOnce({
      type: "customer.subscription.updated",
      data: { object: { id: "sub_1", status: "active", customer: "cus_1", metadata: { user_id: "u1" }, items: { data: [{ price: { id: "price_plus" }, current_period_end: 1800000000 }] } } },
    });
    const { POST } = await import("@/app/api/stripe/webhook/route");
    expect((await POST(req("sig") as never)).status).toBe(200);
    expect(state.admin.writes("subscriptions", "upsert")).toEqual([expect.objectContaining({ user_id: "u1", plan: "plus", status: "active", current_period_end: "2027-01-15T08:00:00.000Z" })]);
  });

  it("finds the member by Stripe customer and marks cancellations", async () => {
    state.admin = fakeSupabase({ billing_customers: { data: { user_id: "u7" } } });
    constructEvent.mockReturnValueOnce({
      type: "customer.subscription.deleted",
      data: { object: { id: "sub_2", status: "active", customer: "cus_7", metadata: {}, items: { data: [{ price: { id: "price_plus" } }] } } },
    });
    const { POST } = await import("@/app/api/stripe/webhook/route");
    await POST(req("sig") as never);
    expect(state.admin.writes("subscriptions", "upsert")).toEqual([expect.objectContaining({ user_id: "u7", status: "canceled" })]);
  });
});

describe("scheduled jobs", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("refuse to run without the cron secret", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    for (const path of ["@/app/api/cron/reminders/route", "@/app/api/cron/digest/route"] as const) {
      const { GET } = await import(/* @vite-ignore */ path);
      expect((await GET(new Request("http://x"))).status).toBe(401);
      expect((await GET(new Request("http://x", { headers: { authorization: "Bearer wrong" } }))).status).toBe(401);
    }
  });

  it("refuse to run when no secret is configured at all", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const { GET } = await import("@/app/api/cron/reminders/route");
    expect((await GET(new Request("http://x", { headers: { authorization: "Bearer " } }))).status).toBe(401);
  });

  it("send reminders without health details", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    vi.stubEnv("RESEND_API_KEY", "re_test");
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));
    state.admin = Object.assign(fakeSupabase({ user_settings: { data: [{ user_id: "u1" }] } }), {
      auth: { admin: { getUserById: async () => ({ data: { user: { email: "sam@example.com" } } }) } },
    }) as never;
    const { GET } = await import("@/app/api/cron/reminders/route");
    const res = await GET(new Request("http://x", { headers: { authorization: "Bearer s3cret" } }));
    expect(await res.json()).toEqual({ sent: 1 });
    const body = JSON.parse(String(fetchMock.mock.calls[0][1]!.body));
    expect(body.to).toBe("sam@example.com");
    expect(body.text).not.toMatch(/pain|spoons: \d|fatigue/i);
  });
});
