import { expect, test } from "@playwright/test";
import { asUser, newUser, signIn } from "./support";

test("moderators schedule meetups; members RSVP and plan their energy", async ({ page, browser }) => {
  const mod = await newUser("Lou", { role: "moderator" });
  const member = await newUser("Aisha");
  const title = `Sunday slow stretch ${Date.now()}`;
  const next = new Date(Date.now() + 5 * 864e5);
  const local = `${next.toISOString().slice(0, 10)}T14:00`;

  await signIn(page, mod, "/admin");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Description").fill("Thirty minutes of chair stretching with long rests.");
  await page.getByLabel(/Starts/).fill(local);
  await page.getByLabel(/Join link/).fill("https://meet.example.com/stretch");
  await page.getByRole("button", { name: "Add meetup" }).click();

  const m = await asUser(browser, member, "/events");
  const card = m.locator("section", { hasText: title });
  await expect(card).toContainText("2:00 PM");
  await expect(card).toContainText("hosted by Lou");
  await expect(card.getByRole("link", { name: "Join link" })).toHaveCount(0);
  await card.getByRole("button", { name: "RSVP" }).click();
  await expect(card.getByRole("button", { name: "Going ✓" })).toBeVisible();
  await expect(card).toContainText("1 going");
  await expect(card.getByRole("link", { name: "Join link" })).toHaveAttribute("href", "https://meet.example.com/stretch");

  await card.getByRole("button", { name: "Plan my energy" }).click();
  await expect(m).toHaveURL(/\/track\/special\?id=/);
  await expect(m.getByLabel("Event")).toHaveValue(title);
  await expect(m.getByLabel("Date")).toHaveValue(local.slice(0, 10));
  await m.context().close();
});

test("meetup join links must be https", async ({ page }) => {
  const mod = await newUser("Lou", { role: "moderator" });
  const title = `Bad link meetup ${Date.now()}`;
  await signIn(page, mod, "/admin");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel(/Starts/).fill("2030-01-01T10:00");
  await page.getByLabel(/Join link/).fill("http://insecure.example.com");
  await page.getByRole("button", { name: "Add meetup" }).click();
  await page.goto("/events");
  await expect(page.getByText(title)).toHaveCount(0);
});
