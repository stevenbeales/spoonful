import { beforeEach, describe, expect, it } from "vitest";
import { Redirect, session, state } from "../helpers/mocks";
import { fakeSupabase } from "../helpers/fake-supabase";
import { encryptJSON } from "@/lib/crypto";
import { addComment, createPost, sendMessage, startConversation, toggleBlock, toggleFollow, toggleReaction } from "@/app/actions/social";

const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
const posted = { posts: { data: { id: "p1" } } };

describe("createPost", () => {
  beforeEach(() => { state.admin = fakeSupabase(); session({ sb: fakeSupabase(posted) }); });

  it("requires a body and a valid audience", async () => {
    expect(await createPost(null, form({ body: "  ", audience: "everyone" }))).toHaveProperty("error");
    expect(await createPost(null, form({ body: "hi", audience: "world" }))).toHaveProperty("error");
    expect(await createPost(null, form({ body: "x".repeat(5001), audience: "everyone" }))).toHaveProperty("error");
  });

  it("inserts a post with its audience and content note", async () => {
    expect(await createPost(null, form({ body: "Hard day", audience: "followers", content_note: "flare", group_id: "" }))).toEqual({ ok: true });
    expect(state.sb.writes("posts", "insert")).toEqual([{ author_id: "u1", body: "Hard day", group_id: null, audience: "followers", content_note: "flare", card: null }]);
  });

  it("won't share a log summary without consent to share", async () => {
    const r = await createPost(null, form({ body: "my week", audience: "everyone", share_tracker: "checkin", share_key: "2026-12-13" }));
    expect(r?.error).toMatch(/sharing summaries/i);
    expect(state.sb.writes("posts", "insert")).toHaveLength(0);
  });

  it("attaches a card rebuilt from the stored log when sharing is allowed", async () => {
    const enc = encryptJSON({ spoons: 4, pain: 6 }, "u1:checkin:2026-12-13");
    session({ settings: { consent_share_at: "2026-01-01" }, sb: fakeSupabase({ ...posted, tracker_entries: { data: { period_key: "2026-12-13", data_enc: enc } } }) });
    expect(await createPost(null, form({ body: "my day", audience: "everyone", share_tracker: "checkin", share_key: "2026-12-13" }))).toEqual({ ok: true });
    const [p] = state.sb.writes("posts", "insert") as { card: { stats: string[][] } }[];
    expect(p.card.stats).toContainEqual(["Spoons", "4"]);
  });

  it("holds posts that look like selling and files a report", async () => {
    await createPost(null, form({ body: "Miracle cure! Buy now, discount code FIBRO", audience: "everyone" }));
    expect(state.admin.writes("posts", "update")).toEqual([{ hidden: true, flagged: true }]);
    expect(state.admin.writes("reports", "insert")).toEqual([expect.objectContaining({ post_id: "p1", reporter_id: "u1" })]);
  });

  it("doesn't hold ordinary posts", async () => {
    await createPost(null, form({ body: "Resting today", audience: "everyone" }));
    expect(state.admin.queries).toHaveLength(0);
  });

  it("explains a refused group post", async () => {
    session({ sb: fakeSupabase({ posts: { error: { message: "new row violates row-level security policy" } } }) });
    expect(await createPost(null, form({ body: "hi", audience: "everyone", group_id: "8d0f7c5e-2a3b-4c1d-9e8f-0a1b2c3d4e5f" })))
      .toEqual({ error: "Join the group to post there." });
  });
});

describe("toggles", () => {
  it("adds a reaction, and removes it the second time", async () => {
    let sb = session();
    await toggleReaction("p1", "hug");
    expect(sb.writes("reactions", "insert")).toEqual([{ post_id: "p1", user_id: "u1", kind: "hug" }]);
    sb = session({ sb: fakeSupabase({ reactions: (q) => (q.calls.some((c) => c.method === "maybeSingle") ? { data: { kind: "hug" } } : {}) }) });
    await toggleReaction("p1", "hug");
    expect(sb.queries.some((q) => q.calls.some((c) => c.method === "delete"))).toBe(true);
  });

  it("ignores unknown reaction kinds", async () => {
    const sb = session();
    await toggleReaction("p1", "angry" as "hug");
    expect(sb.queries).toHaveLength(0);
  });

  it("follows and unfollows", async () => {
    const sb = session();
    await toggleFollow("u2");
    expect(sb.writes("follows", "insert")).toEqual([{ follower_id: "u1", followee_id: "u2" }]);
  });

  it("blocking also unfollows", async () => {
    const sb = session();
    await toggleBlock("u2");
    expect(sb.writes("blocks", "insert")).toEqual([{ blocker_id: "u1", blocked_id: "u2" }]);
    expect(sb.queries.some((q) => q.table === "follows" && q.calls.some((c) => c.method === "delete"))).toBe(true);
  });

  it("trims comments and skips empty ones", async () => {
    const sb = session();
    await addComment("p1", form({ body: "   " }));
    await addComment("p1", form({ body: "  sending love  " }));
    expect(sb.writes("comments", "insert")).toEqual([{ post_id: "p1", author_id: "u1", body: "sending love" }]);
  });
});

describe("messages", () => {
  it("opens the conversation the database returns", async () => {
    session({ sb: fakeSupabase({}, { start_conversation: { data: "c9" } }) });
    await expect(startConversation("u2")).rejects.toThrow(new Redirect("/messages/c9"));
  });

  it("shows the member's DM policy error", async () => {
    session({ sb: fakeSupabase({}, { start_conversation: { error: { message: "This member only accepts messages from people they follow" } } }) });
    const e = (await startConversation("u2").catch((x) => x)) as Redirect;
    expect(decodeURIComponent(e.url)).toContain("only accepts messages");
  });

  it("sends trimmed messages, returns the saved message and rejects empty ones", async () => {
    const msg = { id: "m1", sender_id: "u1", body: "hi", created_at: "2026-12-13T12:00:00Z" };
    const sb = session({ sb: fakeSupabase({ messages: { data: msg } }) });
    expect(await sendMessage("c1", "   ")).toEqual({ error: "Empty" });
    expect(await sendMessage("c1", " hi ")).toEqual({ ok: true, message: msg });
    expect(sb.writes("messages", "insert")).toEqual([{ conversation_id: "c1", sender_id: "u1", body: "hi" }]);
  });
});
