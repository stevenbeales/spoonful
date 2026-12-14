import { afterEach, describe, expect, it, vi } from "vitest";
import { PLANS } from "@/lib/plans";

describe("plans and Stripe price mapping", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("lists the four plans with prices", () => {
    expect(PLANS.map((p) => p.id)).toEqual(["free", "plus", "care", "org"]);
    expect(PLANS.find((p) => p.id === "plus")!.price).toBe("$6");
  });

  it("maps prices to plans both ways", async () => {
    vi.stubEnv("STRIPE_PRICE_PLUS", "price_plus");
    vi.stubEnv("STRIPE_PRICE_CARE", "price_care");
    const { planForPrice, priceFor } = await import("@/lib/stripe");
    expect(priceFor("plus")).toBe("price_plus");
    expect(priceFor("care")).toBe("price_care");
    expect(priceFor("org")).toBeUndefined();
    expect(planForPrice("price_care")).toBe("care");
    expect(planForPrice("price_other")).toBe("free");
    expect(planForPrice(null)).toBe("free");
  });
});
