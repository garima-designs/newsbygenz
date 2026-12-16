"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  Copy,
  KeyRound,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { cn } from "@/lib/utils";
import { AccountDeleteDialog } from "../components/AccountDeleteDialog";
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
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRow["role"]>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | UserRow["status"]>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"super_admin" | "editor" | "author">("editor");
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [tempPasswordTitle, setTempPasswordTitle] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [saving, setSaving] = useState(false);

  const activeSuperAdminCount = users.filter(
    (u) => u.role === "super_admin" && u.status === "active"
  ).length;

  useEffect(() => {
    if (!modalOpen && !tempPassword) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalOpen(false);
        setTempPassword(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen, tempPassword]);

  async function refresh() {
    const res = await fetch("/api/admin/authors");
    if (res.ok) {
      const data = (await res.json()) as { items: UserRow[] };
      setUsers(data.items);
    }
  }

  async function handleRoleChange(user: UserRow, nextRole: UserRow["role"]) {
    if (user.role === "super_admin" && user.status === "active" && activeSuperAdminCount <= 1) {
      notify("Cannot demote the last active Super Admin.", "error");
      return;
    }
    if (user.role === "super_admin" && nextRole !== "super_admin") {
      const ok = await confirmAction({
        title: `Change ${user.name}'s role to ${nextRole}?`,
        message: "This removes Super Admin privileges such as managing users and site settings.",
        confirmLabel: "Update Role",
        destructive: true,
      });
      if (!ok) return;
    }
    const res = await fetch(`/api/admin/authors/${user.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      notify(`Updated ${user.name} role to ${nextRole.replace("_", " ")}.`, "success");
      await refresh();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Could not update role.", "error");
    }
  }

  async function handleToggleStatus(user: UserRow) {
    const nextStatus = user.status === "inactive" ? "active" : "inactive";
    if (
      nextStatus === "inactive" &&
      user.role === "super_admin" &&
      user.status === "active" &&
      activeSuperAdminCount <= 1
    ) {
      notify("Cannot deactivate the last active Super Admin.", "error");
      return;
    }
    if (nextStatus === "inactive") {
      const ok = await confirmAction({
        title: `Deactivate ${user.name}?`,
        message: "They will be signed out and blocked from accessing the CMS until reactivated.",
        confirmLabel: "Deactivate",
        destructive: true,
      });
      if (!ok) return;
    }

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
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          role,
          status: "active",
          authorTitle:
            role === "super_admin" ? "Super Admin" : role === "editor" ? "Editor" : "Correspondent",
          bio: "",
        }),
      });
      const json = (await res.json()) as { temporaryPassword?: string; error?: string };
      if (!res.ok) {
        notify(json.error || "Could not create user.", "error");
        return;
      }
      setModalOpen(false);
      const createdEmail = email.trim();
      setName("");
      setEmail("");
      if (json.temporaryPassword) {
        setTempPasswordTitle(`New user ${createdEmail} invited`);
        setTempPassword(json.temporaryPassword);
      }
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  const q = search.trim().toLowerCase();
  const visibleUsers = users.filter((u) => {
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    if (statusFilter !== "all" && u.status !== statusFilter) return false;
    if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
    return true;
  });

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
          <span>Invite User</span>
        </button>
      </div>

      <div className="rounded-2xl border border-border bg-[var(--admin-card)] shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              aria-label="Search users"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] py-2 pr-3 pl-9 text-xs text-text focus:border-brand-blue focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
              className="rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-semibold text-text focus:border-brand-blue focus:outline-none"
            >
              <option value="all">All Roles</option>
              <option value="super_admin">Super Admin</option>
              <option value="editor">Editor</option>
              <option value="author">Author</option>
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-semibold text-text focus:border-brand-blue focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="pending">Pending</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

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
              {visibleUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-muted">
                    No users match the selected filters.
                  </td>
                </tr>
              ) : (
                visibleUsers.map((u) => {
                  const isSelf = u.id === currentUserId;
                  const isLastActiveSuperAdmin =
                    u.role === "super_admin" && u.status === "active" && activeSuperAdminCount <= 1;
                  return (
                    <tr key={u.id} className="hover:bg-[var(--admin-card-subtle)]/60">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <AuthorAvatar src={u.avatar} name={u.name} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-heading text-sm font-bold text-text">
                              {u.name}{" "}
                              {isSelf && (
                                <span className="ml-1 text-[11px] font-medium text-brand-blue">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-muted">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role for ${u.name}`}
                          disabled={isSelf || isLastActiveSuperAdmin}
                          title={
                            isSelf
                              ? "You cannot change your own role."
                              : isLastActiveSuperAdmin
                                ? "At least one active Super Admin is required."
                                : undefined
                          }
                          value={u.role}
                          onChange={(e) =>
                            void handleRoleChange(u, e.target.value as UserRow["role"])
                          }
                          className={cn(
                            "rounded-lg border border-border bg-[var(--admin-card-subtle)] px-2.5 py-1 text-xs font-semibold text-text disabled:cursor-not-allowed disabled:opacity-60"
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
                        {u.status === "inactive" ? (
                          <span className="inline-flex items-center gap-1 rounded-pill bg-[var(--admin-status-red-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-status-red-text)]">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Access Disabled
                          </span>
                        ) : u.mustChangePassword ? (
                          <span className="rounded-pill bg-[var(--admin-status-amber-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-status-amber-text)]">
                            Temp Password Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-muted">
                            <ShieldCheck className="h-3.5 w-3.5 text-[var(--admin-status-green-text)]" />
                            Password Set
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
                          {!isSelf && !isLastActiveSuperAdmin && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleToggleStatus(u)}
                                title={u.status === "inactive" ? "Activate" : "Deactivate"}
                                aria-label={
                                  u.status === "inactive"
                                    ? `Activate ${u.name}`
                                    : `Deactivate ${u.name}`
                                }
                                className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)]"
                              >
                                {u.status === "inactive" ? (
                                  <UserCheck className="h-4 w-4 text-[var(--admin-status-green-text)]" />
                                ) : (
                                  <UserX className="h-4 w-4 text-brand-red" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(u)}
                                title="Delete user"
                                aria-label={`Delete ${u.name}`}
                                className="rounded-lg p-1.5 text-muted hover:bg-brand-red/10 hover:text-brand-red"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Invite User"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) setModalOpen(false);
          }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleInvite}
            className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-border bg-[var(--admin-card)] shadow-glass"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
              <h2 className="font-heading text-lg font-bold text-text">Invite User</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalOpen(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted hover:text-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
              <div>
                <label htmlFor="invite-name" className="mb-1 block text-xs font-semibold text-text">
                  Full Name *
                </label>
                <input
                  id="invite-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="invite-email"
                  className="mb-1 block text-xs font-semibold text-text"
                >
                  Email *
                </label>
                <input
                  id="invite-email"
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="invite-role" className="mb-1 block text-xs font-semibold text-text">
                  RBAC Role
                </label>
                <select
                  id="invite-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRow["role"])}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                >
                  <option value="author">Author</option>
                  <option value="editor">Editor</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </div>
            </div>
            <div className="flex shrink-0 justify-end gap-2 border-t border-border px-6 py-3.5">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand disabled:opacity-60"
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
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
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
                  aria-label="Copy temporary password"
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

      <AccountDeleteDialog
        open={Boolean(deleteTarget)}
        mode="user"
        targetSummary={deleteTarget}
        endpointBase="/api/admin/users"
        onClose={() => setDeleteTarget(null)}
        onDeleted={async (_id, reassignedCount) => {
          const deletedName = deleteTarget?.name || "User";
          setDeleteTarget(null);
          notify(
            reassignedCount > 0
              ? `Deleted ${deletedName} and reassigned ${reassignedCount} article(s).`
              : `User ${deletedName} deleted permanently.`,
            "success"
          );
          await refresh();
        }}
      />
    </div>
  );
}
