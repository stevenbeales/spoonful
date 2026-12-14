// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { actions } from "../helpers/component-mocks";
import { TrackerEditor } from "@/components/trackers/editor";
import { TrackerBody } from "@/components/trackers/bodies";
import { TRACKERS, type TrackerId } from "@/lib/trackers/defs";

const KEYS: Record<TrackerId, string> = {
  checkin: "2026-12-13", flare: "2026-12-13", food: "2026-12-13", activity: "2026-12-07", envelope: "2026-12-07",
  symptoms: "2026-12-07", weekly: "2026-12-07", mood: "2026-12-01", envprofile: "main", rating: "main",
  targets: "abc12345", routines: "main", relapse: "main", special: "abc12345",
};
function show(id: TrackerId, initial = TRACKERS[id].init()) {
  return render(
    <TrackerEditor tracker={id} periodKey={KEYS[id]} initial={initial}>
      <TrackerBody tracker={id} periodKey={KEYS[id]} today="2026-12-13" ratingCur={40} />
    </TrackerEditor>,
  );
}
const lastSaved = () => actions.saveEntry.mock.calls.at(-1)![2] as Record<string, unknown>;
const flush = async () => { await act(async () => { vi.advanceTimersByTime(800); }); };

beforeEach(() => { vi.useFakeTimers(); actions.saveEntry.mockClear(); });
afterEach(() => vi.useRealTimers());

describe.each(Object.keys(TRACKERS) as TrackerId[])("%s screen", (id) => {
  it("renders from an empty record", () => {
    const { container } = show(id);
    expect(container.querySelectorAll("section").length).toBeGreaterThan(0);
  });
  it("renders a record with odd or missing data without crashing", () => {
    expect(() => show(id, { d: [null, {}], pain: [null], m: { 1: [] }, v: [[]], hist: {} } as never)).not.toThrow();
  });
});

describe("check-in", () => {
  it("logs spoons, symptoms and mood", async () => {
    show("checkin");
    const spoons = screen.getByText("Spoons available today").closest("section")!;
    fireEvent.click(within(spoons).getByRole("button", { name: "5" }));
    fireEvent.click(within(screen.getByText("Pain").parentElement!).getByRole("button", { name: "7" }));
    fireEvent.click(screen.getByRole("button", { name: "Bright" }));
    await flush();
    expect(lastSaved()).toMatchObject({ spoons: 5, pain: 7, mood: "Bright" });
  });
});

describe("pain and flare diary", () => {
  it("builds the summary as you fill it in", async () => {
    show("flare");
    fireEvent.change(screen.getByLabelText("Rating 0–10"), { target: { value: "7" } });
    fireEvent.change(screen.getByLabelText("Location"), { target: { value: "Shoulders" } });
    const nausea = screen.getByText("Nausea").parentElement!;
    fireEvent.click(within(nausea).getByRole("button", { name: "Yes" }));
    fireEvent.click(screen.getByRole("button", { name: "Weather change" }));
    fireEvent.click(screen.getByLabelText("Unable to do household work"));
    const summary = screen.getByText("Summary").closest("aside")!;
    expect(summary).toHaveTextContent("rating 7, Shoulders");
    expect(summary).toHaveTextContent("Nausea");
    expect(summary).toHaveTextContent("Weather change");
    expect(summary).toHaveTextContent("Unable to do household work");
    await flush();
    expect(lastSaved()).toMatchObject({ sy: { nausea: "Yes" }, trig: ["Weather change"], dis: { house: true } });
  });

  it("toggles triggers off again", async () => {
    show("flare", { ...TRACKERS.flare.init(), trig: ["Stress"] });
    fireEvent.click(screen.getByRole("button", { name: "Stress" }));
    await flush();
    expect(lastSaved().trig).toEqual([]);
  });
});

describe("food and vitals", () => {
  it("totals nutrients and counts water cups", async () => {
    show("food");
    const cal = screen.getAllByLabelText("Calories");
    fireEvent.change(cal[0], { target: { value: "300" } });
    fireEvent.change(cal[1], { target: { value: "450" } });
    fireEvent.click(screen.getByRole("button", { name: "3 cups" }));
    expect(screen.getByText("Total calories").nextSibling).toHaveTextContent("750");
    expect(screen.getByText("Total calories").closest(".lcs")).toHaveTextContent("3 cups");
    fireEvent.click(screen.getByRole("button", { name: "3 cups" }));
    await flush();
    expect(lastSaved().water).toBe(2);
  });
});

