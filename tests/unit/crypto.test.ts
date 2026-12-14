import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { decryptJSON, encryptJSON } from "@/lib/crypto";

describe("health data encryption", () => {
  const aad = "u1:checkin:2026-12-13";
  const data = { spoons: 5, note: "tired after the grocery shop", nested: { a: [1, 2] } };

  it("round-trips JSON", () => {
    expect(decryptJSON(encryptJSON(data, aad), aad)).toEqual(data);
  });

  it("never stores plaintext and uses a fresh IV each time", () => {
    const a = encryptJSON(data, aad), b = encryptJSON(data, aad);
    expect(a).not.toContain("grocery");
    expect(a).not.toEqual(b);
    expect(a.startsWith("v1.")).toBe(true);
  });

  it("binds ciphertext to its owner, tracker and period", () => {
    const c = encryptJSON(data, aad);
    expect(() => decryptJSON(c, "u2:checkin:2026-12-13")).toThrow();
    expect(() => decryptJSON(c, "u1:flare:2026-12-13")).toThrow();
    expect(() => decryptJSON(c, "u1:checkin:2026-12-12")).toThrow();
  });

  it("detects tampering", () => {
    const parts = encryptJSON(data, aad).split(".");
    const body = Buffer.from(parts[3], "base64");
    body[0] ^= 1;
    parts[3] = body.toString("base64");
    expect(() => decryptJSON(parts.join("."), aad)).toThrow();
  });

  it("rejects unknown versions", () => {
    expect(() => decryptJSON("v9.a.b.c", aad)).toThrow(/version/);
  });

  it("requires a 32-byte key", () => {
    const saved = process.env.HEALTH_DATA_KEY;
    try {
      delete process.env.HEALTH_DATA_KEY;
      expect(() => encryptJSON(data, aad)).toThrow(/not set/);
      process.env.HEALTH_DATA_KEY = randomBytes(16).toString("base64");
      expect(() => encryptJSON(data, aad)).toThrow(/32 bytes/);
    } finally {
      process.env.HEALTH_DATA_KEY = saved;
    }
  });

  it("can't be read with a different key", () => {
    const c = encryptJSON(data, aad);
    const saved = process.env.HEALTH_DATA_KEY;
    process.env.HEALTH_DATA_KEY = randomBytes(32).toString("base64");
    try { expect(() => decryptJSON(c, aad)).toThrow(); } finally { process.env.HEALTH_DATA_KEY = saved; }
  });
});
