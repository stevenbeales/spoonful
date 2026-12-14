import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

process.env.HEALTH_DATA_KEY = randomBytes(32).toString("base64");
const { encryptJSON, decryptJSON } = await import("../src/lib/crypto.ts");
const { TRACKERS, periodKey, validKey, shiftPeriod } = await import("../src/lib/trackers/defs.ts");
const { screen } = await import("../src/lib/screening.ts");
const { parseYmd } = await import("../src/lib/dates.ts");

test("health data round-trips and is bound to its owner and period", () => {
  const data = { spoons: 5, note: "tired after the shop" };
  const c = encryptJSON(data, "u1:checkin:2026-12-13");
  assert.ok(!c.includes("tired"));
  assert.deepEqual(decryptJSON(c, "u1:checkin:2026-12-13"), data);
  assert.throws(() => decryptJSON(c, "u2:checkin:2026-12-13"));
  const parts = c.split(".");
  parts[3] = Buffer.from("tampered").toString("base64");
  assert.throws(() => decryptJSON(parts.join("."), "u1:checkin:2026-12-13"));
});

test("period keys", () => {
  const d = parseYmd("2026-12-13"); // a Sunday
  assert.equal(periodKey("day", d), "2026-12-13");
  assert.equal(periodKey("week", d), "2026-12-07");
  assert.equal(periodKey("month", d), "2026-12-01");
  assert.ok(validKey(TRACKERS.activity, "2026-12-07"));
  assert.ok(!validKey(TRACKERS.activity, "2026-12-08"));
  assert.ok(validKey(TRACKERS.rating, "main"));
  assert.ok(!validKey(TRACKERS.targets, "main"));
  assert.equal(shiftPeriod("month", "2026-12-01", 1), "2027-01-01");
});

test("all 14 trackers have init and the right shape", () => {
  assert.equal(Object.keys(TRACKERS).length, 14);
  for (const t of Object.values(TRACKERS)) assert.equal(typeof t.init(), "object");
  const card = TRACKERS.flare.card!({ pain: [{ rating: 7 }, { rating: 4 }], trig: ["Stress"], dh: 2, dm: 15 }, "2026-12-10");
  assert.deepEqual(card.stats[0], ["Peak pain", "7"]);
});

test("screening holds sales and cure claims, not ordinary posts", () => {
  assert.equal(screen("Rough flare today, staying horizontal.").hold, false);
  assert.equal(screen("Miracle cure! Buy now with discount code FIBRO http://a http://b http://c").hold, true);
});
