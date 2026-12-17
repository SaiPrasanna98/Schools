"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type Profile = {
  livesInUs?: boolean;
  enteringGrade?: string;
  gender?: string;
  usState?: string;
  dateOfBirth?: string;
  tests?: string[];
  gpa?: string;
  preferredStates?: string[];
};

type CheckLatest = {
  summary: { meets: number; can_finish: number; does_not_meet: number; not_enough: number } | null;
  results: { status: string; schoolName: string; reason: string }[];
};

export default function ReadinessPage() {
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/api/profile") });
  const checks = useQuery({ queryKey: ["results"], queryFn: () => api<CheckLatest>("/api/checks/latest") });
  const missing: string[] = [];
  if (!profile.data?.enteringGrade) missing.push("Entering grade");
  if (!profile.data?.gender) missing.push("Gender");
  if (!profile.data?.usState) missing.push("US state");
  if (!profile.data?.tests?.length) missing.push("Entrance tests taken or scheduled");
  if (!profile.data?.gpa) missing.push("GPA (optional, but needed if a school publishes a minimum)");
  if (!profile.data?.dateOfBirth) missing.push("Date of birth (needed only when a school publishes an age rule)");

  const canFinish = (checks.data?.results || []).filter((row) => row.status === "can_finish").slice(0, 8);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Admission readiness</h1>
      <p className="mt-1 text-sm text-slate-600">What is still missing for this student before applications close.</p>
      <Card className="mt-4">
        <h2 className="font-semibold">Profile checklist</h2>
        {missing.length === 0 ? (
          <p className="mt-2 text-sm">Core profile fields are filled.</p>
        ) : (
          <ul className="mt-2 list-disc pl-5 text-sm">
            {missing.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
        <Link href="/check" className="mt-3 inline-block text-sm underline">
          Update on eligibility form
        </Link>
      </Card>
      <Card className="mt-4">
        <h2 className="font-semibold">Schools you can still finish</h2>
        {canFinish.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">Run eligibility to see outstanding requirements.</p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {canFinish.map((row) => (
              <li key={row.schoolName}>
                <strong>{row.schoolName}</strong>: {row.reason}
              </li>
            ))}
          </ul>
        )}
        <Link href="/results" className="mt-3 inline-block text-sm underline">
          All eligibility results
        </Link>
      </Card>
    </main>
  );
}
