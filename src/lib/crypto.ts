import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Health logs are encrypted with AES-256-GCM before they reach the database.
// The key lives only in the app's environment (HEALTH_DATA_KEY, 32 bytes base64),
// so a database dump alone does not reveal anyone's logs.
// Format: v1.<iv b64>.<tag b64>.<ciphertext b64>

function key(): Buffer {
  const raw = process.env.HEALTH_DATA_KEY;
  if (!raw) throw new Error("HEALTH_DATA_KEY is not set");
  const k = Buffer.from(raw, "base64");
  if (k.length !== 32) throw new Error("HEALTH_DATA_KEY must be 32 bytes, base64-encoded");
  return k;
}

export function encryptJSON(value: unknown, aad: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  c.setAAD(Buffer.from(aad));
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), body.toString("base64")].join(".");
}

export function decryptJSON<T = unknown>(payload: string, aad: string): T {
  const [v, iv, tag, body] = payload.split(".");
  if (v !== "v1") throw new Error("Unknown ciphertext version");
  const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(body, "base64")), d.final()]).toString("utf8"));
}
