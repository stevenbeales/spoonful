import { expect, test } from "@playwright/test";
import { admin, asUser, newUser, post, signIn } from "./support";

test("audiences: everyone, followers only and only me", async ({ page, browser }) => {
  const maya = await newUser("Maya");
  const dev = await newUser("Dev");
  const stamp = Date.now();
  await signIn(page, maya);
  await post(page, `public ${stamp}`);
  await post(page, `followers ${stamp}`, { audience: "followers" });
  await post(page, `journal ${stamp}`, { audience: "private" });
  await expect(page.getByText(`journal ${stamp}`)).toBeVisible();
  await expect(page.locator("article", { hasText: `journal ${stamp}` })).toContainText("only you");

  const other = await asUser(browser, dev, `/u/${maya.handle}`);
  await expect(other.getByText(`public ${stamp}`)).toBeVisible();
  await expect(other.getByText(`followers ${stamp}`)).toHaveCount(0);
  await expect(other.getByText(`journal ${stamp}`)).toHaveCount(0);

  const profile = other.locator(".prof");
  await profile.getByRole("button", { name: "Follow" }).click();
  await expect(profile.getByRole("button", { name: "Following" })).toBeVisible();
  await expect(other.getByText(`followers ${stamp}`)).toBeVisible();
  await expect(other.getByText(`journal ${stamp}`)).toHaveCount(0);
  await other.context().close();
});

test("reactions and replies notify the author", async ({ page, browser }) => {
  const maya = await newUser("Maya");
  const rosa = await newUser("Rosa");
  await signIn(page, maya);
  const body = `Rough flare today ${Date.now()}`;
  await post(page, body, { note: "flare" });
  const card = page.locator("article", { hasText: "Content note: flare" }).first();
  await expect(card.getByText(body)).toBeHidden();
  await card.getByText(/Content note: flare/).click();
  await expect(card.getByText(body)).toBeVisible();

  const other = await asUser(browser, rosa, `/u/${maya.handle}`);
  const theirs = other.locator("article", { hasText: "Content note: flare" }).first();
  await theirs.getByRole("button", { name: /Gentle hug/ }).click();
  await expect(theirs.getByRole("button", { name: /Gentle hug · 1/ })).toHaveAttribute("aria-pressed", "true");
  await theirs.locator("summary", { hasText: "Reply" }).click();
  await theirs.getByPlaceholder("Write a kind reply").fill("Sending love");
  await theirs.locator("form.cf").getByRole("button").click();
  await expect(theirs.getByText("Sending love")).toBeVisible();
  await other.context().close();

  await page.goto("/notifications");
  await expect(page.locator(".nt", { hasText: "reacted to your post" })).toContainText("Rosa");
  await expect(page.locator(".nt", { hasText: "replied to your post" })).toBeVisible();
  await expect(page.getByRole("complementary").getByRole("link", { name: /Notifications/ })).toContainText("2");
  await page.getByRole("button", { name: "Mark all read" }).click();
  await expect(page.locator(".nt.un")).toHaveCount(0);
});

test("groups: join, post inside, leave", async ({ page }) => {
  const u = await newUser("Lou");
  await signIn(page, u, "/groups");
  const tile = page.locator(".tile", { hasText: "Working with fibro" });
  await tile.getByRole("button", { name: "Join" }).click();
  await expect(tile.getByRole("button", { name: "Joined" })).toBeVisible();
  await tile.getByRole("link", { name: "Open" }).click();
  await expect(page.getByRole("heading", { name: "Working with fibro" })).toBeVisible();
  await expect(page.getByText(/No selling, no miracle cures/)).toBeVisible();
  const body = `Told my manager today ${Date.now()}`;
  await page.getByRole("button", { name: "Post here" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.getByPlaceholder(/How are you doing today/).fill(body);
  await expect(dialog.getByLabel("Post to")).toHaveValue(/.+/);
  await dialog.getByRole("button", { name: "Post" }).click();
  await page.reload();
  await expect(page.locator("article", { hasText: body }).getByRole("link", { name: "Working with fibro" })).toBeVisible();
  await page.getByRole("button", { name: "Leave group" }).click();
  await expect(page.getByRole("button", { name: "Join group" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Post here" })).toHaveCount(0);
});

test("feed tabs filter by following and groups", async ({ page }) => {
  const u = await newUser("Sam");
  await signIn(page, u);
  for (const t of ["For you", "Following", "My groups"]) {
    await page.getByRole("link", { name: t }).click();
    await expect(page.getByRole("link", { name: t })).toHaveAttribute("aria-current", "page");
  }
});

test("search finds people and posts", async ({ page }) => {
  const target = await newUser("Zephyrine");
  const me = await newUser("Sam");
  const bath = `Warm baths help my hips ${Date.now()}`;
  await admin.from("posts").insert({ author_id: target.id, body: bath, audience: "everyone" });
  await signIn(page, me);
  await page.getByRole("search").getByLabel("Search").fill("Zephyrine");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=Zephyrine/);
  await expect(page.getByRole("link", { name: /Zephyrine/ }).first()).toBeVisible();
  await page.goto(`/search?q=${encodeURIComponent(bath)}`);
  await expect(page.getByText(bath)).toBeVisible();
});

test("blocking hides someone's posts and stops messages", async ({ page }) => {
  const pest = await newUser("Pest");
  const me = await newUser("Sam");
  const body = `blocked post ${Date.now()}`;
  await admin.from("posts").insert({ author_id: pest.id, body, audience: "everyone" });
  await signIn(page, me, "/search?q=" + encodeURIComponent(body));
  await expect(page.getByText(body)).toBeVisible();
  await page.goto(`/u/${pest.handle}`);
  const profile = page.locator(".prof");
  await profile.getByRole("button", { name: "Block" }).click();
  await profile.getByRole("button", { name: "Tap again to block" }).click();
  await expect(profile.getByRole("button", { name: "Unblock" })).toBeVisible();
  await expect(profile.getByRole("button", { name: "Message" })).toHaveCount(0);
  await page.goto("/search?q=" + encodeURIComponent(body));
  await expect(page.getByText(body)).toHaveCount(0);
});
