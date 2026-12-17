"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, ApiError } from "@/lib/api";
import { GRADES, SCHOOL_TYPES, TESTS, checkSchema, type CheckInput } from "@/lib/check-schema";

const STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME",
  "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI",
  "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
];

function splitList(value?: string) {
  return (value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function CheckPage() {
  const router = useRouter();
  const client = useQueryClient();
  const [ready, setReady] = useState(false);
  const form = useForm<CheckInput>({
    resolver: zodResolver(checkSchema),
    defaultValues: {
      livesInUs: true,
      enteringGrade: "9",
      dateOfBirth: "2012-04-02",
      gender: "girl",
      usState: "NH",
      tests: ["SSAT"],
      boardingPreference: "either",
      preferredStates: ["NH"],
      schoolTypes: [],
      wantsAid: false,
    },
  });

  useEffect(() => {
    if (!sessionStorage.getItem("boardcheck_access_token")) {
      router.replace("/#sign-in");
      return;
    }
    setReady(true);
  }, [router]);

  const save = useMutation({
    mutationFn: async (values: CheckInput) => {
      if (!values.livesInUs) throw new ApiError(400, "BoardCheck checks students who already live in the United States.");
      await api("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          lives_in_us: values.livesInUs,
          entering_grade: values.enteringGrade,
          date_of_birth: values.dateOfBirth || null,
          gender: values.gender,
          us_state: values.usState,
          tests: values.tests,
          gpa: values.gpa || null,
          gpa_scale: values.gpaScale || null,
          preferred_states: values.preferredStates || [],
          boarding_preference: values.boardingPreference || null,
          school_types: values.schoolTypes || [],
          interests: splitList(values.interests),
          activities: splitList(values.activities),
          sports: splitList(values.sports),
          annual_budget: values.annualBudget ? Number(values.annualBudget) : null,
          wants_aid: Boolean(values.wantsAid),
          entry_year: 2027,
        }),
      });
      return api("/api/checks", { method: "POST" });
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["results"] });
      router.push("/results");
    },
  });

  if (!ready) {
    return (
      <main className="mx-auto max-w-xl px-4 py-8 text-sm">
        Sign in is required for eligibility. <Link href="/#sign-in">Go to sign in</Link>.
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Eligibility assessment</h1>
      <p className="mt-1 text-sm text-slate-600">
        Compare this student with published boarding-school rules. Optional preference fields feed recommendations next.
      </p>
      <Card className="mt-4">
        <form className="grid gap-3" onSubmit={form.handleSubmit((values) => save.mutate(values))}>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...form.register("livesInUs")} />
            This student already lives in the United States
          </label>
          <Label htmlFor="grade">Entering grade</Label>
          <select id="grade" className="min-h-11 rounded-xl border border-stone-300 px-3" {...form.register("enteringGrade")}>
            {GRADES.map((grade) => (
              <option key={grade}>{grade}</option>
            ))}
          </select>
          <Label htmlFor="dob">Date of birth</Label>
          <Input id="dob" type="date" {...form.register("dateOfBirth")} />
          <Label htmlFor="gender">Gender</Label>
          <select id="gender" className="min-h-11 rounded-xl border border-stone-300 px-3" {...form.register("gender")}>
            <option value="girl">Girl</option>
            <option value="boy">Boy</option>
            <option value="unlisted">Unlisted</option>
          </select>
          <Label htmlFor="state">State of residence</Label>
          <select id="state" className="min-h-11 rounded-xl border border-stone-300 px-3" {...form.register("usState")}>
            {STATES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="gpa">GPA (optional)</Label>
              <Input id="gpa" {...form.register("gpa")} placeholder="3.5" />
            </div>
            <div>
              <Label htmlFor="scale">GPA scale</Label>
              <Input id="scale" {...form.register("gpaScale")} placeholder="4.0" />
            </div>
          </div>
          <fieldset>
            <legend className="text-sm font-semibold">Tests already taken</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {TESTS.map((test) => (
                <label key={test} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" value={test} {...form.register("tests")} />
                  {test}
                </label>
              ))}
            </div>
          </fieldset>
          <Label htmlFor="pref">Preferred states (for recommendations)</Label>
          <select
            id="pref"
            multiple
            className="min-h-28 rounded-xl border border-stone-300 px-3"
            {...form.register("preferredStates")}
          >
            {STATES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
          <Label htmlFor="board">Boarding preference</Label>
          <select id="board" className="min-h-11 rounded-xl border border-stone-300 px-3" {...form.register("boardingPreference")}>
            <option value="either">Either</option>
            <option value="5-day">5-day</option>
            <option value="7-day">7-day</option>
          </select>
          <fieldset>
            <legend className="text-sm font-semibold">School types</legend>
            <div className="mt-2 flex flex-wrap gap-3">
              {SCHOOL_TYPES.map((type) => (
                <label key={type} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" value={type} {...form.register("schoolTypes")} />
                  {type}
                </label>
              ))}
            </div>
          </fieldset>
          <Label htmlFor="interests">Interests (comma separated)</Label>
          <Input id="interests" {...form.register("interests")} placeholder="science, arts" />
          <Label htmlFor="activities">Activities</Label>
          <Input id="activities" {...form.register("activities")} placeholder="debate, robotics" />
          <Label htmlFor="sports">Sports</Label>
          <Input id="sports" {...form.register("sports")} placeholder="soccer, lacrosse" />
          <Label htmlFor="budget">Annual education budget (optional)</Label>
          <Input id="budget" {...form.register("annualBudget")} placeholder="70000" />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" {...form.register("wantsAid")} />
            Interested in scholarships / financial aid
          </label>
          {form.formState.errors.usState ? <p className="text-sm text-red-700">{form.formState.errors.usState.message}</p> : null}
          {save.error ? <p className="text-sm text-red-700">{save.error.message}</p> : null}
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Checking" : "Check schools"}
          </Button>
        </form>
      </Card>
    </main>
  );
}
