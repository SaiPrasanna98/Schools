"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type Row = { schoolId: string; name: string; label: string; applicationUrl: string | null; portal: string | null };

export default function DeadlinesPage() {
  const data = useQuery({ queryKey: ["deadlines"], queryFn: () => api<{ deadlines: Row[] }>("/api/deadlines") });
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Upcoming deadlines</h1>
      <p className="mt-1 text-sm text-slate-600">
        Public page — no sign-in required. Only Fall 2027 dates verified on a boarding school&apos;s own page.
      </p>
      <div className="mt-4 grid gap-3">
        {data.data?.deadlines.map((row) => (
          <Card key={row.schoolId} className="flex flex-wrap justify-between gap-2">
            <div>
              <Link className="font-semibold" href={`/schools/${row.schoolId}`}>
                {row.name}
              </Link>
              <p className="text-sm">{row.portal || "School site"}</p>
            </div>
            <p>{row.label}</p>
          </Card>
        ))}
      </div>
    </main>
  );
}
