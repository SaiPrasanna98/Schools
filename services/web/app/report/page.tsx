"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type Profile = { enteringGrade?: string; usState?: string; gender?: string; gpa?: string; preferredStates?: string[] };
type CheckLatest = {
  summary: { meets: number; can_finish: number; does_not_meet: number; not_enough: number } | null;
};
type RecLatest = { items: { schoolName: string; band: string; score: number; rank: number | null; reasons: string[] }[] };

export default function ReportPage() {
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/api/profile") });
  const checks = useQuery({ queryKey: ["results"], queryFn: () => api<CheckLatest>("/api/checks/latest") });
  const recs = useQuery({ queryKey: ["recommendations"], queryFn: () => api<RecLatest>("/api/recommendations/latest") });
  const top = (recs.data?.items || []).filter((item) => item.band !== "not_eligible").slice(0, 10);
  const summary = checks.data?.summary;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 print:max-w-none">
      <div className="flex flex-wrap items-end justify-between gap-3 print:hidden">
        <div>
          <p className="bc-kicker">Printable</p>
          <h1 className="mt-2 font-display text-3xl font-semibold">Family report</h1>
          <p className="mt-1 text-sm text-slate-600">Eligibility summary + top 10 fit ranks. Use your browser Print dialog.</p>
        </div>
        <Button type="button" onClick={() => window.print()}>
          Print / Save PDF
        </Button>
      </div>

      <Card className="mt-6">
        <h2 className="font-semibold">Student</h2>
        <p className="mt-2 text-sm">
          Grade {profile.data?.enteringGrade || "—"} · {profile.data?.usState || "No state"} · {profile.data?.gender || "—"} · GPA{" "}
          {profile.data?.gpa || "not entered"}
        </p>
        <p className="mt-1 text-sm text-slate-600">Preferred states: {profile.data?.preferredStates?.join(", ") || "Any"}</p>
      </Card>

      <Card className="mt-4">
        <h2 className="font-semibold">Eligibility summary</h2>
        {summary ? (
          <p className="mt-2 text-sm">
            {summary.meets} meet · {summary.can_finish} can finish · {summary.not_enough} not enough info · {summary.does_not_meet} do
            not meet
          </p>
        ) : (
          <p className="mt-2 text-sm text-slate-600">
            No eligibility run yet. <Link href="/check">Run eligibility</Link>
          </p>
        )}
      </Card>

      <Card className="mt-4">
        <h2 className="font-semibold">Top 10 fit schools</h2>
        <p className="mt-1 text-xs text-slate-500">Fit % is suitability, not admission chance.</p>
        {top.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            No ranking yet. <Link href="/recommended">Generate recommendations</Link>
          </p>
        ) : (
          <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm">
            {top.map((item) => (
              <li key={`${item.rank}-${item.schoolName}`}>
                <span className="font-semibold">
                  #{item.rank} {item.schoolName}
                </span>{" "}
                — {item.score}% fit · {item.band}
                <ul className="mt-1 list-disc pl-5 text-slate-700">
                  {item.reasons.slice(0, 3).map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </main>
  );
}
