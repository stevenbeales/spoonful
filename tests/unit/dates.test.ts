import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, ago, monday, parseYmd, startOfDay, ymd } from "@/lib/dates";

describe("dates", () => {
  afterEach(() => vi.useRealTimers());

  it("formats and parses local dates without UTC drift", () => {
    expect(ymd(parseYmd("2026-03-08"))).toBe("2026-03-08");
    expect(ymd(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("adds days across month and year ends", () => {
    expect(ymd(addDays(parseYmd("2026-12-31"), 1))).toBe("2027-01-01");
    expect(ymd(addDays(parseYmd("2026-03-01"), -1))).toBe("2026-02-28");
  });

  it("finds the Monday of a week", () => {
    expect(ymd(monday(parseYmd("2026-12-13")))).toBe("2026-12-07"); // Sunday
    expect(ymd(monday(parseYmd("2026-12-07")))).toBe("2026-12-07"); // Monday
    expect(ymd(monday(parseYmd("2026-12-10")))).toBe("2026-12-07"); // Thursday
  });

  it("strips the time of day", () => {
    expect(startOfDay(new Date(2026, 5, 1, 15, 30)).getHours()).toBe(0);
  });

  it("describes how long ago something happened", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-13T12:00:00Z"));
    expect(ago("2026-12-13T11:59:30Z")).toBe("just now");
    expect(ago("2026-12-13T11:15:00Z")).toBe("45m");
    expect(ago("2026-12-13T07:00:00Z")).toBe("5h");
    expect(ago("2026-12-10T12:00:00Z")).toBe("3d");
    expect(ago("2026-11-01T12:00:00Z")).toMatch(/Nov/);
  });
});
