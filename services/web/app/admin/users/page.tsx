"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { api, ApiError } from "@/lib/api";

type AdminUser = {
  id: number;
  username: string;
  subject: string;
  role: string;
  roleLocked: boolean;
};

const ROLES = ["family", "reviewer", "admin"] as const;

export default function AdminUsersPage() {
  const client = useQueryClient();
  const users = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => api<{ users: AdminUser[] }>("/api/admin/users"),
    retry: false,
  });
  const patch = useMutation({
    mutationFn: (body: { id: number; role: string }) =>
      api(`/api/admin/users/${body.id}`, {
        method: "PATCH",
        body: JSON.stringify({ role: body.role, role_locked: true }),
      }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["admin-users"] }),
  });
  const denied = users.error instanceof ApiError && (users.error.status === 403 || users.error.status === 401);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <p className="bc-kicker">Administration</p>
      <h1 className="mt-2 font-display text-3xl font-semibold">Users and roles</h1>
      <p className="mt-2 text-sm text-ink-800/75">
        Assign family, reviewer, or admin. Locked roles stay in BoardCheck even when Keycloak sends a different claim.
      </p>
      {denied ? <p className="mt-4 text-sm text-red-700">Admin sign-in required.</p> : null}
      <div className="mt-6 grid gap-3">
        {(users.data?.users || []).map((user) => (
          <Card key={user.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">{user.username}</p>
              <p className="text-sm text-ink-800/60">{user.subject}</p>
              <p className="text-xs text-ink-800/50">{user.roleLocked ? "Role locked locally" : "Role follows Keycloak"}</p>
            </div>
            <select
              className="min-h-11 rounded-lg border border-board-200 bg-white px-3 text-sm"
              value={user.role}
              disabled={denied || patch.isPending}
              onChange={(event) => patch.mutate({ id: user.id, role: event.target.value })}
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </Card>
        ))}
        {!users.isLoading && !denied && (users.data?.users.length || 0) === 0 ? (
          <p className="text-sm text-ink-800/70">No signed-in users stored yet.</p>
        ) : null}
      </div>
    </main>
  );
}
