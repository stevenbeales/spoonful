import { expect, test } from "@playwright/test";
import { newUser, saved, signIn, storedEntries } from "./support";

test("the FPQ scores each scale, adds work questions on request, and shows up in insights", async ({ page }) => {
  const u = await newUser("Rosa", { share: true });
  await signIn(page, u, "/track");
  await expect(page.locator(".tile", { hasText: "Fibromyalgia participation questionnaire" })).toContainText("Every 4 weeks");
  await page.goto("/track/fpq");

  const groups = page.locator("ol.phq").first().getByRole("group");
  await expect(groups).toHaveCount(22);
  for (let i = 0; i < 22; i++) await groups.nth(i).getByRole("button", { name: "Moderate difficulty" }).click();
  const scores = page.locator("aside", { has: page.getByRole("heading", { name: "Your scores" }) });
  await expect(scores).toContainText("Social life50 / 100");
  await expect(scores).toContainText("Daily life50 / 100");
  await expect(page.getByText(/difficulty at work due to your illness/)).toHaveCount(0);

  await page.getByRole("button", { name: "Yes", exact: true }).click();
  const work = page.locator("ol.phq").nth(1).getByRole("group");
  await expect(work).toHaveCount(5);
  for (let i = 0; i < 5; i++) await work.nth(i).getByRole("button", { name: "Severe difficulty" }).click();
  await expect(scores).toContainText("Work25 / 100");
  await saved(page);

  await page.reload();
  await expect(scores).toContainText("Work25 / 100");
  expect((await storedEntries(u, "fpq"))[0].data_enc).toMatch(/^v1\./);

  // Unlike the PHQ-9, participation scores can be shared.
  await page.getByRole("button", { name: /Share summary/ }).click();
  await expect(page.locator("dialog[open]").getByText(/^Participation \(FPQ\)/)).toBeVisible();
  await page.locator("dialog[open]").getByRole("button", { name: "Cancel" }).click();

  await page.goto("/insights");
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Participation (FPQ)" }) });
  await expect(card.locator(".bar", { hasText: "Work" })).toContainText("25");
  await page.goto("/insights/summary");
  expect(await page.getByLabel("Summary text").inputValue()).toContain("social life 50, daily life 50, work 25");
});
