import { createCipheriv, randomBytes } from "node:crypto";
import { expect, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { E2E_HEALTH_KEY, E2E_TZ } from "../env";

export const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export type User = { id: string; email: string; name: string; handle: string };

const tag = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Creates a confirmed member. `onboarded` skips the welcome screen; consents are on by default. */
export async function newUser(name: string, o: { onboarded?: boolean; collect?: boolean; share?: boolean; role?: string } = {}): Promise<User> {
  const email = `${name.toLowerCase()}${tag()}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { name } });
  if (error) throw error;
  const id = data.user.id;
  if (o.onboarded !== false) {
    const now = new Date().toISOString();
    await admin.from("user_settings").update({
      onboarded_at: now,
      consent_collect_at: o.collect === false ? null : now,
      consent_share_at: o.share ? now : null,
    }).eq("user_id", id);
  }
  if (o.role) await admin.from("profiles").update({ role: o.role }).eq("id", id);
  const { data: p } = await admin.from("profiles").select("handle").eq("id", id).single();
  return { id, email, name, handle: p!.handle };
}

/** Signs in through the real email-link route, using a link generated with the admin API. */
export async function signIn(page: Page, u: User, next = "/home") {
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: u.email });
  if (error) throw error;
  await page.goto(`/auth/callback?token_hash=${data.properties.hashed_token}&type=email&next=${encodeURIComponent(next)}`);
}

/** A second signed-in browser for multi-user tests. */
export async function asUser(browser: Browser, u: User, next = "/home") {
  const ctx = await browser.newContext({ timezoneId: E2E_TZ });
  const page = await ctx.newPage();
  await signIn(page, u, next);
  return page;
}

export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: E2E_TZ }).format(new Date());
export const daysAgo = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: E2E_TZ }).format(new Date(Date.now() - n * 864e5));

/** Same format as src/lib/crypto.ts, so tests can seed history directly. */
function encrypt(value: unknown, aad: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", Buffer.from(E2E_HEALTH_KEY, "base64"), iv);
  c.setAAD(Buffer.from(aad));
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), body.toString("base64")].join(".");
}
export async function seedEntry(u: User, tracker: string, key: string, data: object) {
  const { error } = await admin.from("tracker_entries").upsert(
    { user_id: u.id, tracker, period_key: key, data_enc: encrypt(data, `${u.id}:${tracker}:${key}`) },
    { onConflict: "user_id,tracker,period_key" },
  );
  if (error) throw error;
}

export async function storedEntries(u: User, tracker?: string) {
  let q = admin.from("tracker_entries").select("tracker,period_key,data_enc").eq("user_id", u.id);
  if (tracker) q = q.eq("tracker", tracker);
  return (await q).data ?? [];
}

export const saved = (page: Page) => expect(page.locator("p.save")).toHaveText("Saved");

export async function post(page: Page, body: string, o: { audience?: "everyone" | "followers" | "private"; note?: string; group?: string } = {}) {
  await page.getByRole("banner").getByRole("button", { name: "New post" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByPlaceholder(/How are you doing today/).fill(body);
  if (o.audience) await dialog.getByLabel("Who can see it").selectOption(o.audience);
  if (o.group) await dialog.getByLabel("Post to").selectOption({ label: o.group });
  if (o.note) await dialog.getByLabel(/Content note/).fill(o.note);
  await dialog.getByRole("button", { name: "Post" }).click();
  await expect(dialog).toBeHidden();
}

export async function groupId(name: string) {
  return (await admin.from("groups").select("id").eq("name", name).single()).data!.id as string;
}
