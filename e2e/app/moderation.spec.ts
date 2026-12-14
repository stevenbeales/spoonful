import { expect, test } from "@playwright/test";
import { admin, asUser, newUser, post, signIn } from "./support";

test("screening holds a sales post until a moderator approves it", async ({ page, browser }) => {
  const seller = await newUser("Seller");
  const mod = await newUser("Moderator", { role: "moderator" });
  const reader = await newUser("Reader");
  const body = `Miracle cure! Buy now with discount code ${Date.now()}`;

  await signIn(page, seller);
  await post(page, body);
  await expect(page.locator("article", { hasText: body })).toContainText("held for review");

  const readerPage = await asUser(browser, reader, `/u/${seller.handle}`);
  await expect(readerPage.getByText(body)).toHaveCount(0);

  const modPage = await asUser(browser, mod, "/admin");
  await expect(modPage.getByRole("heading", { name: "Moderation" })).toBeVisible();
  const report = modPage.locator("section", { hasText: body });
  await expect(report).toContainText("Automated screening");
  await report.getByRole("button", { name: "Approve and show post" }).click();
  await expect(modPage.locator("section", { hasText: body })).toHaveCount(0);

  await readerPage.reload();
  await expect(readerPage.getByText(body)).toBeVisible();
  await readerPage.context().close();
  await modPage.context().close();
});

test("members report posts and moderators can hide them", async ({ page, browser }) => {
  const author = await newUser("Author");
  const mod = await newUser("Moderator", { role: "admin" });
  const body = `unkind post ${Date.now()}`;
  await admin.from("posts").insert({ author_id: author.id, body, audience: "everyone" });
  const reporter = await newUser("Reporter");
  await signIn(page, reporter, `/u/${author.handle}`);
  const card = page.locator("article", { hasText: body });
  await card.getByLabel("Report post").click();
  await card.getByRole("button", { name: "Harassment or unkind" }).click();

  const modPage = await asUser(browser, mod, "/admin");
  const report = modPage.locator("section", { hasText: body });
  await expect(report).toContainText("Harassment or unkind");
  await report.getByRole("button", { name: "Hide post" }).click();
  await page.reload();
  await expect(page.getByText(body)).toHaveCount(0);
  await modPage.context().close();
});

test("members can't open the moderation page", async ({ page }) => {
  const u = await newUser("Member");
  await signIn(page, u, "/admin");
  await expect(page.getByRole("heading", { name: "Moderation" })).toHaveCount(0);
  await expect(page.getByRole("complementary").getByRole("link", { name: "Moderation" })).toHaveCount(0);
});
