import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("landing page", () => {
  test("explains the product and leads to sign-in", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("A gentler social network for life with fibromyalgia.");
    for (const f of ["Check in with one tap", "Pace with proven tools", "Find your people", "Bring data to appointments", "Private by design", "Gentle on low days"]) {
      await expect(page.getByText(f, { exact: true })).toBeVisible();
    }
    await expect(page.getByText(/peer support, not medical advice/)).toBeVisible();
    await page.getByRole("link", { name: "Join free" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("confirms a deleted account", async ({ page }) => {
    await page.goto("/?deleted=1");
    await expect(page.getByText("Your account and all its data have been deleted.")).toBeVisible();
  });

  test("links to privacy and terms", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Privacy" }).click();
    await expect(page.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
    await expect(page.getByText(/Health logs are encrypted before they are stored/)).toBeVisible();
    await page.goto("/terms");
    await expect(page.getByRole("heading", { name: "Not medical advice" })).toBeVisible();
    await expect(page.getByText(/988/)).toBeVisible();
  });
});

test.describe("sign-in", () => {
  test("asks only for an email", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    const email = page.getByLabel("Email");
    await expect(email).toHaveAttribute("type", "email");
    await expect(email).toHaveAttribute("required", "");
    await expect(page.getByRole("button", { name: "Email me a sign-in link" })).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
  });

  test("won't submit an invalid email", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("not-an-email");
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    expect(await page.getByLabel("Email").evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
    await expect(page).toHaveURL(/\/login$/);
  });

  test("an expired or forged link returns to sign-in with a message", async ({ page }) => {
    await page.goto("/auth/callback?token_hash=forged&type=email&next=/home");
    await expect(page).toHaveURL(/\/login\?error=link/);
    await expect(page.getByText(/didn.t work or has expired/)).toBeVisible();
  });

  test("callback refuses to redirect off-site", async ({ page }) => {
    await page.goto("/auth/callback?token_hash=forged&type=email&next=//evil.example");
    expect(new URL(page.url()).host).toBe(new URL(test.info().project.use.baseURL!).host);
  });
});

test.describe("signed-out protection", () => {
  for (const path of ["/home", "/track", "/track/checkin", "/insights", "/insights/summary", "/groups", "/messages", "/notifications", "/events", "/account", "/plans", "/admin", "/welcome"]) {
    test(`${path} sends visitors to sign-in`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path).replace(/%2F/g, "%2F")}`));
    });
  }

  test("data export is not available without a session", async ({ request }) => {
    const res = await request.get("/api/export", { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers().location).toContain("/login");
  });

  test("cron jobs reject callers without the secret", async ({ request }) => {
    expect((await request.get("/api/cron/reminders")).status()).toBe(401);
    expect((await request.get("/api/cron/digest", { headers: { authorization: "Bearer guess" } })).status()).toBe(401);
  });

  test("the Stripe webhook rejects unsigned calls", async ({ request }) => {
    expect((await request.post("/api/stripe/webhook", { data: { type: "customer.subscription.updated" } })).status()).toBe(400);
  });
});

test.describe("security headers", () => {
  test("pages can't be framed or sniffed", async ({ request }) => {
    const h = (await request.get("/login")).headers();
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("same-origin");
    expect(h["x-powered-by"]).toBeUndefined();
  });
});

test.describe("accessibility", () => {
  for (const path of ["/", "/login", "/privacy", "/terms"]) {
    test(`${path} has no serious accessibility problems`, async ({ page }) => {
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const serious = violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""));
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});
