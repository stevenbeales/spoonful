/* eslint-disable @typescript-eslint/no-unused-vars -- mock signatures mirror the real actions */
import { vi } from "vitest";
import React from "react";

export const actions = {
  saveEntry: vi.fn(async (..._a: unknown[]) => ({ ok: true as const })),
  quickSpoons: vi.fn(async (_n: number) => {}),
  summaryCard: vi.fn(async () => ({ title: "Daily check-in · Dec 13", stats: [["Spoons", "5"]] as [string, string][] })),
  createPost: vi.fn(async (..._a: unknown[]) => ({ ok: true }) as { ok?: boolean; error?: string }),
};

vi.mock("@/app/actions/trackers", () => ({
  saveEntry: (...a: unknown[]) => actions.saveEntry(...a),
  quickSpoons: (n: number) => actions.quickSpoons(n),
  summaryCard: () => actions.summaryCard(),
}));
vi.mock("@/app/actions/social", () => ({
  createPost: (...a: unknown[]) => actions.createPost(...a),
  toggleReaction: vi.fn(), addComment: vi.fn(), deletePost: vi.fn(), report: vi.fn(),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => React.createElement("a", { href, ...p }, children),
}));
