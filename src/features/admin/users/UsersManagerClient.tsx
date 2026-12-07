"use client";

import { useState, type FormEvent } from "react";
import { Copy, KeyRound, Plus, ShieldCheck, UserCheck, UserX, X } from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/lib/utils";
import { AdminStatusBadge } from "../components/AdminBadges";
import { useAdminFeedback } from "../components/AdminToast";

interface UserRow {
  id: string;
  name: string;
  slug: string;
  email: string;
  role: "super_admin" | "editor" | "author";
  status: "active" | "pending" | "inactive";
  avatar: string;
  authorTitle: string;
  mustChangePassword?: boolean;
  joinedAt: string;
}

export function UsersManagerClient({
  initialUsers,
  currentUserId,
}: {
  initialUsers: UserRow[];
  currentUserId: string;
}) {
  const { notify, confirmAction } = useAdminFeedback();
  const [users, setUsers] = useState<UserRow[]>(initialUsers);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"super_admin" | "editor" | "author">("editor");
  const [authorTitle, setAuthorTitle] = useState("Editorial Staff");
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [tempPasswordTitle, setTempPasswordTitle] = useState("");
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const res = await fetch("/api/admin/authors");
    if (res.ok) {
      const data = (await res.json()) as { items: UserRow[] };
      setUsers(data.items);
    }
  }

  async function handleRoleChange(user: UserRow, nextRole: UserRow["role"]) {
    const res = await fetch(`/api/admin/authors/${user.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      notify(`Updated ${user.name} role to ${nextRole}.`, "success");
      await refresh();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Could not update role.", "error");
    }
  }

  async function handleToggleStatus(user: UserRow) {
    const nextStatus = user.status === "inactive" ? "active" : "inactive";
    const res = await fetch(`/api/admin/authors/${user.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      notify(`${user.name} marked ${nextStatus}.`, "success");
      await refresh();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Failed to update status.", "error");
    }
  }

  async function handleResetPassword(user: UserRow) {
    const ok = await confirmAction({
      title: `Reset password for ${user.name}?`,
      message:
        "This generates a new temporary password and requires them to set a new password at next sign in.",
      confirmLabel: "Reset Password",
      destructive: true,
    });
    if (!ok) return;

    const res = await fetch(`/api/admin/users/${user.id}/reset-password`, { method: "POST" });
    const data = (await res.json()) as { temporaryPassword?: string; error?: string };
    if (!res.ok || !data.temporaryPassword) {
      notify(data.error || "Could not reset password.", "error");
      return;
    }
    setTempPasswordTitle(`Password reset for ${user.email}`);
    setTempPassword(data.temporaryPassword);
    await refresh();
  }

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/authors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email, role, status: "active", authorTitle, bio: "" }),
      });
      const json = (await res.json()) as { temporaryPassword?: string; error?: string };
      if (!res.ok) {
        notify(json.error || "Could not create user.", "error");
        return;
      }
      setModalOpen(false);
      setName("");
      setEmail("");
      if (json.temporaryPassword) {
        setTempPasswordTitle(`New user ${email} invited`);
        setTempPassword(json.temporaryPassword);
      }
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">Dashboard &gt; Users &amp; Roles</p>
          <h1 className="font-heading text-2xl font-bold text-text md:text-3xl">
            Users &amp; Permissions
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Assign RBAC roles (Super Admin, Editor, Author), activate/deactivate accounts, or issue
            temporary password resets.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-on-brand shadow-card hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          <span>Invite Staff User</span>
        </button>
      </div>

      <div className="rounded-2xl border border-border bg-[var(--admin-card)] shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-[var(--admin-card-subtle)] text-xs font-semibold text-muted">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">RBAC Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Security</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id} className="hover:bg-[var(--admin-card-subtle)]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full bg-surface">
                          <SafeImage
                            src={u.avatar}
                            alt={u.name}
                            fill
                            sizes="36px"
                            className="object-cover"
                          />
                        </div>
                        <div>
                          <p className="font-heading text-sm font-bold text-text">
                            {u.name}{" "}
                            {isSelf && (
                              <span className="ml-1 text-[11px] font-medium text-brand-blue">
                                (You)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-muted">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role for ${u.name}`}
                        disabled={isSelf}
                        value={u.role}
                        onChange={(e) =>
                          void handleRoleChange(u, e.target.value as UserRow["role"])
                        }
                        className={cn(
                          "rounded-lg border border-border bg-[var(--admin-card-subtle)] px-2.5 py-1 text-xs font-semibold text-text disabled:opacity-60"
                        )}
                      >
                        <option value="author">Author</option>
                        <option value="editor">Editor</option>
                        <option value="super_admin">Super Admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <AdminStatusBadge status={u.status} />
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {u.mustChangePassword ? (
                        <span className="rounded-pill bg-[var(--admin-status-amber-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-status-amber-text)]">
                          Temp Password Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-muted">
                          <ShieldCheck className="h-3.5 w-3.5 text-[var(--admin-status-green-text)]" />
                          Verified
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleResetPassword(u)}
                          title="Reset password"
                          aria-label={`Reset password for ${u.name}`}
                          className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
                        >
                          <span className="inline-flex items-center gap-1">
                            <KeyRound className="h-3.5 w-3.5" />
                            Reset Password
                          </span>
                        </button>
                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(u)}
                            title={u.status === "inactive" ? "Activate" : "Deactivate"}
                            className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)]"
                          >
                            {u.status === "inactive" ? (
                              <UserCheck className="h-4 w-4 text-[var(--admin-status-green-text)]" />
                            ) : (
                              <UserX className="h-4 w-4 text-brand-red" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-bg/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleInvite}
            className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-6 shadow-glass"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-text">Invite Staff User</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Full Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Email *</label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRow["role"])}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                >
                  <option value="author">Author</option>
                  <option value="editor">Editor</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Title</label>
                <input
                  value={authorTitle}
                  onChange={(e) => setAuthorTitle(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand"
              >
                {saving ? "Creating..." : "Create User"}
              </button>
            </div>
          </form>
        </div>
      )}

      {tempPassword && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[85] flex items-center justify-center bg-bg/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-6 shadow-glass">
            <h2 className="font-heading text-lg font-bold text-text">{tempPasswordTitle}</h2>
            <div className="rounded-xl border border-[var(--admin-status-green-text)]/30 bg-[var(--admin-status-green-bg)] p-4">
              <p className="text-xs font-semibold text-[var(--admin-status-green-text)]">
                Temporary password (shown once — copy now):
              </p>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--admin-card)] px-3 py-2 font-mono text-sm font-bold text-text">
                <span>{tempPassword}</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(tempPassword);
                    notify("Password copied.", "info");
                  }}
                  className="text-brand-blue"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTempPassword(null)}
              className="w-full rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
