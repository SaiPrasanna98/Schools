"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api";

type Profile = {
  enteringGrade?: string;
  usState?: string;
  gender?: string;
  preferredStates?: string[];
  boardingPreference?: string;
};

type CheckLatest = {
  summary: { meets: number; can_finish: number; does_not_meet: number; not_enough: number } | null;
};

type RecLatest = { items: { schoolName: string; band: string; score: number; rank: number | null; schoolId?: string }[] };
type Saved = { saved: { schoolId: string; status: string }[] };
type Deadlines = { deadlines: { name: string; label: string; schoolId: string; deadline?: string }[] };
type Stats = { schoolCount: number; verifiedDeadlineCount: number; product: string };

function daysLeft(iso?: string): string | null {
  if (!iso) return null;
  const today = new Date();
  const target = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const diff = Math.ceil((target.getTime() - today.setHours(0, 0, 0, 0)) / 86_400_000);
  if (diff < 0) return "passed";
  if (diff === 0) return "due today";
  if (diff === 1) return "1 day left";
  return `${diff} days left`;
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-board-200 bg-board-50/60 p-4">
      <p className="bc-kicker">{label}</p>
      <p className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink-950">{value}</p>
      <p className="mt-1 text-sm text-ink-800/70">{hint}</p>
    </div>
  );
}

