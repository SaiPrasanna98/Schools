"use client";

import Link from "next/link";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api";

export default function AdminPage() {
  const health = useQuery({
    queryKey: ["admin-health"],
    queryFn: () => api<{ status: string }>("/api/admin/health"),
    retry: false,
  });
  const discover = useMutation({
    mutationFn: () => api<{ detail: string }>("/api/jobs/discover_schools", { method: "POST" }),
  });
  const denied = health.error instanceof ApiError && health.error.status === 403;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Administration</h1>
      {denied ? <p className="mt-4 text-sm">A family account cannot open admin tools.</p> : null}
      <div className="mt-4 grid gap-3">
        <Card>
          <p className="font-semibold">On-demand discovery</p>
          <p className="text-sm text-slate-600">
            Runs SearXNG (if SEARXNG_BASE_URL is set) plus NCES/Wikidata/Wikipedia. Existing schools stay if search is offline.
          </p>
          <Button className="mt-3" type="button" onClick={() => discover.mutate()} disabled={denied || discover.isPending}>
            Run discovery
          </Button>
          {discover.data ? <p className="mt-2 text-sm">{discover.data.detail}</p> : null}
        </Card>
        <Link href="/admin/schools">School management</Link>
        <Link href="/admin/users">Users and roles</Link>
        <Link href="/admin/schedules">Job schedules</Link>
        <Link href="/admin/jobs">Job runs</Link>
        <Link href="/admin/review">Verification queue</Link>
        <Link href="/admin/weights">Recommendation weights</Link>
      </div>
    </main>
  );
}
