import { expect, test } from "@playwright/test";

test("pages fit a phone screen without sideways scrolling", async ({ page }) => {
  for (const path of ["/", "/login", "/privacy"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
});

test("sign-in controls are large enough to tap", async ({ page }) => {
  await page.goto("/login");
  const box = await page.getByRole("button", { name: "Email me a sign-in link" }).boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(44);
});
