"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type ResultRow = {
  schoolId: string;
  schoolName: string;
  status: string;
  reason: string;
};

const LABELS: Record<string, string> = {
  meets: "Meets published rules",
  can_finish: "You can still finish this",
  does_not_meet: "Does not meet",
  not_enough: "Not enough published information",
};

export default function ResultsPage() {
  const results = useQuery({
    queryKey: ["results"],
    queryFn: () => api<{ summary: Record<string, number> | null; results: ResultRow[] }>("/api/checks/latest"),
  });
  const rows = results.data?.results ?? [];
const ORDER = ["meets", "can_finish", "does_not_meet", "not_enough"];
  const ordered = [...rows].sort(
    (a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || a.schoolName.localeCompare(b.schoolName),
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Results</h1>
      {results.data?.summary ? (
        <p className="mt-2 text-sm text-slate-700">
          Meets {results.data.summary.meets}. Can finish {results.data.summary.can_finish}. Does not meet{" "}
          {results.data.summary.does_not_meet}. Not enough {results.data.summary.not_enough}.
        </p>
      ) : (
        <p className="mt-2 text-sm">
          No check yet. <Link href="/check">Run one</Link>.
        </p>
      )}
      <div className="mt-4 grid gap-3">
        {ordered.map((row) => (
          <Card key={row.schoolId}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <Link className="font-semibold" href={`/schools/${row.schoolId}`}>
                {row.schoolName}
              </Link>
              <Badge>{LABELS[row.status] ?? row.status}</Badge>
            </div>
            <p className="mt-2 text-sm text-slate-700">{row.reason}</p>
          </Card>
        ))}
      </div>
    </main>
  );
}
