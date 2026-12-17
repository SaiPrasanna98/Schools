"use client";

import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

export default function JobsPage() {
  const runs = useQuery({ queryKey: ["jobs"], queryFn: () => api<{ runs: { id: number; jobKey: string; status: string; detail: string }[] }>("/api/admin/jobs"), retry: false });
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Background jobs</h1>
      <div className="mt-4 grid gap-2">
        {runs.data?.runs.map((row) => (
          <Card key={row.id}>
            <p className="font-semibold">{row.jobKey}</p>
            <p className="text-sm">
              {row.status}: {row.detail}
            </p>
          </Card>
        ))}
      </div>
    </main>
  );
}
