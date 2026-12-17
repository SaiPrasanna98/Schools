"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

type NamedProfile = {
  id: number;
  displayName: string;
  payload: Record<string, unknown>;
  isActive?: boolean;
};

export default function ProfilesPage() {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const active = useQuery({
    queryKey: ["profile"],
    queryFn: () => api<{ enteringGrade?: string; usState?: string; gpa?: string; gender?: string }>("/api/profile"),
  });
  const profiles = useQuery({
    queryKey: ["profiles"],
    queryFn: () => api<{ profiles: NamedProfile[] }>("/api/profiles"),
  });
  const create = useMutation({
    mutationFn: (display_name: string) =>
      api("/api/profiles", {
        method: "POST",
        body: JSON.stringify({
          display_name,
          payload: {
            enteringGrade: active.data?.enteringGrade,
            usState: active.data?.usState,
            gender: active.data?.gender,
            gpa: active.data?.gpa,
          },
        }),
      }),
    onSuccess: () => {
      setName("");
      client.invalidateQueries({ queryKey: ["profiles"] });
    },
  });
  const activate = useMutation({
    mutationFn: (id: number) => api(`/api/profiles/${id}/activate`, { method: "POST", body: "{}" }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["profiles"] });
      client.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  function onCreate(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
    create.mutate(name.trim());
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <p className="bc-kicker">Family</p>
      <h1 className="mt-2 font-display text-3xl font-semibold">Student profiles</h1>
      <p className="mt-2 text-sm text-slate-600">
        One login can hold siblings. Use the <strong>Student</strong> switcher in the top nav on every page, or switch here.
      </p>

      <Card className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active now (also in top nav)</p>
        <p className="mt-1 text-lg font-semibold">Grade {active.data?.enteringGrade || "—"}</p>
        <p className="text-sm">State {active.data?.usState || "—"} · GPA {active.data?.gpa || "not entered"}</p>
        <Link className="mt-3 inline-block text-sm font-semibold underline" href="/check">
          Edit on eligibility form
        </Link>
      </Card>

      <section className="mt-6">
        <h2 className="font-display text-xl font-semibold">Sibling profiles</h2>
        <form className="mt-3 flex flex-wrap gap-2" onSubmit={onCreate}>
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Alex (9th)" />
          <Button type="submit" disabled={create.isPending}>
            Add sibling profile
          </Button>
        </form>
        <div className="mt-4 grid gap-3">
          {(profiles.data?.profiles || []).length === 0 ? (
            <p className="text-sm text-slate-600">No named sibling profiles yet. Add one above.</p>
          ) : null}
          {(profiles.data?.profiles || []).map((profile) => (
            <Card key={profile.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{profile.displayName}</p>
                <p className="text-sm text-slate-600">
                  {profile.isActive ? "Active" : "Inactive"} · Grade {(profile.payload?.enteringGrade as string) || "—"}
                </p>
              </div>
              <Button
                type="button"
                variant={profile.isActive ? "outline" : "default"}
                disabled={activate.isPending || profile.isActive}
                onClick={() => activate.mutate(profile.id)}
              >
                {profile.isActive ? "In use" : "Switch to this student"}
              </Button>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
