"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api";

export default function AdminSchoolsPage() {
  const schools = useQuery({
    queryKey: ["admin-schools"],
    queryFn: () => api<{ count: number; schools: { id: string; name: string; state: string; verified: boolean }[] }>("/api/schools?sort=name"),
    retry: false,
  });
  const health = useQuery({
    queryKey: ["admin-health"],
    queryFn: () => api<{ status: string }>("/api/admin/health"),
    retry: false,
  });
  const denied = health.error instanceof ApiError && health.error.status === 403;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-semibold">School management</h1>
      {denied ? <p className="mt-3 text-sm">Admin role required.</p> : null}
      <p className="mt-2 text-sm text-slate-600">{schools.data ? `${schools.data.count} schools in the database` : "Loading"}</p>
      <div className="mt-4 grid gap-2">
        {(schools.data?.schools || []).slice(0, 40).map((school) => (
          <Card key={school.id} className="flex justify-between gap-2 text-sm">
            <Link href={`/schools/${school.id}`}>{school.name}</Link>
            <span>
              {school.state} · {school.verified ? "verified date" : "unverified"}
            </span>
          </Card>
        ))}
      </div>
      <Link href="/admin" className="mt-4 inline-block text-sm underline">
        Back to admin
      </Link>
    </main>
  );
}
