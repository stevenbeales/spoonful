import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { newUser, signIn } from "./support";

for (const path of ["/home", "/track", "/track/checkin", "/track/flare", "/insights", "/groups", "/account"]) {
  test(`${path} has no serious accessibility problems`, async ({ page }) => {
    const u = await newUser("Ally");
    await signIn(page, u, path);
    await expect(page.locator("main")).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}
