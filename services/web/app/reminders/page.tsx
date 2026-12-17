"use client";

import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";

type Reminder = { id: number; message: string; dueOn: string };

export default function RemindersPage() {
  const reminders = useQuery({
    queryKey: ["reminders"],
    queryFn: () => api<{ reminders: Reminder[] }>("/api/reminders"),
  });

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Reminders</h1>
      <p className="mt-1 text-sm text-slate-600">These stay in BoardCheck. The app does not send email or text messages.</p>
      <div className="mt-4 grid gap-3">
        {reminders.data?.reminders.length === 0 ? <p className="text-sm">No reminders yet.</p> : null}
        {reminders.data?.reminders.map((reminder) => (
          <Card key={reminder.id}>
            <p>{reminder.message}</p>
            <p className="mt-1 text-sm text-slate-600">{reminder.dueOn}</p>
          </Card>
        ))}
      </div>
    </main>
  );
}
