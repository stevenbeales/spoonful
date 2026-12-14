import { expect, test } from "@playwright/test";
import { daysAgo, newUser, saved, seedEntry, signIn, storedEntries, today } from "./support";

const ALL = ["checkin", "flare", "food", "activity", "envelope", "symptoms", "weekly", "mood", "envprofile", "rating", "targets", "routines", "relapse", "special", "phq", "fpq"];

test("one-tap spoons on the home page is saved and shown everywhere", async ({ page }) => {
  const u = await newUser("Maya");
  await signIn(page, u);
  await page.getByRole("group", { name: "Spoons today" }).getByRole("button", { name: "3", exact: true }).click();
  await expect(page.getByText(/Low-spoon day/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("group", { name: "Spoons today" }).getByRole("button", { name: "3", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("complementary", { name: "Main navigation" })).toContainText("3 / 12");
  await expect(page.getByText(/1 day logging streak/)).toBeVisible();
});

test("the daily check-in autosaves, survives a reload and is stored encrypted", async ({ page }) => {
  const u = await newUser("Sam");
  await signIn(page, u, "/track/checkin");
  await expect(page.getByRole("heading", { name: "Daily check-in" })).toBeVisible();
  const section = (title: string) => page.locator("section", { has: page.getByRole("heading", { name: title }) });
  await section("Spoons available today").getByRole("button", { name: "6", exact: true }).click();
  await section("Symptoms").locator("div", { has: page.getByText("Pain", { exact: true }) }).last().getByRole("button", { name: "7", exact: true }).click();
  await page.getByLabel("Hours slept").fill("6.5");
  await page.getByRole("button", { name: "Bright" }).click();
  await page.getByPlaceholder("Anything you want to remember about today?").fill("Grocery run wiped me out");
  await saved(page);

  await page.reload();
  await expect(section("Spoons available today").getByRole("button", { name: "6", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Hours slept")).toHaveValue("6.5");
  await expect(page.getByPlaceholder("Anything you want to remember about today?")).toHaveValue("Grocery run wiped me out");

  const rows = await storedEntries(u, "checkin");
  expect(rows).toHaveLength(1);
  expect(rows[0].period_key).toBe(today());
  expect(rows[0].data_enc).toMatch(/^v1\./);
  expect(rows[0].data_enc).not.toContain("Grocery");
});

test("out-of-range values are refused with a message", async ({ page }) => {
  const u = await newUser("Lou");
  await signIn(page, u, "/track/checkin");
  await page.getByLabel("Hours slept").fill("30");
  await expect(page.locator("p.save")).toHaveText("Some values are out of range.");
});

test("every tracker opens and saves", async ({ page }) => {
  const u = await newUser("Jonah");
  await signIn(page, u, "/track");
  for (const group of ["Daily", "Weekly", "Monthly", "Pacing plan", "Screeners"]) await expect(page.getByRole("heading", { name: group })).toBeVisible();
  for (const id of ALL) {
    await page.goto(`/track/${id}`);
    if (id === "targets" || id === "special") {
      await page.getByRole("button", { name: /^Start a / }).click();
    }
    await expect(page.locator("p.save")).toHaveText("Changes save automatically");
    if (id === "fpq") {
      await page.getByRole("group", { name: /going out to eat/ }).getByRole("button", { name: "Mild difficulty" }).click();
      await saved(page);
      continue;
    }
    if (id === "phq") {
      await page.getByRole("group", { name: /^Little interest/ }).getByRole("button", { name: "Several days" }).click();
      await saved(page);
      continue;
    }
    if (id === "rating") {
      await page.getByRole("button", { name: /^40 / }).click();
      await saved(page);
      continue;
    }
    const field = page.locator("p.save + div.stackv").locator("input.in:not([type=time]):not([type=date]):not([type=number]), textarea").first();
    await field.fill(`e2e ${id}`);
    await saved(page);
  }
  const stored = new Set((await storedEntries(u)).map((r) => r.tracker));
  expect([...stored].sort()).toEqual([...ALL].sort());
});

test("weekly trackers move between weeks but not into the future", async ({ page }) => {
  const u = await newUser("Rosa");
  await signIn(page, u, "/track/envelope");
  await expect(page.getByRole("link", { name: "Next" })).toHaveCount(0);
  await page.getByRole("link", { name: "Previous" }).click();
  await expect(page).toHaveURL(/\?d=\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByRole("link", { name: "Next" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Today" })).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(22);
});

test("the flare diary summary fills in as you go", async ({ page }) => {
  const u = await newUser("Dev");
  await signIn(page, u, "/track/flare");
  await page.getByLabel("Rating 0–10").fill("8");
  await page.getByLabel("Location").fill("Lower back");
  await page.locator(".yn", { hasText: "Worse with movement" }).getByRole("button", { name: "Yes" }).click();
  await page.getByRole("button", { name: "Weather change" }).click();
  const summary = page.locator("aside", { has: page.getByRole("heading", { name: "Summary" }) });
  await expect(summary).toContainText("rating 8, Lower back");
  await expect(summary).toContainText("Worse with movement");
  await expect(summary).toContainText("Weather change");
  await saved(page);
});

test("targets support several entries", async ({ page }) => {
  const u = await newUser("Aisha");
  await signIn(page, u, "/track/targets");
  await page.getByRole("button", { name: "Start a target" }).click();
  await page.getByLabel("What", { exact: true }).fill("Walk");
  await saved(page);
  const first = page.url();
  await page.getByRole("button", { name: "+ New target" }).click();
  await expect(page).not.toHaveURL(first);
  await expect(page.getByLabel("What", { exact: true })).toHaveValue("");
  await page.getByLabel("What", { exact: true }).fill("Stretch");
  await saved(page);
  await page.reload();
  await expect(page.getByRole("link", { name: "Walk" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Stretch" })).toBeVisible();
  await page.getByRole("button", { name: "Delete this target" }).click();
  await page.getByRole("button", { name: /Tap again to delete/ }).click();
  await expect(page.getByRole("link", { name: "Stretch" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Walk" })).toBeVisible();
});

test("insights chart the last month and write an appointment summary", async ({ page }) => {
  const u = await newUser("Maya");
  for (let d = 13; d >= 0; d--) {
    await seedEntry(u, "checkin", daysAgo(d), { spoons: d < 7 ? 7 : 5, pain: d < 7 ? 4 : 6, fatigue: 5, fog: 3, sleep: 7 });
  }
  await seedEntry(u, "flare", daysAgo(2), { pain: [{ rating: 8 }], trig: ["Stress", "Weather change"], dh: 3, dm: 0 });
  await seedEntry(u, "rating", "main", { cur: 40, hist: { [today()]: 40 } });
  await signIn(page, u, "/insights");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pain eased 2 points this week");
  await expect(page.getByRole("img", { name: /Line chart of Pain, Fatigue, Fog/ })).toBeVisible();
  await expect(page.locator(".bar", { hasText: "Stress" })).toContainText("1");
  await expect(page.getByText("CFS/FM rating:")).toContainText("40");
  await page.getByRole("link", { name: "Appointment summary" }).click();
  const text = await page.getByLabel("Summary text").inputValue();
  expect(text).toContain("Average spoons: 6 / 12");
  expect(text).toContain("Days logged: 14 of 14");
  expect(text).toContain("peak pain 8, 3h 0m; triggers: Stress, Weather change");
});