describe("envelope log", () => {
  it("counts times activity went over energy", () => {
    const d = TRACKERS.envelope.init().d;
    d[0][0] = { e: 4, a: 6, s: 5 };
    d[0][1] = { e: 5, a: 5, s: 5 };
    d[1][2] = { e: 3, a: 7, s: 8 };
    show("envelope", { d });
    expect(screen.getByText("Times activity exceeded energy").nextSibling).toHaveTextContent("2");
    expect(screen.getByText("Avg energy").nextSibling).toHaveTextContent("4");
    expect(screen.getAllByRole("row")).toHaveLength(22); // header + 21 slots
  });
});

describe("symptom log", () => {
  it("colours cells by severity", () => {
    show("symptoms");
    const cell = screen.getByLabelText("Pain Mon");
    fireEvent.change(cell, { target: { value: "9" } });
    expect(cell.getAttribute("style")).toMatch(/color-mix/);
    expect(cell).toHaveStyle({ color: "rgb(255, 255, 255)" });
  });
  it("lets you name your own symptoms", async () => {
    show("symptoms");
    fireEvent.change(screen.getAllByPlaceholderText("Your own symptom")[0], { target: { value: "Restless legs" } });
    await flush();
    expect(lastSaved().custom).toEqual(["Restless legs", "", ""]);
  });
});

describe("mood chart", () => {
  it("shows every day of the month and only weighs on the 14th and 28th", () => {
    show("mood");
    expect(screen.getAllByLabelText(/^Day \d+ hours slept$/)).toHaveLength(31);
    expect(screen.getAllByLabelText(/^Day \d+ weight$/).map((e) => e.getAttribute("aria-label"))).toEqual(["Day 14 weight", "Day 28 weight"]);
  });
  it("keeps at most a high and a low per day", async () => {
    show("mood");
    for (const l of ["3", "-2", "1"]) fireEvent.click(screen.getByLabelText(`Day 1 mood ${l}`));
    expect(screen.getByLabelText("Day 1 mood 3")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByLabelText("Day 1 mood -2")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Day 1 mood 1")).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByLabelText("Took medication 1 on day 5"));
    fireEvent.change(screen.getByLabelText("Day 5 alcohol or drugs"), { target: { value: "A" } });
    await flush();
    const saved = lastSaved() as { m: Record<string, number[]>; meds: { d: Record<number, boolean> }[]; d: Record<string, { ad: string }> };
    expect(saved.m[1]).toEqual([-2, 1]);
    expect(saved.meds[0].d[5]).toBe(true);
    expect(saved.d[5].ad).toBe("A");
  });
});

describe("rating scale", () => {
  it("records today's level in the history", async () => {
    show("rating", { hist: { "2026-12-01": 30 } });
    fireEvent.click(screen.getByRole("button", { name: /^40 Able to leave house every day/ }));
    expect(screen.getByRole("button", { name: /^40/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Dec 13").parentElement).toHaveTextContent("40");
    await flush();
    expect(lastSaved()).toEqual({ hist: { "2026-12-01": 30, "2026-12-13": 40 }, cur: 40 });
  });
  it("lists all eleven levels", () => {
    show("rating");
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(11);
  });
});

describe("pacing plan", () => {
  it("energy envelope shows the current rating and saves fields", async () => {
    show("envprofile");
    expect(screen.getByText("CFS/FM rating").parentElement).toHaveTextContent("40");
    fireEvent.change(screen.getByLabelText("Housework"), { target: { value: "20 minutes" } });
    await flush();
    expect(lastSaved()).toEqual({ act: { house: "20 minutes" } });
  });
  it("targets record confidence and results", async () => {
    show("targets");
    fireEvent.change(screen.getByLabelText("What"), { target: { value: "Walk" } });
    fireEvent.click(within(screen.getByText("Confidence level").parentElement!).getByRole("button", { name: "7" }));
    fireEvent.change(screen.getAllByLabelText("Comments")[0], { target: { value: "Did it" } });
    await flush();
    expect(lastSaved()).toMatchObject({ what: "Walk", conf: 7, res: [{ c: "Did it" }, {}, {}, {}, {}] });
  });
  it("special event worksheet keeps before, during and after lists", async () => {
    show("special");
    fireEvent.change(screen.getByLabelText("Event"), { target: { value: "Family dinner" } });
    const before = screen.getByText("Actions before").closest("section")!;
    fireEvent.change(within(before).getAllByRole("textbox")[0], { target: { value: "Rest all afternoon" } });
    await flush();
    expect(lastSaved()).toMatchObject({ event: "Family dinner", before: ["Rest all afternoon", ""] });
  });
  it("weekly schedule has 21 slots", () => {
    show("weekly");
    expect(screen.getAllByRole("textbox")).toHaveLength(21);
  });
});
