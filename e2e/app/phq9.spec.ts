import { expect, test } from "@playwright/test";
import { newUser, saved, signIn, storedEntries, today } from "./support";

const answer = (page: import("@playwright/test").Page, question: RegExp, label: string) =>
  page.getByRole("group", { name: question }).getByRole("button", { name: label, exact: true }).click();

const QUESTIONS = [/^Little interest/, /^Feeling down/, /^Trouble falling/, /^Feeling tired/, /^Poor appetite/, /^Feeling bad about yourself/, /^Trouble concentrating/, /^Moving or speaking/, /^Thoughts that you would be better off dead/];

test("the PHQ-9 scores, saves privately and goes into the appointment summary", async ({ page }) => {
  const u = await newUser("Maya");
  await signIn(page, u, "/track");
  await expect(page.locator(".tile", { hasText: "PHQ-9 depression screener" })).toContainText("Every 2 weeks");
  await page.goto("/track/phq");
  await expect(page.getByRole("heading", { name: "PHQ-9 depression screener" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Share summary/ })).toHaveCount(0);

  for (const q of QUESTIONS.slice(0, 8)) await answer(page, q, "Several days");
  await answer(page, QUESTIONS[8], "Not at all");
  const result = page.locator("aside", { has: page.getByRole("heading", { name: "Your result" }) });
  await expect(result).toContainText("8 / 27");
  await expect(result).toContainText("Mild");
  await expect(page.getByRole("alert").filter({ hasText: "988" })).toHaveCount(0);
  await page.getByRole("button", { name: "Somewhat difficult" }).click();
  await saved(page);

  await page.reload();
  await expect(result).toContainText("Mild");
  const [row] = await storedEntries(u, "phq");
  expect(row.period_key).toBe(today());
  expect(row.data_enc).toMatch(/^v1\./);

  await page.goto("/insights");
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Depression screener (PHQ-9)" }) });
  await expect(card).toContainText("8");
  await expect(card).toContainText("Mild");
  await page.goto("/insights/summary");
  expect(await page.getByLabel("Summary text").inputValue()).toMatch(/PHQ-9 depression screener[\s\S]*8 \/ 27, mild; difficulty: somewhat difficult; question 9 \(thoughts of being better off dead or of self-harm\): not at all/);
});

test("answering question 9 above 'Not at all' shows crisis support immediately", async ({ page }) => {
  const u = await newUser("Dev");
  await signIn(page, u, "/track/phq");
  await answer(page, QUESTIONS[8], "Several days");
  const support = page.getByRole("alert").filter({ hasText: "You don't have to handle this alone" });
  await expect(support).toBeVisible();
  await expect(support.getByRole("link", { name: "988", exact: true })).toHaveAttribute("href", "tel:988");
  await expect(support).toContainText("911");
  await saved(page);
  // It also shows on Insights once the screener is complete.
  for (const q of QUESTIONS.slice(0, 8)) await answer(page, q, "Not at all");
  await saved(page);
  await page.goto("/insights");
  await expect(page.getByRole("alert").filter({ hasText: "988" })).toBeVisible();
});
