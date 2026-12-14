// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { actions } from "../helpers/component-mocks";
import { ComposeBar, ComposeButton } from "@/components/composer";
import { ShareSummary } from "@/components/share";
import { PostCard } from "@/components/post-card";
import { ConfirmSubmit } from "@/components/confirm";
import { CopyButton } from "@/components/copy";
import { BarChart, LineChart } from "@/components/charts";
import { SummaryCard } from "@/components/card";
import { Avatar, initials } from "@/components/avatar";
import { QuickSpoons } from "@/app/(app)/home/spoons";
import type { PostRow } from "@/lib/types";

const groups = [{ id: "g1", name: "Sleep & rest" }];

describe("composer", () => {
  beforeEach(() => actions.createPost.mockReset().mockResolvedValue({ ok: true }));

  it("opens, posts with the chosen audience, and closes", async () => {
    const user = userEvent.setup();
    render(<ComposeButton groups={groups} defaultAudience="followers" />);
    const dialog = screen.getByRole("dialog", { hidden: true });
    expect(dialog).not.toHaveAttribute("open");
    await user.click(screen.getByRole("button", { name: "New post" }));
    expect(dialog).toHaveAttribute("open");
    expect(screen.getByLabelText("Who can see it")).toHaveValue("followers");
    await user.type(screen.getByPlaceholderText(/How are you doing today/), "Low spoon day");
    await user.selectOptions(screen.getByLabelText("Post to"), "g1");
    await user.type(screen.getByLabelText(/Content note/), "flare");
    await user.click(screen.getByRole("button", { name: "Post" }));
    await waitFor(() => expect(actions.createPost).toHaveBeenCalled());
    const fd = actions.createPost.mock.calls[0][1] as FormData;
    expect(Object.fromEntries(fd)).toMatchObject({ body: "Low spoon day", group_id: "g1", audience: "followers", content_note: "flare" });
    await waitFor(() => expect(dialog).not.toHaveAttribute("open"));
  });

  it("keeps the dialog open and shows the error when posting fails", async () => {
    actions.createPost.mockResolvedValue({ error: "Join the group to post there." });
    const user = userEvent.setup();
    render(<ComposeButton groups={groups} defaultAudience="everyone" />);
    await user.click(screen.getByRole("button", { name: "New post" }));
    await user.type(screen.getByPlaceholderText(/How are you doing today/), "hello");
    await user.click(screen.getByRole("button", { name: "Post" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Join the group");
    expect(screen.getByRole("dialog")).toHaveAttribute("open");
  });

  it("cancel closes without posting", async () => {
    const user = userEvent.setup();
    render(<ComposeBar groups={groups} defaultAudience="everyone" initials="ST" hue={200} />);
    await user.click(screen.getByRole("button", { name: /Share how you're doing/ }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("dialog", { hidden: true })).not.toHaveAttribute("open");
    expect(actions.createPost).not.toHaveBeenCalled();
  });

  it("shares a log summary rebuilt on the server", async () => {
    const user = userEvent.setup();
    render(<ShareSummary tracker="checkin" periodKey="2026-12-13" groups={groups} defaultAudience="everyone" canShare />);
    await user.click(screen.getByRole("button", { name: /Share summary/ }));
    expect(await screen.findByText("Daily check-in · Dec 13")).toBeInTheDocument();
    const form = screen.getByRole("dialog").querySelector("form")!;
    expect(within(form).getByDisplayValue("checkin")).toHaveAttribute("name", "share_tracker");
    expect(within(form).getByDisplayValue("2026-12-13")).toHaveAttribute("name", "share_key");
  });

  it("warns when sharing is switched off", async () => {
    const user = userEvent.setup();
    render(<ShareSummary tracker="checkin" periodKey="2026-12-13" groups={groups} defaultAudience="everyone" canShare={false} />);
    await user.click(screen.getByRole("button", { name: /Share summary/ }));
    expect(await screen.findByText(/Sharing summaries is off/)).toBeInTheDocument();
  });
});

const author = { id: "u2", handle: "maya", name: "Maya Reyes", hue: 20 };
const post = (o: Partial<PostRow> = {}): PostRow => ({
  id: "p1", author_id: "u2", group_id: null, body: "Rough flare today.", audience: "everyone", content_note: null, card: null,
  created_at: new Date(Date.now() - 3600e3).toISOString(), hidden: false, flagged: false, author, group: null,
  reactions: [{ user_id: "u1", kind: "hug" }, { user_id: "u3", kind: "hug" }, { user_id: "u3", kind: "spoon" }],
  comments: [], ...o,
});

describe("post card", () => {
  it("shows author, time, reactions and which ones are mine", () => {
    render(<PostCard p={post()} me="u1" />);
    for (const a of screen.getAllByRole("link", { name: "Maya Reyes" })) expect(a).toHaveAttribute("href", "/u/maya");
    expect(screen.getByText(/@maya · 1h/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Gentle hug · 2/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Sending spoons · 1/ })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: /^Me too$/ })).toBeInTheDocument();
  });

  it("offers report on others' posts and delete on mine", () => {
    const { rerender } = render(<PostCard p={post()} me="u1" />);
    expect(screen.getByLabelText("Report post")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
    rerender(<PostCard p={post({ author_id: "u1" })} me="u1" />);
    expect(screen.queryByLabelText("Report post")).toBeNull();
    expect(screen.getByRole("button", { name: /Delete/ })).toBeInTheDocument();
  });

  it("hides the body behind a content note", () => {
    render(<PostCard p={post({ content_note: "flare" })} me="u1" />);
    const details = screen.getByText(/Content note: flare/).closest("details")!;
    expect(details).not.toHaveAttribute("open");
    expect(within(details).getByText("Rough flare today.")).toBeInTheDocument();
  });

  it("labels audience and held posts, and turns off replies on private posts", () => {
    const { rerender } = render(<PostCard p={post({ audience: "followers" })} me="u1" />);
    expect(screen.getByText(/· followers/)).toBeInTheDocument();
    rerender(<PostCard p={post({ audience: "private", hidden: true, author_id: "u1" })} me="u1" />);
    expect(screen.getByText(/only you · held for review/)).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Write a kind reply")).toBeNull();
  });

  it("shows the shared summary card and the group", () => {
    render(<PostCard p={post({ card: { title: "Envelope log", stats: [["Energy", "4.6"]] }, group: { slug: "pacing", name: "Pacing" } })} me="u1" />);
    expect(screen.getByText("Envelope log")).toBeInTheDocument();
    expect(screen.getByText("4.6")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pacing" })).toHaveAttribute("href", "/groups/pacing");
  });

  it("opens short reply threads and collapses long posts in low-energy mode", () => {
    const comments = [{ id: "c1", body: "Sending love", created_at: new Date().toISOString(), author_id: "u3", author: { id: "u3", handle: "rosa", name: "Rosa", hue: 1 } }];
    render(<PostCard p={post({ comments, body: "x".repeat(400) })} me="u1" low />);
    expect(screen.getByText("Sending love").closest("details")).toHaveAttribute("open");
    expect(screen.getByText(/Read more/)).toBeInTheDocument();
  });
});

describe("small components", () => {
  it("quick spoons logs a tap", async () => {
    actions.quickSpoons.mockClear();
    render(<QuickSpoons value={4} />);
    expect(screen.getByRole("button", { name: "4" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "9" }));
    await waitFor(() => expect(actions.quickSpoons).toHaveBeenCalledWith(9));
    expect(screen.getAllByRole("button")).toHaveLength(13);
  });

  it("confirm buttons need a second tap", () => {
    const onSubmit = vi.fn((e: Event) => e.preventDefault());
    render(<form onSubmit={onSubmit as never}><ConfirmSubmit confirm="Tap again to delete">Delete</ConfirmSubmit></form>);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(onSubmit).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Tap again to delete" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("copy button writes to the clipboard", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    render(<CopyButton text="summary" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith("summary");
  });

  it("charts draw lines with labels and colour low-spoon days", () => {
    const { container, rerender } = render(<LineChart labels={["a", "b", "c"]} series={[{ label: "Pain", color: "#d9512f", values: [3, null, 5] }]} />);
    expect(container.querySelector("path")!.getAttribute("d")).toMatch(/^M.*M/); // gap starts a new segment
    expect(screen.getByText("Pain")).toBeInTheDocument();
    rerender(<BarChart labels={["a", "b", "c"]} values={[2, null, 8]} />);
    const bars = container.querySelectorAll("rect");
    expect(bars).toHaveLength(2);
    expect(bars[0]).toHaveAttribute("fill", "#d9512f");
    expect(bars[1]).toHaveAttribute("fill", "#5a3283");
  });

  it("summary cards and avatars", () => {
    render(<><SummaryCard card={{ title: "Check-in", stats: [["Spoons", "5"]] }} /><Avatar u={author} /></>);
    expect(screen.getByText("Spoons").nextSibling).toHaveTextContent("5");
    expect(screen.getByRole("link", { name: "Maya Reyes" })).toHaveTextContent("MR");
    expect(initials("rosa  maría martín")).toBe("RM");
  });
});
