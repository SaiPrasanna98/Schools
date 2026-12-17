"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

const PUBLIC_LINKS = [
  ["/schools", "Discover"],
  ["/states", "By state"],
  ["/deadlines", "Deadlines"],
  ["/calendar", "Calendar"],
] as const;

const SIGNED_IN_LINKS = [
  ["/dashboard", "Workspace"],
  ["/schools", "Discover"],
  ["/states", "Map"],
  ["/check", "Eligibility"],
  ["/recommended", "Fit ranking"],
  ["/compare", "Compare"],
  ["/tracker", "Shortlist"],
  ["/report", "Report"],
  ["/calendar", "Calendar"],
] as const;

type NamedProfile = { id: number; displayName: string; isActive?: boolean };

function SiblingSwitcher({ signedIn }: { signedIn: boolean }) {
  const client = useQueryClient();
  const profiles = useQuery({
    queryKey: ["profiles"],
    queryFn: () => api<{ profiles: NamedProfile[] }>("/api/profiles"),
    enabled: signedIn,
    retry: false,
  });
  const activate = useMutation({
    mutationFn: (id: number) => api(`/api/profiles/${id}/activate`, { method: "POST", body: "{}" }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["profiles"] });
      client.invalidateQueries({ queryKey: ["profile"] });
      client.invalidateQueries({ queryKey: ["results"] });
      client.invalidateQueries({ queryKey: ["recommendations"] });
    },
  });

  if (!signedIn) return null;
  const rows = profiles.data?.profiles || [];
  const active = rows.find((row) => row.isActive) || rows[0];

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-board-200 bg-board-50/80 px-2 py-1.5 text-sm">
      <span className="text-xs font-semibold uppercase tracking-wide text-ink-800/60">Student</span>
      {rows.length === 0 ? (
        <Link href="/profiles" className="font-semibold text-board-800 underline-offset-2 hover:underline">
          Add sibling profiles
        </Link>
      ) : (
        <>
          <select
            className="min-h-9 rounded-md border border-board-200 bg-white px-2 font-semibold text-ink-950"
            value={active?.id ?? ""}
            disabled={activate.isPending}
            onChange={(event) => {
              const id = Number(event.target.value);
              if (id) activate.mutate(id);
            }}
            aria-label="Switch sibling profile"
          >
            {rows.map((row) => (
              <option key={row.id} value={row.id}>
                {row.displayName}
                {row.isActive ? " (active)" : ""}
              </option>
            ))}
          </select>
          <Link href="/profiles" className="text-xs font-semibold text-board-800 underline-offset-2 hover:underline">
            Manage
          </Link>
        </>
      )}
    </div>
  );
}

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setSignedIn(Boolean(sessionStorage.getItem("boardcheck_access_token")));
  }, [pathname]);

  const links = signedIn ? SIGNED_IN_LINKS : PUBLIC_LINKS;

  return (
    <header className="sticky top-0 z-40 border-b border-board-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href={signedIn ? "/dashboard" : "/"} className="font-display text-lg font-semibold tracking-tight text-ink-950">
          BoardCheck
          <span className="ml-2 hidden text-xs font-sans font-semibold uppercase tracking-[0.12em] text-board-700 sm:inline">
            Boarding · 6–PG
          </span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {links.map(([href, label]) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={
                  active
                    ? "rounded-lg bg-ink-900 px-3 py-1.5 font-semibold text-white"
                    : "rounded-lg px-3 py-1.5 text-ink-800 hover:bg-board-100"
                }
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SiblingSwitcher signedIn={signedIn} />
          {signedIn ? (
            <button
              className="rounded-lg border border-board-200 px-3 py-1.5 text-sm font-semibold text-ink-800 hover:bg-board-50"
              type="button"
              onClick={() => {
                sessionStorage.removeItem("boardcheck_access_token");
                setSignedIn(false);
                router.push("/");
              }}
            >
              Sign out
            </button>
          ) : (
            <Link href="/#sign-in" className="rounded-lg bg-board-800 px-3 py-1.5 text-sm font-semibold text-white hover:bg-board-700">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
