"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type Row = { schoolId: string; name: string; deadline: string; label: string; applicationUrl: string | null };

export default function CalendarPage() {
  const data = useQuery({ queryKey: ["deadlines"], queryFn: () => api<{ deadlines: Row[] }>("/api/deadlines") });
  const byMonth = useMemo(() => {
    const groups: Record<string, Row[]> = {};
    for (const row of data.data?.deadlines || []) {
      const key = row.deadline.slice(0, 7);
      groups[key] = groups[key] || [];
      groups[key].push(row);
    }
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  }, [data.data]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Deadline calendar</h1>
      <p className="mt-1 text-sm text-slate-600">Verified Fall 2027 application dates only, grouped by month.</p>
      <div className="mt-4 grid gap-4">
        {byMonth.length === 0 ? <p className="text-sm">No verified upcoming deadlines.</p> : null}
        {byMonth.map(([month, rows]) => (
          <Card key={month}>
            <h2 className="font-semibold">{month}</h2>
            <ul className="mt-2 space-y-2 text-sm">
              {rows.map((row) => (
                <li key={row.schoolId} className="flex flex-wrap items-center justify-between gap-2">
                  <Link href={`/schools/${row.schoolId}`}>{row.name}</Link>
                  <span>
                    {row.label}
                    {row.applicationUrl ? (
                      <>
                        {" · "}
                        <a className="underline" href={row.applicationUrl}>
                          Apply
                        </a>
                      </>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </main>
  );
}
