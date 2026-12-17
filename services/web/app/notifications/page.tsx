"use client";

import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

export default function NotificationsPage() {
  const data = useQuery({ queryKey: ["notes"], queryFn: () => api<{ notifications: { id: string; message: string }[] }>("/api/notifications") });
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Notifications</h1>
      <p className="text-sm text-slate-600">In-app only. BoardCheck does not send email or texts.</p>
      <div className="mt-4 grid gap-2">
        {data.data?.notifications.map((row) => (
          <Card key={row.id}>{row.message}</Card>
        ))}
      </div>
    </main>
  );
}
