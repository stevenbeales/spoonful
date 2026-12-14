// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { actions } from "../helpers/component-mocks";
import { Area, Check, Chips, List, Num, Rows, TrackerEditor, Txt } from "@/components/trackers/editor";

const wait = async (ms = 800) => { await act(async () => { vi.advanceTimersByTime(ms); }); };

describe("TrackerEditor autosave", () => {
  beforeEach(() => { vi.useFakeTimers(); actions.saveEntry.mockClear(); });
  afterEach(() => vi.useRealTimers());

  const ui = (initial = {}) => render(
    <TrackerEditor tracker="checkin" periodKey="2026-12-13" initial={initial}>
      <Num p="sleep" label="Hours slept" />
      <Txt p="note" label="Note" />
      <Chips p="quality" options={["Poor", "Good"]} />
    </TrackerEditor>,
  );

  it("shows existing values", () => {
    ui({ sleep: 7, note: "ok", quality: "Good" });
    expect(screen.getByLabelText("Hours slept")).toHaveValue(7);
    expect(screen.getByLabelText("Note")).toHaveValue("ok");
    expect(screen.getByRole("button", { name: "Good" })).toHaveAttribute("aria-pressed", "true");
  });

  it("debounces several edits into one save of the whole record", async () => {
    ui({ quality: "Poor" });
    fireEvent.change(screen.getByLabelText("Hours slept"), { target: { value: "6.5" } });
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "slept badly" } });
    expect(screen.getByRole("status")).toHaveTextContent("Saving…");
    await wait(300);
    expect(actions.saveEntry).not.toHaveBeenCalled();
    await wait();
    expect(actions.saveEntry).toHaveBeenCalledTimes(1);
    expect(actions.saveEntry).toHaveBeenCalledWith("checkin", "2026-12-13", { quality: "Poor", sleep: 6.5, note: "slept badly" });
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
  });

  it("stores blank numbers as empty, not zero", async () => {
    ui({ sleep: 7 });
    fireEvent.change(screen.getByLabelText("Hours slept"), { target: { value: "" } });
    await wait();
    expect(actions.saveEntry).toHaveBeenLastCalledWith("checkin", "2026-12-13", { sleep: "" });
  });

  it("chips toggle off when tapped twice", async () => {
    ui();
    const good = screen.getByRole("button", { name: "Good" });
    fireEvent.click(good);
    expect(good).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(good);
    expect(good).toHaveAttribute("aria-pressed", "false");
    await wait();
    expect(actions.saveEntry).toHaveBeenLastCalledWith("checkin", "2026-12-13", { quality: "" });
  });

  it("shows the server's error message", async () => {
    actions.saveEntry.mockResolvedValueOnce({ ok: false, error: "Turn on health logging in Account to save entries." } as never);
    ui();
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "x" } });
    await wait();
    expect(screen.getByRole("status")).toHaveTextContent("Turn on health logging");
  });

  it("saves pending edits when the page is left", async () => {
    const { unmount } = ui();
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "leaving" } });
    unmount();
    expect(actions.saveEntry).toHaveBeenCalledWith("checkin", "2026-12-13", { note: "leaving" });
  });
});

describe("list and row fields", () => {
  beforeEach(() => { vi.useFakeTimers(); actions.saveEntry.mockClear(); });
  afterEach(() => vi.useRealTimers());

  it("adds and removes list items", async () => {
    render(<TrackerEditor tracker="relapse" periodKey="main" initial={{ tr: ["Too many errands"] }}><List p="tr" ph="Trigger" /></TrackerEditor>);
    fireEvent.click(screen.getByRole("button", { name: "+ Add" }));
    fireEvent.change(screen.getByLabelText("Item 2"), { target: { value: "Skipping lunch" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Remove" })[0]);
    await wait();
    expect(actions.saveEntry).toHaveBeenLastCalledWith("relapse", "main", { tr: ["Skipping lunch"] });
  });

  it("adds table rows and edits cells", async () => {
    render(<TrackerEditor tracker="flare" periodKey="2026-12-13" initial={{}}><Rows p="pain" cols={[["time", "Time"], ["rating", "Rating", "n"]]} add="Add reading" /></TrackerEditor>);
    fireEvent.click(screen.getByRole("button", { name: "+ Add reading" }));
    fireEvent.change(screen.getByLabelText("Rating"), { target: { value: "7" } });
    await wait();
    expect(actions.saveEntry).toHaveBeenLastCalledWith("flare", "2026-12-13", { pain: [{ rating: 7 }] });
  });

  it("checkboxes and text areas write booleans and text", async () => {
    render(<TrackerEditor tracker="flare" periodKey="2026-12-13" initial={{}}><Check p="dis.work" label="Work affected" /><Area p="notes" ph="Notes here" /></TrackerEditor>);
    fireEvent.click(screen.getByLabelText("Work affected"));
    fireEvent.change(screen.getByLabelText("Notes here"), { target: { value: "storm" } });
    await wait();
    expect(actions.saveEntry).toHaveBeenLastCalledWith("flare", "2026-12-13", { dis: { work: true }, notes: "storm" });
  });
});
