import { describe, expect, it } from "vitest";
import { screen } from "@/lib/screening";

describe("automated screening", () => {
  it.each([
    "Rough flare today, staying horizontal.",
    "My doctor suggested a heat pad. Has anyone tried one? https://example.com/review",
    "I'M SO TIRED",
  ])("lets ordinary posts through: %s", (t) => expect(screen(t).hold).toBe(false));

  it.each([
    "Miracle cure! Buy now with discount code FIBRO",
    "This supplement reversed fibromyalgia for me, DM me for the promo code",
    "Guaranteed relief!! order now http://a.co http://b.co http://c.co",
  ])("holds selling and cure claims: %s", (t) => expect(screen(t).hold).toBe(true));

  it("scores link spam and shouting", () => {
    expect(screen("http://a http://b http://c").score).toBe(2);
    expect(screen("THIS IS A VERY LONG SHOUTED SENTENCE ABOUT NOTHING AT ALL").score).toBe(1);
    expect(screen("aaaaaaaaaaaaaaa").score).toBe(1);
  });
});
