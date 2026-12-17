"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

type SchoolRow = {
  id: string;
  name: string;
  city: string;
  state: string;
  deadlineLabel: string;
  deadlineStatus: string;
  verified: boolean;
  genderPolicy?: string | null;
  boardingGrades?: string[] | null;
  kind?: string;
  tuitionText?: string | null;
};

function SchoolsPageInner() {
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const [state, setState] = useState("");
  const [grade, setGrade] = useState("");
  const [deadline, setDeadline] = useState("");
  const [hasTuition, setHasTuition] = useState("");
  const [maxBudget, setMaxBudget] = useState("");

  useEffect(() => {
    const fromUrl = (searchParams.get("state") || "").toUpperCase();
    if (fromUrl) setState(fromUrl);
  }, [searchParams]);

  const schools = useQuery({
    queryKey: ["schools", query, state, grade, deadline, hasTuition, maxBudget],
    queryFn: () =>
      api<{ count: number; schools: SchoolRow[] }>(
        `/api/schools?query=${encodeURIComponent(query)}&state=${encodeURIComponent(state)}&grade=${encodeURIComponent(grade)}&deadline=${encodeURIComponent(deadline)}&has_tuition=${encodeURIComponent(hasTuition)}&max_budget=${encodeURIComponent(maxBudget)}`,
      ),
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <p className="bc-kicker">US boarding catalog · Fall 2027</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink-950">Discover boarding schools</h1>
        <Link href="/states" className="text-sm font-semibold text-board-800 underline-offset-2 hover:underline">
          Map by state
        </Link>
      </div>
      <p className="mt-2 max-w-3xl text-sm text-ink-800/80 md:text-base">
        No sign-in required. US boarding schools for grades 6–PG — not colleges. Use tuition filters when published figures exist.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Input placeholder="Search Exeter" value={query} onChange={(event) => setQuery(event.target.value)} />
        <Input className="uppercase" placeholder="State" value={state} onChange={(event) => setState(event.target.value.toUpperCase())} />
        <select className="min-h-11 rounded-lg border border-board-200 bg-white px-3" value={grade} onChange={(event) => setGrade(event.target.value)}>
          <option value="">Any grade</option>
          {["6", "7", "8", "9", "10", "11", "12", "PG"].map((item) => (
            <option key={item} value={item}>
              Grade {item}
            </option>
          ))}
        </select>
        <select
          className="min-h-11 rounded-lg border border-board-200 bg-white px-3"
          value={deadline}
          onChange={(event) => setDeadline(event.target.value)}
        >
          <option value="">Any deadline</option>
          <option value="open">Still open</option>
          <option value="closing_soon">Closing soon</option>
          <option value="not_verified">Not verified yet</option>
        </select>
        <select
          className="min-h-11 rounded-lg border border-board-200 bg-white px-3"
          value={hasTuition}
          onChange={(event) => setHasTuition(event.target.value)}
        >
          <option value="">Any tuition info</option>
          <option value="1">Has published tuition text</option>
        </select>
        <Input
          type="number"
          min={0}
          step={1000}
          placeholder="Max budget $"
          value={maxBudget}
          onChange={(event) => setMaxBudget(event.target.value)}
          aria-label="Maximum annual tuition budget"
        />
      </div>
      <p className="mt-4 text-sm font-medium text-ink-800">
        {schools.isError
          ? "Could not load schools. Is the API running on port 8000?"
          : schools.data
            ? `${schools.data.count} boarding schools`
            : "Loading schools"}
      </p>
      {schools.isError ? <p className="mt-2 text-sm text-red-700">{(schools.error as Error).message}</p> : null}
      <div className="mt-4 grid gap-3">
        {schools.data?.schools.map((school) => (
          <Card key={school.id} className="hover:border-board-600/30">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link className="font-display text-lg font-semibold text-ink-950 hover:underline" href={`/schools/${school.id}`}>
                    {school.name}
                  </Link>
                  <Badge>Boarding · 6–PG</Badge>
                </div>
                <p className="mt-1 text-sm text-ink-800/70">
                  {school.city}, {school.state}
                  {school.genderPolicy ? ` · ${school.genderPolicy}` : ""}
                  {school.boardingGrades?.length ? ` · grades ${school.boardingGrades.join(", ")}` : " · grades not verified yet"}
                </p>
                {school.tuitionText ? (
                  <p className="mt-2 text-sm font-medium text-pine-800">{school.tuitionText}</p>
                ) : null}
              </div>
              <div className="text-right">
                <p className="text-sm font-medium">{school.deadlineLabel}</p>
                <Badge>{school.verified ? school.deadlineStatus : "Not verified yet"}</Badge>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </main>
  );
}

export default function SchoolsPage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-6xl px-4 py-8 text-sm">Loading schools</main>}>
      <SchoolsPageInner />
    </Suspense>
  );
}
