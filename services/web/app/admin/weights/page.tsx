"use client";

import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

export default function WeightsPage() {
  const weights = useQuery({
    queryKey: ["weights"],
    queryFn: () => api<{ weights: { key: string; weight: number; enabled: boolean }[] }>("/api/admin/weights"),
    retry: false,
  });
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Recommendation weights</h1>
      <div className="mt-4 grid gap-2">
        {weights.data?.weights.map((row) => (
          <Card key={row.key} className="flex justify-between">
            <span>{row.key}</span>
            <span>{row.weight}</span>
          </Card>
        ))}
      </div>
    </main>
  );
}
