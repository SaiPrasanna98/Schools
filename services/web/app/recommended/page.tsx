"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type Item = {
  schoolId: string;
  schoolName: string;
  band: string;
  score: number;
  completeness: number;
  rank: number | null;
  reasons: string[];
};

function FitMeter({ score }: { score: number }) {
  const width = Math.max(0, Math.min(100, score));
  return (
    <div className="mt-2 h-2 overflow-hidden rounded-full bg-board-100">
      <div className="h-full rounded-full bg-board-700" style={{ width: `${width}%` }} />
    </div>
  );
}

function compareHref(items: Item[]): string | null {
  const ids = items
    .filter((item) => item.band !== "not_eligible")
    .slice(0, 3)
    .map((item) => item.schoolId)
    .filter(Boolean);
  if (ids.length < 2) return null;
  return `/compare?ids=${encodeURIComponent(ids.join(","))}`;
}

export default function RecommendedPage() {
  const router = useRouter();
  const client = useQueryClient();
  const latest = useQuery({
    queryKey: ["recommendations"],
    queryFn: () => api<{ items: Item[] }>("/api/recommendations/latest"),
  });
  const run = useMutation({
    mutationFn: () => api<{ items: Item[] }>("/api/recommendations", { method: "POST" }),
    onSuccess: (data) => {
      client.setQueryData(["recommendations"], data);
      client.invalidateQueries({ queryKey: ["recommendations"] });
      const href = compareHref(data.items || []);
      if (href) router.push(href);
    },
  });
  const items = latest.data?.items ?? run.data?.items ?? [];
  const confirmed = items.filter((item) => item.band !== "not_eligible");
  const top = confirmed.slice(0, 10);
  const rest = confirmed.slice(10);
  const topCompare = compareHref(top);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <p className="bc-kicker">Separate from eligibility</p>
      <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-950">Recommended schools</h1>
      <p className="mt-2 max-w-3xl text-sm text-ink-800/80">
        Personalized fit ranking from your profile priorities (location, boarding style, interests, budget, open deadlines).
        After you regenerate, BoardCheck opens a side-by-side compare of your top 3 fits by default. The fit % is{" "}
        <strong>not</strong> an admission chance.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" onClick={() => run.mutate()} disabled={run.isPending}>
          {run.isPending ? "Ranking…" : "Regenerate → compare top 3"}
        </Button>
        {topCompare ? (
          <Link href={topCompare}>
            <Button type="button" variant="outline">
              Open compare now
            </Button>
          </Link>
        ) : null}
        <Link href="/check">
          <Button type="button" variant="outline">
            Edit priorities
          </Button>
        </Link>
        <Link href="/report">
          <Button type="button" variant="outline">
            Family report
          </Button>
        </Link>
      </div>

      {top.length > 0 ? (
        <section className="mt-8">
          <h2 className="font-display text-xl font-semibold">Top fit priorities</h2>
          <p className="mt-1 text-sm text-ink-800/70">Highest weighted matches first (up to 10).</p>
          <div className="mt-4 grid gap-3">
            {top.map((item) => (
              <Card key={item.schoolId}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-board-700">Rank #{item.rank}</p>
                    <Link className="font-display text-lg font-semibold hover:underline" href={`/schools/${item.schoolId}`}>
                      {item.schoolName}
                    </Link>
                    <FitMeter score={item.score} />
                    <p className="mt-1 text-sm text-ink-800/70">
                      {item.score}% fit score · {Math.round(item.completeness * 100)}% data complete
                    </p>
                  </div>
                  <Badge>{item.band}</Badge>
                </div>
                <div className="mt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-800/50">Why this ranks here</p>
                  <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink-800">
                    {item.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ) : (
        <Card className="mt-8">
          <p className="text-sm text-ink-800/80">
            No ranking yet. Save a profile and run eligibility, then regenerate recommendations here — you will land on Compare.
          </p>
        </Card>
      )}

      {rest.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-display text-xl font-semibold">More matches</h2>
          <div className="mt-4 grid gap-3">
            {rest.map((item) => (
              <Card key={item.schoolId}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <Link className="font-semibold hover:underline" href={`/schools/${item.schoolId}`}>
                    #{item.rank} {item.schoolName}
                  </Link>
                  <span>
                    {item.score}% fit · {item.band}
                  </span>
                </div>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
