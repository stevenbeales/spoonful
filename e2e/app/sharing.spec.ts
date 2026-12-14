import { expect, test } from "@playwright/test";
import { newUser, seedEntry, signIn, today } from "./support";

test("sharing a summary needs its own consent, then posts a card built from the log", async ({ page }) => {
  const u = await newUser("Maya");
  await seedEntry(u, "checkin", today(), { spoons: 4, pain: 6, fatigue: 7, fog: 2, sleep: 6 });
  await signIn(page, u, "/track/checkin");

  await page.getByRole("button", { name: "Share summary" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/Sharing summaries is off/)).toBeVisible();
  await dialog.getByPlaceholder(/How are you doing today/).fill("my day");
  await dialog.getByRole("button", { name: "Post" }).click();
  await expect(dialog.getByRole("alert")).toContainText("Turn on sharing summaries");

  await page.goto("/account");
  await page.getByLabel(/Let me share log summaries/).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved.").last()).toBeVisible();

  await page.goto("/track/checkin");
  await page.getByRole("button", { name: "Share summary" }).click();
  await expect(page.getByRole("dialog").getByText(/^Daily check-in · /)).toBeVisible();
  await page.getByRole("dialog").getByPlaceholder(/How are you doing today/).fill("Four spoons and that's fine");
  await page.getByRole("dialog").getByRole("button", { name: "Post" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.goto("/home");
  const card = page.locator("article", { hasText: "Four spoons and that's fine" });
  await expect(card.locator(".lc")).toContainText("Spoons");
  await expect(card.locator(".lc")).toContainText("4");
  await expect(card.locator(".lc")).toContainText("6 h");
});
