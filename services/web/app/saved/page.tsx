"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SavedRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/tracker");
  }, [router]);
  return <main className="mx-auto max-w-3xl px-4 py-8 text-sm">Opening application tracker…</main>;
}