export default function DashboardPage() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setSignedIn(Boolean(sessionStorage.getItem("boardcheck_access_token")));
  }, []);

  const stats = useQuery({
    queryKey: ["public-stats"],
    queryFn: () => api<Stats>("/api/public/stats"),
  });
  const deadlines = useQuery({
    queryKey: ["deadlines"],
    queryFn: () => api<Deadlines>("/api/deadlines"),
  });
  const profile = useQuery({
    queryKey: ["profile"],
    queryFn: () => api<Profile>("/api/profile"),
    enabled: signedIn,
    retry: false,
  });
  const checks = useQuery({
    queryKey: ["results"],
    queryFn: () => api<CheckLatest>("/api/checks/latest"),
    enabled: signedIn,
    retry: false,
  });
  const recs = useQuery({
    queryKey: ["recommendations"],
    queryFn: () => api<RecLatest>("/api/recommendations/latest"),
    enabled: signedIn,
    retry: false,
  });
  const saved = useQuery({
    queryKey: ["saved"],
    queryFn: () => api<Saved>("/api/saved"),
    enabled: signedIn,
    retry: false,
  });

  const summary = checks.data?.summary;
  const topRecs = (recs.data?.items || []).filter((item) => item.band !== "not_eligible").slice(0, 5);
  const nextDeadlines = (deadlines.data?.deadlines || []).slice(0, 6);
  const authBlocked =
    [profile, checks, recs, saved].some((q) => q.error instanceof ApiError && q.error.status === 401) || !signedIn;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <section className="overflow-hidden rounded-2xl border border-board-200 bg-ink-950 text-white shadow-panel">
        <div className="grid gap-6 bg-[linear-gradient(135deg,rgba(47,111,143,0.35),transparent_45%),linear-gradient(225deg,rgba(31,92,74,0.25),transparent_40%)] p-6 md:grid-cols-[1.4fr_1fr] md:p-8">
          <div>
            <p className="bc-kicker text-board-200">Family workspace · Fall 2027</p>
            <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight md:text-4xl">Boarding school command center</h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/80 md:text-base">
              BoardCheck is for US boarding schools in grades 6–PG — not colleges or universities. Track published eligibility,
              fit ranking, and verified application dates in one workspace.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/schools">
                <Button type="button" className="bg-white text-ink-950 hover:bg-board-100">
                  Browse boarding schools
                </Button>
              </Link>
              {signedIn ? (
                <>
                  <Link href="/check">
                    <Button type="button" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">
                      Run eligibility
                    </Button>
                  </Link>
                  <Link href="/recommended">
                    <Button type="button" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">
                      Fit ranking
                    </Button>
                  </Link>
                </>
              ) : (
                <Link href="/#sign-in">
                  <Button type="button" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">
                    Sign in for eligibility
                  </Button>
                </Link>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Metric
              label="Catalog"
              value={stats.data ? String(stats.data.schoolCount) : "—"}
              hint="Boarding schools"
            />
            <Metric
              label="Verified dates"
              value={stats.data ? String(stats.data.verifiedDeadlineCount) : "—"}
              hint="Fall 2027 checked"
            />
            <Metric label="Pipeline" value={signedIn ? "Active" : "Guest"} hint={signedIn ? "Signed-in family" : "Browse only"} />
            <Metric
              label="Saved apps"
              value={signedIn ? String(saved.data?.saved.length ?? 0) : "—"}
              hint="Tracker items"
            />
          </div>
        </div>
      </section>

      {authBlocked ? (
        <Card className="mt-6 border-board-200 bg-board-50/80">
          <p className="bc-kicker">Signed-in workspace</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-ink-950">Unlock eligibility and fit ranking</h2>
          <p className="mt-2 max-w-2xl text-sm text-ink-800/80">
            Guests can discover boarding schools and deadlines. Sign in to save a student profile, run published-rule checks, and
            get a weighted fit list — never framed as admission odds.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/#sign-in">
              <Button type="button">Sign in</Button>
            </Link>
            <Link href="/schools">
              <Button type="button" variant="outline">
                Keep browsing schools
              </Button>
            </Link>
          </div>
        </Card>
      ) : null}

      <section className="mt-6 grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="bc-kicker">Student profile</p>
              <h2 className="mt-1 font-display text-xl font-semibold">
                {signedIn ? `Grade ${profile.data?.enteringGrade || "—"}` : "Not signed in"}
              </h2>
            </div>
            <Badge>Boarding 6–PG</Badge>
          </div>
          <dl className="mt-4 grid gap-2 text-sm">
            <div className="flex justify-between gap-3 border-b border-board-100 py-2">
              <dt className="text-ink-800/60">US state</dt>
              <dd className="font-semibold">{profile.data?.usState || "—"}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-board-100 py-2">
              <dt className="text-ink-800/60">Gender listed</dt>
              <dd className="font-semibold">{profile.data?.gender || "—"}</dd>
            </div>
            <div className="flex justify-between gap-3 border-b border-board-100 py-2">
              <dt className="text-ink-800/60">Boarding preference</dt>
              <dd className="font-semibold">{profile.data?.boardingPreference || "Either"}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-ink-800/60">Preferred states</dt>
              <dd className="font-semibold">{profile.data?.preferredStates?.join(", ") || "Any"}</dd>
            </div>
          </dl>
          <Link href="/profiles" className="mt-3 inline-flex text-sm font-semibold text-board-800 underline-offset-2 hover:underline">
            Edit student profile
          </Link>
        </Card>

        <Card className="lg:col-span-4">
          <p className="bc-kicker">Eligibility run</p>
          <h2 className="mt-1 font-display text-xl font-semibold">
            {summary ? `${summary.meets} schools meet published rules` : "No check run yet"}
          </h2>
          <p className="mt-2 text-sm text-ink-800/70">
            {summary
              ? `${summary.can_finish} can finish · ${summary.not_enough} not enough info · ${summary.does_not_meet} do not meet`
              : "Compare the student profile to verified boarding-school rules."}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-2 text-center text-sm">
            {[
              ["Meet", summary?.meets ?? "—"],
              ["Can finish", summary?.can_finish ?? "—"],
              ["Not enough", summary?.not_enough ?? "—"],
              ["Do not meet", summary?.does_not_meet ?? "—"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border border-board-200 bg-white px-3 py-3">
                <p className="text-xs uppercase tracking-wide text-ink-800/50">{label}</p>
                <p className="mt-1 font-display text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
            <Link href="/check" className="text-board-800 underline-offset-2 hover:underline">
              Run eligibility
            </Link>
            <Link href="/results" className="text-board-800 underline-offset-2 hover:underline">
              Open results
            </Link>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="bc-kicker">Fit ranking</p>
              <h2 className="mt-1 font-display text-xl font-semibold">Top boarding matches</h2>
            </div>
            <Badge>Not admission odds</Badge>
          </div>
          {topRecs.length === 0 ? (
            <p className="mt-4 text-sm text-ink-800/70">No ranking yet. Save a profile, then generate recommendations.</p>
          ) : (
            <ol className="mt-4 space-y-2">
              {topRecs.map((item) => (
                <li key={`${item.rank}-${item.schoolName}`} className="flex items-center justify-between gap-3 rounded-lg border border-board-100 px-3 py-2 text-sm">
                  <span className="font-semibold">
                    <span className="mr-2 text-ink-800/40">#{item.rank}</span>
                    {item.schoolName}
                  </span>
                  <span className="text-ink-800/70">
                    {item.score}% · {item.band}
                  </span>
                </li>
              ))}
            </ol>
          )}
          <Link href="/recommended" className="mt-4 inline-flex text-sm font-semibold text-board-800 underline-offset-2 hover:underline">
            Full fit ranking
          </Link>
        </Card>
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="bc-kicker">Deadline countdown</p>
              <h2 className="mt-1 font-display text-xl font-semibold">Days left on verified applications</h2>
            </div>
            <Link href="/calendar" className="text-sm font-semibold text-board-800 underline-offset-2 hover:underline">
              Full calendar
            </Link>
          </div>
          {nextDeadlines.length === 0 ? (
            <p className="mt-4 text-sm text-ink-800/70">No verified upcoming dates loaded.</p>
          ) : (
            <ul className="mt-4 divide-y divide-board-100">
              {nextDeadlines.map((row) => {
                const left = daysLeft(row.deadline);
                return (
                  <li key={row.schoolId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <Link href={`/schools/${row.schoolId}`} className="font-semibold hover:underline">
                      {row.name}
                    </Link>
                    <span className="flex flex-wrap items-center gap-2">
                      {left ? (
                        <span className="rounded-md bg-pine-700/15 px-2.5 py-1 text-sm font-bold tracking-tight text-pine-800">
                          {left}
                        </span>
                      ) : null}
                      <span className="rounded-md bg-board-100 px-2 py-1 font-medium text-board-800">{row.label}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <p className="bc-kicker">Workflow</p>
          <h2 className="mt-1 font-display text-xl font-semibold">What to do next</h2>
          <ol className="mt-4 space-y-3">
            {[
              ["/profiles", "1. Student profile", "Entering grade, state, tests, boarding preference"],
              ["/check", "2. Eligibility", "Published rules only — four clear outcomes"],
              ["/recommended", "3. Fit ranking", "Weighted match for boarding schools still open"],
              ["/tracker", "4. Shortlist", "Notes, checklist (SSAT, interview, fee), status"],
              ["/profiles", "5. Sibling profiles", "Switch students under one login"],
              ["/report", "6. Family report", "Print eligibility + top 10 fits"],
            ].map(([href, title, body]) => (
              <li key={href}>
                <Link href={href} className="block rounded-xl border border-board-200 px-4 py-3 hover:bg-board-50">
                  <p className="font-semibold text-ink-950">{title}</p>
                  <p className="mt-1 text-sm text-ink-800/70">{body}</p>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
