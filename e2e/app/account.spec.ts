import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { admin, newUser, seedEntry, signIn, storedEntries, today } from "./support";

test("profile edits show on the public profile", async ({ page }) => {
  const u = await newUser("Sam");
  await signIn(page, u, "/account");
  const handle = `sam_${Date.now().toString(36)}`;
  await page.getByLabel("Name").fill("Sam Taylor");
  await page.getByLabel("Handle").fill(handle);
  await page.getByLabel("Bio").fill("Learning to pace.");
  await page.getByLabel(/Living with fibro since/).fill("2020");
  await page.getByLabel(/Interests/).fill("Pacing, Sleep");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Saved.").first()).toBeVisible();
  await page.goto("/profile");
  await expect(page).toHaveURL(new RegExp(`/u/${handle}$`));
  await expect(page.getByRole("heading", { name: "Sam Taylor" })).toBeVisible();
  await expect(page.getByText("living with fibro since 2020")).toBeVisible();
  await expect(page.getByText("Pacing", { exact: true })).toBeVisible();
});

test("a taken handle is refused", async ({ page }) => {
  const other = await newUser("Taken");
  const u = await newUser("Sam");
  await signIn(page, u, "/account");
  await page.getByLabel("Handle").fill(other.handle);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.locator("p.err")).toHaveText("That handle is taken.");
});

test("comfort settings change the layout", async ({ page }) => {
  const u = await newUser("Sam");
  await signIn(page, u, "/account");
  await page.getByLabel("Larger text").check();
  await page.getByLabel(/Low-energy mode/).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Saved.").last()).toBeVisible();
  await page.goto("/home");
  await expect(page.locator(".app")).toHaveClass(/big/);
  await expect(page.locator(".app")).toHaveClass(/low/);
  await expect(page.locator(".rail")).toBeHidden();
});

test("export includes decrypted health logs", async ({ page }) => {
  const u = await newUser("Sam");
  await seedEntry(u, "checkin", today(), { spoons: 5, note: "export me" });
  await signIn(page, u, "/account");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: /Download my data/ }).click()]);
  expect(download.suggestedFilename()).toMatch(/^spoonful-export-\d{4}-\d{2}-\d{2}\.json$/);
  const data = JSON.parse(await readFile((await download.path())!, "utf8"));
  expect(data.email).toBe(u.email);
  expect(data.health_logs).toEqual([expect.objectContaining({ tracker: "checkin", period: today(), data: { spoons: 5, note: "export me" } })]);
});

test("deleting health logs removes them and turns logging off", async ({ page }) => {
  const u = await newUser("Sam");
  await seedEntry(u, "checkin", today(), { spoons: 5 });
  await seedEntry(u, "flare", today(), { notes: "x" });
  await signIn(page, u, "/account");
  await page.getByRole("button", { name: "Delete my health logs" }).click();
  await page.getByRole("button", { name: "Tap again to delete all health logs" }).click();
  await expect(page.getByText("Your health logs were deleted and logging is turned off.")).toBeVisible();
  expect(await storedEntries(u)).toHaveLength(0);
  await expect(page.getByLabel(/Store my health logs/)).not.toBeChecked();
  await page.goto("/track/checkin");
  await expect(page.getByRole("heading", { name: "Health logging is off" })).toBeVisible();
});

test("deleting the account needs the email and removes everything", async ({ page }) => {
  const u = await newUser("Sam");
  await seedEntry(u, "checkin", today(), { spoons: 5 });
  await admin.from("posts").insert({ author_id: u.id, body: "bye", audience: "everyone" });
  await signIn(page, u, "/account");
  const open = () => page.locator("summary", { hasText: "Delete my account" }).click();
  await open();
  await page.getByLabel("Your email").fill("wrong@example.com");
  await page.getByRole("button", { name: "Delete my account" }).click();
  // The section stays open after a mismatch so the message is seen.
  await expect(page.getByText("The email didn't match.")).toBeVisible();
  await page.getByLabel("Your email").fill(u.email);
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page.getByText("Your account and all its data have been deleted.")).toBeVisible();
  const { data } = await admin.auth.admin.getUserById(u.id);
  expect(data.user).toBeNull();
  expect(await storedEntries(u)).toHaveLength(0);
  const { count } = await admin.from("posts").select("id", { count: "exact", head: true }).eq("author_id", u.id);
  expect(count).toBe(0);
});

test("plans page lists the tiers", async ({ page }) => {
  const u = await newUser("Sam");
  await signIn(page, u, "/plans");
  for (const p of ["Free", "Spoonful Plus", "Care Circle", "Clinics & support groups"]) await expect(page.getByText(p, { exact: true })).toBeVisible();
  await expect(page.locator(".plan.on")).toContainText("Free");
  await expect(page.locator(".plan.on")).toContainText("Current plan");
});
