import { expect, test } from "@playwright/test";
import { admin, asUser, newUser, signIn } from "./support";

test("messages respect the recipient's setting and arrive live", async ({ page, browser }) => {
  const maya = await newUser("Maya");
  const rosa = await newUser("Rosa");

  // Maya only accepts messages from people she follows (the default).
  const rosaPage = await asUser(browser, rosa, `/u/${maya.handle}`);
  await rosaPage.locator(".prof").getByRole("button", { name: "Message" }).click();
  await expect(rosaPage).toHaveURL(/\/messages\?error=/);
  await expect(rosaPage.locator("p.err")).toContainText("only accepts messages from people they follow");

  // Once Maya follows Rosa, Rosa can write to her.
  await signIn(page, maya, `/u/${rosa.handle}`);
  await page.locator(".prof").getByRole("button", { name: "Follow" }).click();
  await expect(page.locator(".prof").getByRole("button", { name: "Following" })).toBeVisible();

  await rosaPage.goto(`/u/${maya.handle}`);
  await rosaPage.locator(".prof").getByRole("button", { name: "Message" }).click();
  await expect(rosaPage).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
  const conv = rosaPage.url().split("/").pop()!;

  await page.goto(`/messages/${conv}`);
  await expect(page.getByText("Choose a conversation")).toHaveCount(0);

  await rosaPage.getByLabel("Message").fill("Want the stretch link for Sunday?");
  await rosaPage.getByRole("button", { name: "Send" }).click();
  await expect(rosaPage.locator(".bub.me")).toHaveText(/Want the stretch link/);

  // Arrives on Maya's open thread without a reload (needs Supabase Realtime).
  if (!process.env.E2E_NO_REALTIME) {
    await expect(page.locator(".bub:not(.me)")).toHaveText(/Want the stretch link/, { timeout: 15_000 });
  } else {
    await page.reload();
    await expect(page.locator(".bub:not(.me)")).toHaveText(/Want the stretch link/);
  }
  await page.getByLabel("Message").fill("Yes please!");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator(".bub.me")).toHaveText(/Yes please!/);
  if (!process.env.E2E_NO_REALTIME) await expect(rosaPage.locator(".bub:not(.me)")).toHaveText(/Yes please!/, { timeout: 15_000 });

  // Starting again reuses the same conversation.
  await rosaPage.goto(`/u/${maya.handle}`);
  await rosaPage.locator(".prof").getByRole("button", { name: "Message" }).click();
  await expect(rosaPage).toHaveURL(new RegExp(`/messages/${conv}$`));
  await rosaPage.context().close();

  const { count } = await admin.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", conv);
  expect(count).toBe(2);
});

test("an outsider can't open someone else's conversation", async ({ page, browser }) => {
  const a = await newUser("Ana");
  const b = await newUser("Ben");
  const c = await newUser("Cy");
  const { data: conv } = await admin.from("conversations").insert({}).select("id").single();
  await admin.from("conversation_members").insert([{ conversation_id: conv!.id, user_id: a.id }, { conversation_id: conv!.id, user_id: b.id }]);
  await admin.from("messages").insert({ conversation_id: conv!.id, sender_id: a.id, body: "private hello" });
  await signIn(page, c, `/messages/${conv!.id}`);
  await expect(page.getByText("private hello")).toHaveCount(0);
  await expect(page.getByText(/could not be found/i).first()).toBeVisible();
  void browser;
});
