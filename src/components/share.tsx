"use client";
import { useState } from "react";
import { summaryCard } from "@/app/actions/trackers";
import { Composer } from "@/components/composer";
import { Icon } from "@/components/icon";
import type { Card } from "@/lib/types";

export function ShareSummary({ tracker, periodKey, groups, defaultAudience, canShare }: {
  tracker: string; periodKey: string; groups: { id: string; name: string }[]; defaultAudience: string; canShare: boolean;
}) {
  const [card, setCard] = useState<Card | null>(null);
  return (
    <Composer groups={groups} defaultAudience={defaultAudience} canShare={canShare} share={{ tracker, key: periodKey, card }}
      trigger={(open) => (
        <button type="button" className="btn plum sm" onClick={async () => { setCard(await summaryCard(tracker, periodKey)); open(); }}>
          <Icon name="share" size={16} /> Share summary
        </button>
      )} />
  );
}
