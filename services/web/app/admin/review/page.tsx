"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type Candidate = { id: number; schoolId: string; field: string; proposedValue: string; sourceUrl: string | null };

export default function ReviewPage() {
  const client = useQueryClient();
  const list = useQuery({ queryKey: ["candidates"], queryFn: () => api<{ candidates: Candidate[] }>("/api/review/candidates"), retry: false });
  const act = useMutation({
    mutationFn: ({ id, action }: { id: number; action: "approve" | "reject" }) =>
      api(`/api/review/candidates/${id}/${action}`, { method: "POST" }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["candidates"] }),
  });
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Verification queue</h1>
      <p className="text-sm text-slate-600">A crawled date is not shown as verified until you approve it.</p>
      <div className="mt-4 grid gap-3">
        {list.data?.candidates.map((row) => (
          <Card key={row.id}>
            <p className="font-semibold">
              {row.schoolId} · {row.field}
            </p>
            <p>{row.proposedValue}</p>
            <div className="mt-2 flex gap-2">
              <Button type="button" onClick={() => act.mutate({ id: row.id, action: "approve" })}>
                Approve
              </Button>
              <Button variant="outline" type="button" onClick={() => act.mutate({ id: row.id, action: "reject" })}>
                Reject
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </main>
  );
}
