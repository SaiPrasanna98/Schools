"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type SchoolDetail = {
  name: string;
  city: string;
  stateName: string;
  admissionsUrl: string | null;
  applicationUrl: string | null;
  portal: string | null;
  genderPolicy: string | null;
  boardingGrades: string[] | null;
  testPolicy: Record<string, { mode: string; anyOf: string[] }> | null;
  deadlineLabel: string;
  profileNote: string | null;
  tuitionText: string | null;
  gpaMinimum: string | null;
  documents: string[];
  applicationFee: string | null;
  interviewRequired: boolean | null;
  disclaimer: string;
  dates: { yearBasis: string | null; sourceUrl: string | null; verified: boolean; applicationDeadline: string | null };
};

function SaveSchool({ schoolId }: { schoolId: string }) {
  const save = useMutation({
    mutationFn: () => api("/api/saved", { method: "POST", body: JSON.stringify({ school_id: schoolId, status: "not_started" }) }),
  });
  return (
    <Button className="mt-4" type="button" variant="outline" onClick={() => save.mutate()}>
      {save.isSuccess ? "Saved" : "Save to tracker"}
    </Button>
  );
}

export default function SchoolPage() {
  const params = useParams<{ id: string }>();
  const school = useQuery({
    queryKey: ["school", params.id],
    queryFn: () => api<SchoolDetail>(`/api/schools/${params.id}`),
  });

  if (!school.data) return <main className="mx-auto max-w-3xl px-4 py-8">Loading school</main>;
  const data = school.data;
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/schools" className="text-sm text-slate-600">
        Back to schools
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">{data.name}</h1>
      <p className="text-slate-600">
        {data.city}, {data.stateName}
      </p>
      <Card className="mt-4">
        <p className="text-sm font-semibold">Fall 2027 application date</p>
        <p className="mt-1 text-xl">{data.deadlineLabel}</p>
        {data.dates.yearBasis ? <p className="mt-2 text-sm text-slate-600">{data.dates.yearBasis}</p> : null}
        {data.dates.sourceUrl ? (
          <a className="mt-2 inline-block text-sm underline" href={data.dates.sourceUrl}>
            Official source
          </a>
        ) : null}
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Admission requirements</h2>
        <dl className="mt-2 space-y-2 text-sm">
          <div>
            <dt className="text-slate-500">Gender</dt>
            <dd>{data.genderPolicy || "Not verified yet"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Boarding grades</dt>
            <dd>{data.boardingGrades?.join(", ") || "Not verified yet"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Tests</dt>
            <dd>
              {data.testPolicy
                ? Object.entries(data.testPolicy)
                    .map(([grade, rule]) => `Grade ${grade}: ${rule.mode}${rule.anyOf?.length ? ` (${rule.anyOf.join(", ")})` : ""}`)
                    .join(" · ")
                : "Not verified yet"}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">GPA minimum</dt>
            <dd>{data.gpaMinimum || "Not published"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Documents / fee / interview</dt>
            <dd>
              {(data.documents || []).length ? data.documents.join(", ") : "Documents not published"} · Fee{" "}
              {data.applicationFee || "not published"} · Interview{" "}
              {data.interviewRequired == null ? "not published" : data.interviewRequired ? "required" : "not required"}
            </dd>
          </div>
        </dl>
      </Card>
      {data.profileNote ? <p className="mt-4 text-sm">{data.profileNote}</p> : null}
      {data.tuitionText ? <p className="mt-2 text-sm">{data.tuitionText}</p> : null}
      {data.applicationUrl ? (
        <a className="mt-4 inline-block text-sm underline" href={data.applicationUrl}>
          Apply on {data.portal || "the school site"}
        </a>
      ) : null}
      <SaveSchool schoolId={params.id} />
      <p className="mt-4 text-sm text-slate-600">
        Guests can read this page without signing in. <Link href="/#sign-in">Sign in</Link> to save the school, run eligibility,
        or get recommendations.
      </p>
      <p className="mt-6 text-sm text-slate-600">{data.disclaimer}</p>
    </main>
  );
}
