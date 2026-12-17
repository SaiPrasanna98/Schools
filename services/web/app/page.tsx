"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

type SignInResult = {
  access_token?: string;
  token_type?: string;
};

type SchoolRow = {
  id: string;
  name: string;
  city: string;
  state: string;
  deadlineLabel: string;
  verified: boolean;
};

export default function HomePage() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const stats = useQuery({
    queryKey: ["public-stats"],
    queryFn: () => api<{ schoolCount: number; verifiedDeadlineCount: number; product: string }>("/api/public/stats"),
  });
  const featured = useQuery({
    queryKey: ["featured-schools"],
    queryFn: () => api<{ schools: SchoolRow[] }>("/api/schools?deadline=open&sort=deadline"),
  });
  const openVerified = (featured.data?.schools || []).filter((school) => school.verified).slice(0, 6);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/auth/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "omit",
      body: JSON.stringify({
        username: form.get("username"),
        password: form.get("password"),
      }),
    });
    const body = (await response.json()) as SignInResult;
    if (response.ok && body.token_type === "Bearer" && body.access_token) {
      sessionStorage.setItem("boardcheck_access_token", body.access_token);
      setMessage("Signed in. Bearer token stored. No cookie.");
      router.push("/dashboard");
      return;
    }
    setMessage("Sign-in failed.");
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <p className="bc-kicker">US boarding schools · Fall 2027</p>
      <h1 className="mt-2 font-display text-5xl font-semibold tracking-tight text-ink-950">BoardCheck</h1>
      <p className="mt-3 max-w-2xl text-lg text-ink-800/85">
        Browse US <strong>boarding schools</strong> without signing in. This is not a college or university finder — it covers
        grades 6 through PG. Sign in only when you want eligibility checks, recommendations, and an application tracker.
      </p>
      <p className="mt-2 text-sm text-slate-600">{stats.data?.product}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/schools">
          <Button type="button">Browse boarding schools</Button>
        </Link>
        <Link href="/deadlines">
          <Button type="button" variant="outline">
            Upcoming deadlines
          </Button>
        </Link>
        <Link href="/#sign-in">
          <Button type="button" variant="outline">
            Sign in for eligibility
          </Button>
        </Link>
      </div>

      <section className="mt-8 grid gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-sm text-slate-500">Schools in catalog</p>
          <p className="text-3xl font-semibold">{stats.data?.schoolCount ?? "—"}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">Verified deadlines</p>
          <p className="text-3xl font-semibold">{stats.data?.verifiedDeadlineCount ?? "—"}</p>
        </Card>
        <Card>
          <p className="text-sm text-slate-500">No account needed to</p>
          <p className="mt-2 text-sm">Search, open school pages, and read verified Fall 2027 dates.</p>
        </Card>
      </section>

      <section className="mt-10">
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-2xl font-semibold">Verified deadlines still open</h2>
          <Link href="/schools" className="text-sm underline">
            See all
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {openVerified.map((school) => (
            <Card key={school.id}>
              <Link href={`/schools/${school.id}`} className="font-semibold">
                {school.name}
              </Link>
              <p className="text-sm text-slate-600">
                {school.city}, {school.state}
              </p>
              <p className="mt-2 text-sm">{school.deadlineLabel}</p>
            </Card>
          ))}
          {!featured.isLoading && openVerified.length === 0 ? (
            <p className="text-sm text-slate-600">No verified open deadlines loaded yet.</p>
          ) : null}
        </div>
      </section>

      <Card className="mt-10 max-w-md" id="sign-in">
        <h2 className="text-lg font-semibold">Sign in</h2>
        <p className="mt-1 text-sm text-slate-600">Needed for eligibility, recommendations, saved schools, and tracker.</p>
        <form className="mt-3 grid gap-3" onSubmit={onSubmit}>
          <Label htmlFor="username">Username</Label>
          <Input id="username" name="username" autoComplete="username" defaultValue="family" required />
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" autoComplete="current-password" defaultValue="family" required />
          <Button type="submit">Sign in</Button>
        </form>
        {message ? <p className="mt-4 text-sm">{message}</p> : null}
      </Card>
    </main>
  );
}
