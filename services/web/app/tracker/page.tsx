"use client";

import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

const STATUSES = ["not_started", "in_progress", "submitted", "waitlisted", "accepted", "declined", "withdrawn"];
const NOTE_TAGS = ["tour visit", "too expensive", "strong fit", "backup", "need aid", "waiting on scores"];
const CHECK_ITEMS = ["SSAT/ISEE", "Transcript", "Recommendations", "Interview", "Application fee", "Parent statement"];

type SavedRow = { schoolId: string; status: string; notes: string };
type School = {
  id: string;
  name: string;
  applicationUrl: string | null;
  portal: string | null;
  dates: { applicationDeadline: string | null; verified: boolean };
  documents: string[];
  applicationFee: string | null;
  interviewRequired: boolean | null;
  testPolicy: Record<string, { mode: string }> | null;
};

function parseChecks(notes: string): Set<string> {
  const match = notes.match(/\[checks:([^\]]*)\]/);
  if (!match) return new Set();
  return new Set(match[1].split("|").map((item) => item.trim()).filter(Boolean));
}

function stripChecks(notes: string): string {
  return notes.replace(/\s*\[checks:[^\]]*\]\s*/g, " ").trim();
}

function withChecks(notes: string, checks: Set<string>): string {
  const base = stripChecks(notes);
  if (checks.size === 0) return base;
  const tag = `[checks:${[...checks].join("|")}]`;
  return base ? `${base} ${tag}` : tag;
}

export default function TrackerPage() {
  const client = useQueryClient();
  const saved = useQuery({ queryKey: ["saved"], queryFn: () => api<{ saved: SavedRow[] }>("/api/saved") });
  const schools = useQuery({
    queryKey: ["tracker-schools", saved.data?.saved.map((row) => row.schoolId).join(",")],
    enabled: (saved.data?.saved.length || 0) > 0,
    queryFn: async () => {
      const rows = await Promise.all(
        (saved.data?.saved || []).map(async (row) => {
          const school = await api<School>(`/api/schools/${row.schoolId}`);
          return { ...row, school };
        }),
      );
      return rows;
    },
  });
  const update = useMutation({
    mutationFn: (body: { school_id: string; status: string; notes: string }) =>
      api("/api/saved", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["saved"] });
      client.invalidateQueries({ queryKey: ["tracker-schools"] });
    },
  });

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <p className="bc-kicker">Shortlist</p>
      <h1 className="mt-2 font-display text-3xl font-semibold">Application tracker</h1>
      <p className="mt-1 text-sm text-slate-600">
        Save schools, add notes (campus visit, too expensive), and tick a checklist. BoardCheck does not submit applications.
      </p>
      <div className="mt-4 grid gap-3">
        {(schools.data || []).length === 0 ? (
          <Card>
            <p className="text-sm">No saved schools yet.</p>
            <Link href="/schools" className="mt-2 inline-block text-sm underline">
              Discover schools and tap Save to tracker
            </Link>
          </Card>
        ) : null}
        {schools.data?.map((row) => {
          const checks = parseChecks(row.notes || "");
          const noteText = stripChecks(row.notes || "");
          return (
            <Card key={row.schoolId}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-[16rem] flex-1">
                  <Link className="text-lg font-semibold" href={`/schools/${row.schoolId}`}>
                    {row.school.name}
                  </Link>
                  <p className="text-sm text-slate-600">
                    Deadline:{" "}
                    {row.school.dates.verified && row.school.dates.applicationDeadline
                      ? row.school.dates.applicationDeadline
                      : "Not verified yet"}
                  </p>
                  <p className="text-sm text-slate-600">Portal: {row.school.portal || "School site"}</p>
                  <label className="mt-3 block text-xs font-semibold uppercase tracking-wide text-slate-500">Notes</label>
                  <Input
                    className="mt-1"
                    defaultValue={noteText}
                    placeholder="campus visit, too expensive, backup…"
                    onBlur={(event) =>
                      update.mutate({
                        school_id: row.schoolId,
                        status: row.status,
                        notes: withChecks(event.target.value, checks),
                      })
                    }
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    {NOTE_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        className="rounded-md border border-board-200 px-2 py-1 text-xs hover:bg-board-50"
                        onClick={() => {
                          const next = noteText.includes(tag) ? noteText : `${noteText} ${tag}`.trim();
                          update.mutate({ school_id: row.schoolId, status: row.status, notes: withChecks(next, checks) });
                        }}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Checklist</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {CHECK_ITEMS.map((item) => (
                      <label key={item} className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={checks.has(item)}
                          onChange={(event) => {
                            const next = new Set(checks);
                            if (event.target.checked) next.add(item);
                            else next.delete(item);
                            update.mutate({
                              school_id: row.schoolId,
                              status: row.status,
                              notes: withChecks(noteText, next),
                            });
                          }}
                        />
                        {item}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="grid gap-2">
                  <select
                    className="min-h-11 rounded-xl border border-stone-300 px-3"
                    value={row.status}
                    onChange={(event) =>
                      update.mutate({ school_id: row.schoolId, status: event.target.value, notes: row.notes || "" })
                    }
                  >
                    {STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                  {row.school.applicationUrl ? (
                    <a href={row.school.applicationUrl}>
                      <Button type="button">Open official application</Button>
                    </a>
                  ) : null}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </main>
  );
}
