"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api";

type Schedule = {
  key: string;
  label: string;
  trigger: string;
  intervalSeconds: number | null;
  enabled: boolean;
};

export default function SchedulesPage() {
  const client = useQueryClient();
  const schedules = useQuery({
    queryKey: ["schedules"],
    queryFn: () => api<{ schedules: Schedule[] }>("/api/admin/schedules"),
    retry: false,
  });
  const update = useMutation({
    mutationFn: (row: Schedule) =>
      api(`/api/admin/schedules/${row.key}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled: !row.enabled }),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["schedules"] }),
  });

  const denied = schedules.error instanceof ApiError && schedules.error.status === 403;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Job schedules</h1>
      <p className="mt-1 text-sm text-slate-600">Cadence is stored in the database. The one-minute dispatcher reads these rows.</p>
      {denied ? <p className="mt-4 text-sm">A family account cannot change schedules.</p> : null}
      <div className="mt-4 grid gap-3">
        {schedules.data?.schedules.map((row) => (
          <Card key={row.key} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{row.label}</p>
              <p className="text-sm text-slate-600">
                {row.trigger}
                {row.intervalSeconds ? ` · every ${row.intervalSeconds} seconds` : ""}
                {row.enabled ? "" : " · paused"}
              </p>
            </div>
            <Button variant="outline" type="button" onClick={() => update.mutate(row)}>
              {row.enabled ? "Pause" : "Enable"}
            </Button>
          </Card>
        ))}
      </div>
    </main>
  );
}
