import { expect, test } from "@playwright/test";
import { admin, newUser, signIn } from "./support";

test("a new member chooses consents and groups before reaching home", async ({ page }) => {
  const u = await newUser("Aisha", { onboarded: false });
  await signIn(page, u);
  await expect(page).toHaveURL(/\/welcome$/);
  await expect(page.getByRole("heading", { name: "Welcome to Spoonful" })).toBeVisible();

  // Storing logs is on by default; sharing is a separate, unticked choice.
  await expect(page.getByLabel(/Store my health logs/)).toBeChecked();
  await expect(page.getByLabel(/Let me share log summaries/)).not.toBeChecked();

  await page.getByLabel("What should we call you?").fill("Aisha B");
  await page.getByLabel(/Sleep & rest/).check();
  await page.getByRole("button", { name: "Start using Spoonful" }).click();
  // The terms box is required: the browser blocks the submit.
  await expect(page).toHaveURL(/\/welcome$/);

  await page.getByLabel(/I agree to the/).check();
  await page.getByRole("button", { name: "Start using Spoonful" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), Aisha$/);

  const { data: s } = await admin.from("user_settings").select("*").eq("user_id", u.id).single();
  expect(s.onboarded_at).not.toBeNull();
  expect(s.consent_collect_at).not.toBeNull();
  expect(s.consent_share_at).toBeNull();
  const { data: gm } = await admin.from("group_members").select("group:groups(name)").eq("user_id", u.id);
  expect(gm!.map((g) => (g.group as unknown as { name: string }).name)).toEqual(["Sleep & rest"]);

  // Onboarding isn't shown again.
  await page.goto("/welcome");
  await expect(page).toHaveURL(/\/home$/);
});

test("a member who declines health logging can still use the community", async ({ page }) => {
  const u = await newUser("Dev", { onboarded: false });
  await signIn(page, u);
  await page.getByLabel(/Store my health logs/).uncheck();
  await page.getByLabel(/I agree to the/).check();
  await page.getByRole("button", { name: "Start using Spoonful" }).click();
  await expect(page.getByText("Health logging is off.")).toBeVisible();
  await expect(page.getByRole("group", { name: "Spoons today" })).toHaveCount(0);
  await page.goto("/track/checkin");
  await expect(page.getByRole("heading", { name: "Health logging is off" })).toBeVisible();
  await page.goto("/insights");
  await expect(page.getByText(/Health logging is off/)).toBeVisible();
});

test("signing out ends the session", async ({ page }) => {
  const u = await newUser("Rosa");
  await signIn(page, u);
  await page.goto("/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/home");
  await expect(page).toHaveURL(/\/login/);
});
