"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type StateRow = {
  state: string;
  stateName: string;
  count: number;
  verifiedDeadlineCount: number;
};

/** Approximate continental + AK/HI layout for a clickable state map (not GIS-accurate). */
const MAP_SLOTS: { state: string; x: number; y: number }[] = [
  { state: "WA", x: 1, y: 1 },
  { state: "OR", x: 1, y: 2 },
  { state: "CA", x: 1, y: 3 },
  { state: "NV", x: 2, y: 3 },
  { state: "ID", x: 2, y: 2 },
  { state: "MT", x: 3, y: 1 },
  { state: "WY", x: 3, y: 2 },
  { state: "UT", x: 3, y: 3 },
  { state: "AZ", x: 3, y: 4 },
  { state: "CO", x: 4, y: 3 },
  { state: "NM", x: 4, y: 4 },
  { state: "ND", x: 4, y: 1 },
  { state: "SD", x: 4, y: 2 },
  { state: "NE", x: 5, y: 2 },
  { state: "KS", x: 5, y: 3 },
  { state: "OK", x: 5, y: 4 },
  { state: "TX", x: 5, y: 5 },
  { state: "MN", x: 5, y: 1 },
  { state: "IA", x: 6, y: 2 },
  { state: "MO", x: 6, y: 3 },
  { state: "AR", x: 6, y: 4 },
  { state: "LA", x: 6, y: 5 },
  { state: "WI", x: 6, y: 1 },
  { state: "IL", x: 7, y: 2 },
  { state: "IN", x: 8, y: 2 },
  { state: "KY", x: 8, y: 3 },
  { state: "TN", x: 8, y: 4 },
  { state: "MS", x: 7, y: 4 },
  { state: "AL", x: 8, y: 5 },
  { state: "MI", x: 8, y: 1 },
  { state: "OH", x: 9, y: 2 },
  { state: "WV", x: 9, y: 3 },
  { state: "VA", x: 10, y: 3 },
  { state: "NC", x: 10, y: 4 },
  { state: "SC", x: 10, y: 5 },
  { state: "GA", x: 9, y: 5 },
  { state: "FL", x: 10, y: 6 },
  { state: "PA", x: 10, y: 2 },
  { state: "NY", x: 11, y: 1 },
  { state: "VT", x: 12, y: 1 },
  { state: "NH", x: 13, y: 1 },
  { state: "ME", x: 14, y: 1 },
  { state: "MA", x: 13, y: 2 },
  { state: "RI", x: 14, y: 2 },
  { state: "CT", x: 12, y: 2 },
  { state: "NJ", x: 11, y: 2 },
  { state: "DE", x: 11, y: 3 },
  { state: "MD", x: 11, y: 3.5 },
  { state: "AK", x: 1, y: 6 },
  { state: "HI", x: 2, y: 6 },
];

export default function StatesPage() {
  const states = useQuery({
    queryKey: ["schools-by-state"],
    queryFn: () => api<{ count: number; states: StateRow[] }>("/api/schools/by-state"),
  });
  const byCode = new Map((states.data?.states || []).map((row) => [row.state, row]));
  const maxCount = Math.max(1, ...(states.data?.states || []).map((row) => row.count));

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <p className="bc-kicker">Map view</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-950">Boarding schools by state</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-800/80">
        Click a state on the map or in the list to open Discover filtered to that state (boarding schools only).
      </p>
      <p className="mt-3 text-sm font-medium">
        {states.isError ? "Could not load state directory." : states.data ? `${states.data.count} states / territories` : "Loading states"}
      </p>

      <Card className="mt-6 overflow-x-auto">
        <p className="text-xs font-semibold uppercase tracking-wide text-board-700">United States · school density</p>
        <div
          className="mt-4 grid gap-1"
          style={{
            gridTemplateColumns: "repeat(14, minmax(2.5rem, 1fr))",
            gridTemplateRows: "repeat(6, minmax(2.5rem, auto))",
          }}
        >
          {MAP_SLOTS.map((slot) => {
            const row = byCode.get(slot.state);
            const count = row?.count || 0;
            const intensity = count ? 0.18 + (count / maxCount) * 0.82 : 0;
            return (
              <Link
                key={slot.state}
                href={count ? `/schools?state=${encodeURIComponent(slot.state)}` : "/schools"}
                title={row ? `${row.stateName}: ${count} schools` : `${slot.state}: none in catalog`}
                className="flex min-h-10 flex-col items-center justify-center rounded-md border text-center text-xs font-semibold transition hover:ring-2 hover:ring-board-600/40"
                style={{
                  gridColumn: Math.round(slot.x),
                  gridRow: Math.ceil(slot.y),
                  backgroundColor: count ? `rgba(47, 111, 143, ${intensity})` : "rgb(243, 246, 248)",
                  color: intensity > 0.55 ? "white" : "#1c2740",
                  borderColor: count ? "rgba(36, 90, 116, 0.35)" : "rgb(201, 215, 226)",
                }}
              >
                <span>{slot.state}</span>
                <span className="text-[10px] font-medium opacity-90">{count || "—"}</span>
              </Link>
            );
          })}
        </div>
      </Card>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {(states.data?.states || []).map((row) => (
          <Link key={row.state} href={`/schools?state=${encodeURIComponent(row.state)}`}>
            <Card className="h-full transition hover:border-board-600/40 hover:bg-board-50/50">
              <p className="text-xs font-semibold uppercase tracking-wide text-board-700">{row.state}</p>
              <p className="mt-1 font-display text-lg font-semibold text-ink-950">{row.stateName || row.state}</p>
              <p className="mt-2 text-sm text-ink-800/70">
                {row.count} schools
                {row.verifiedDeadlineCount ? ` · ${row.verifiedDeadlineCount} verified dates` : ""}
              </p>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}
