"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

type School = {
  id: string;
  name: string;
  city: string;
  state: string;
  genderPolicy: string | null;
  boardingGrades: string[] | null;
  portal: string | null;
  applicationUrl: string | null;
  dates: { applicationDeadline: string | null; verified: boolean };
  gpaMinimum: string | null;
};

function CompareInner() {
  const searchParams = useSearchParams();
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [c, setC] = useState("");
  const compare = useMutation({
    mutationFn: (ids: string[]) => api<{ schools: School[] }>("/api/compare", { method: "POST", body: JSON.stringify({ ids }) }),
  });

  useEffect(() => {
    const fromUrl = (searchParams.get("ids") || "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean);
    if (fromUrl[0]) setA(fromUrl[0]);
    if (fromUrl[1]) setB(fromUrl[1]);
    if (fromUrl[2]) setC(fromUrl[2]);
    if (fromUrl.length >= 2) {
      compare.mutate(fromUrl.slice(0, 4));
    }
    // intentionally when URL ids change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <p className="bc-kicker">Side-by-side</p>
      <h1 className="mt-2 font-display text-3xl font-semibold">Compare schools</h1>
      <p className="mt-1 text-sm text-slate-600">
        Compare 2–3 schools. From Fit ranking, use <strong>Compare top 3</strong> to fill these automatically.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Input value={a} onChange={(event) => setA(event.target.value)} placeholder="School id 1" />
        <Input value={b} onChange={(event) => setB(event.target.value)} placeholder="School id 2" />
        <Input value={c} onChange={(event) => setC(event.target.value)} placeholder="School id 3 (optional)" />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={() => compare.mutate([a, b, c].map((id) => id.trim()).filter(Boolean))}
          disabled={compare.isPending}
        >
          Compare
        </Button>
        <Link href="/recommended">
          <Button type="button" variant="outline">
            Back to fit ranking
          </Button>
        </Link>
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {compare.data?.schools.map((school) => (
          <Card key={school.id}>
            <h2 className="font-semibold">{school.name}</h2>
            <p className="text-sm text-slate-600">
              {school.city}, {school.state}
            </p>
            <dl className="mt-3 space-y-1 text-sm">
              <div>
                <dt className="text-slate-500">Gender</dt>
                <dd>{school.genderPolicy || "Not verified yet"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Boarding grades</dt>
                <dd>{school.boardingGrades?.join(", ") || "Not verified yet"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Deadline</dt>
                <dd>
                  {school.dates.verified && school.dates.applicationDeadline
                    ? school.dates.applicationDeadline
                    : "Not verified yet"}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">GPA minimum</dt>
                <dd>{school.gpaMinimum || "Not published"}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Apply</dt>
                <dd>
                  {school.applicationUrl ? (
                    <a className="underline" href={school.applicationUrl}>
                      {school.portal || "Official site"}
                    </a>
                  ) : (
                    "Not listed"
                  )}
                </dd>
              </div>
            </dl>
            <Link className="mt-3 inline-block text-sm underline" href={`/schools/${school.id}`}>
              Open school page
            </Link>
          </Card>
        ))}
      </div>
    </main>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<main className="mx-auto max-w-5xl px-4 py-8 text-sm">Loading compare</main>}>
      <CompareInner />
    </Suspense>
  );
}
