"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Plus,
  Search,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { cn } from "@/lib/utils";
import { AdminStatCard, AdminStatusBadge } from "../components/AdminBadges";
import { useAdminFeedback } from "../components/AdminToast";
import { ProfilePhotoUploader } from "../components/ProfilePhotoUploader";

interface AuthorRow {
  id: string;
  name: string;
  nameHi?: string;
  slug: string;
  email: string;
  role: "super_admin" | "editor" | "author";
  status: "active" | "pending" | "inactive";
  avatar: string;
  bio: string;
  bioHi?: string;
  authorTitle: string;
  authorTitleHi?: string;
  socials?: {
    x?: string;
    instagram?: string;
    linkedin?: string;
  };
  joinedAt: string;
  articleCount: number;
  totalViews: number;
}

interface AuthorsPayload {
  items: AuthorRow[];
  stats: {
    totalAuthors: number;
    activeAuthors: number;
    pendingAuthors: number;
    inactiveAuthors: number;
  };
}

export function AuthorsManagerClient({
  initialData,
  canEditUsers,
}: {
  initialData: AuthorsPayload;
  canEditUsers: boolean;
}) {
  const { notify } = useAdminFeedback();
  const [data, setData] = useState<AuthorsPayload>(initialData);
  const [tab, setTab] = useState<"all" | "active" | "pending" | "inactive">("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AuthorRow | null>(null);
  const [tempPasswordShown, setTempPasswordShown] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [slug, setSlug] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"super_admin" | "editor" | "author">("author");
  const [status, setStatus] = useState<"active" | "pending" | "inactive">("active");
  const [authorTitle, setAuthorTitle] = useState("Correspondent");
  const [authorTitleHi, setAuthorTitleHi] = useState("");
  const [bio, setBio] = useState("");
  const [bioHi, setBioHi] = useState("");
  const [avatar, setAvatar] = useState("");
  const [socialX, setSocialX] = useState("");
  const [socialInstagram, setSocialInstagram] = useState("");
  const [socialLinkedin, setSocialLinkedin] = useState("");
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const res = await fetch("/api/admin/authors");
    if (res.ok) setData((await res.json()) as AuthorsPayload);
  }

  function openCreate() {
    setEditing(null);
    setName("");
    setNameHi("");
    setSlug("");
    setEmail("");
    setRole("author");
    setStatus("active");
    setAuthorTitle("Correspondent");
    setAuthorTitleHi("");
    setBio("");
    setBioHi("");
    setAvatar("");
    setSocialX("");
    setSocialInstagram("");
    setSocialLinkedin("");
    setTempPasswordShown(null);
    setModalOpen(true);
  }

  function openEdit(author: AuthorRow) {
    setEditing(author);
    setName(author.name);
    setNameHi(author.nameHi || "");
    setSlug(author.slug);
    setEmail(author.email);
    setRole(author.role);
    setStatus(author.status);
    setAuthorTitle(author.authorTitle);
    setAuthorTitleHi(author.authorTitleHi || "");
    setBio(author.bio);
    setBioHi(author.bioHi || "");
    setAvatar(author.avatar || "");
    setSocialX(author.socials?.x || "");
    setSocialInstagram(author.socials?.instagram || "");
    setSocialLinkedin(author.socials?.linkedin || "");
    setTempPasswordShown(null);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/admin/authors/${editing.id}` : "/api/admin/authors";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          nameHi: nameHi.trim(),
          slug: slug.trim() || undefined,
          email,
          role,
          status,
          authorTitle,
          authorTitleHi: authorTitleHi.trim(),
          bio,
          bioHi: bioHi.trim(),
          avatar,
          socials: {
            x: socialX.trim(),
            instagram: socialInstagram.trim(),
            linkedin: socialLinkedin.trim(),
          },
        }),
      });
      const json = (await res.json()) as {
        temporaryPassword?: string;
        error?: string;
      };
      if (!res.ok) {
        notify(json.error || "Failed to save author.", "error");
        return;
      }
      if (json.temporaryPassword) {
        setTempPasswordShown(json.temporaryPassword);
      } else {
        setModalOpen(false);
      }
      notify(editing ? "Author updated." : "Author invited cleanly.", "success");
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(author: AuthorRow) {
    const nextStatus = author.status === "inactive" ? "active" : "inactive";
    const res = await fetch(`/api/admin/authors/${author.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      notify(`${author.name} is now ${nextStatus}.`, "success");
      await refresh();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Update failed.", "error");
    }
  }

  const q = search.trim().toLowerCase();
  const visible = data.items.filter((a) => {
    if (tab !== "all" && a.status !== tab) return false;
    if (q && !a.name.toLowerCase().includes(q) && !a.email.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text md:text-3xl">Authors</h1>
          <p className="mt-0.5 text-sm text-muted">
            Manage journalists, editors, correspondents, and contributors.
          </p>
        </div>

        {canEditUsers && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-on-brand shadow-card hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            <span>Add Author</span>
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          icon={<Users className="h-5 w-5" />}
          tone="blue"
          value={data.stats.totalAuthors}
          label="Total Authors"
        />
        <AdminStatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="green"
          value={data.stats.activeAuthors}
          label="Active Authors"
        />
        <AdminStatCard
          icon={<Clock className="h-5 w-5" />}
          tone="amber"
          value={data.stats.pendingAuthors}
          label="Pending Approval"
        />
        <AdminStatCard
          icon={<UserX className="h-5 w-5" />}
          tone="purple"
          value={data.stats.inactiveAuthors}
          label="Inactive Authors"
        />
      </div>

      <div className="rounded-2xl border border-border bg-[var(--admin-card)] shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="flex flex-wrap gap-1.5">
            {(["all", "active", "pending", "inactive"] as const).map((t) => {
              const count =
                t === "all"
                  ? data.stats.totalAuthors
                  : t === "active"
                    ? data.stats.activeAuthors
                    : t === "pending"
                      ? data.stats.pendingAuthors
                      : data.stats.inactiveAuthors;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold capitalize",
                    tab === t
                      ? "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
                      : "text-muted hover:text-text"
                  )}
                >
                  {t} ({count})
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search authors by name or email..."
              className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] py-2 pr-3 pl-9 text-xs text-text focus:border-brand-blue focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-[var(--admin-card-subtle)] text-xs font-semibold text-muted">
                <th className="px-4 py-3">Author</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Articles</th>
                <th className="px-4 py-3">Total Views</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Status</th>
                {canEditUsers && <th className="px-4 py-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visible.map((author) => (
                <tr key={author.id} className="hover:bg-[var(--admin-card-subtle)]/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <AuthorAvatar src={author.avatar} name={author.name} size="sm" />
                      <div>
                        <p className="font-heading text-sm font-bold text-text">{author.name}</p>
                        <p className="text-xs text-muted">{author.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-pill bg-[var(--admin-status-blue-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-status-blue-text)]">
                      {author.authorTitle}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-text">
                    {author.articleCount}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-text">
                    {author.totalViews.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {new Date(author.joinedAt).toLocaleDateString("en-IN", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge status={author.status} />
                  </td>
                  {canEditUsers && (
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(author)}
                          aria-label={`Edit ${author.name}`}
                          className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)] hover:text-brand-blue"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(author)}
                          title={author.status === "inactive" ? "Activate" : "Deactivate"}
                          className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)]"
                        >
                          {author.status === "inactive" ? (
                            <UserCheck className="h-4 w-4 text-[var(--admin-status-green-text)]" />
                          ) : (
                            <UserX className="h-4 w-4 text-brand-red" />
                          )}
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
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
          <div className="w-full max-w-lg rounded-2xl border border-border bg-[var(--admin-card)] p-6 shadow-glass">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-text">
                {editing ? `Edit ${editing.name}` : "Invite New Author"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>

            {tempPasswordShown ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-[var(--admin-status-green-text)]/30 bg-[var(--admin-status-green-bg)] p-4">
                  <p className="text-xs font-bold text-[var(--admin-status-green-text)]">
                    Author created! Temporary password (shown ONCE):
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--admin-card)] px-3 py-2 font-mono text-sm font-bold text-text">
                    <span>{tempPasswordShown}</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(tempPasswordShown);
                        notify("Temporary password copied.", "info");
                      }}
                      className="text-brand-blue"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-full rounded-xl bg-brand-blue py-2 text-xs font-semibold text-on-brand"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSave} className="space-y-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text">Name *</label>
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
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text">RBAC Role</label>
                    <select
                      value={role}
                      onChange={(e) => setRole(e.target.value as typeof role)}
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                    >
                      <option value="author">Author</option>
                      <option value="editor">Editor</option>
                      <option value="super_admin">Super Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text">Status</label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as typeof status)}
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                    >
                      <option value="active">Active</option>
                      <option value="pending">Pending</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text">
                      Byline Title
                    </label>
                    <input
                      value={authorTitle}
                      onChange={(e) => setAuthorTitle(e.target.value)}
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-text">
                    Profile Slug (URL: /author/{slug || "name"})
                  </label>
                  <input
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="auto-generated-from-name"
                    className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-text">Short Bio</label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                  />
                </div>

                <div className="space-y-3 rounded-xl border border-border bg-[var(--admin-card-subtle)]/50 p-3">
                  <p className="text-[11px] font-bold tracking-wider text-muted uppercase">
                    Hindi Author Profile (Optional, Manual)
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-text">
                        Name (HI)
                      </label>
                      <input
                        lang="hi"
                        value={nameHi}
                        onChange={(e) => setNameHi(e.target.value)}
                        placeholder="हिन्दी नाम"
                        className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-text">
                        Byline Title (HI)
                      </label>
                      <input
                        lang="hi"
                        value={authorTitleHi}
                        onChange={(e) => setAuthorTitleHi(e.target.value)}
                        placeholder="जैसे: संपादकीय संवाददाता"
                        className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text">
                      Short Bio (HI)
                    </label>
                    <textarea
                      lang="hi"
                      rows={2}
                      value={bioHi}
                      onChange={(e) => setBioHi(e.target.value)}
                      placeholder="लेखक का संक्षिप्त हिन्दी परिचय..."
                      className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text"
                    />
                  </div>
                </div>

                <ProfilePhotoUploader
                  value={avatar}
                  name={name || editing?.name || "Author"}
                  onChange={setAvatar}
                  onError={(msg) => notify(msg, "error")}
                  onSuccess={(msg) => notify(msg, "success")}
                />

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text">
                      X / Twitter
                    </label>
                    <input
                      type="url"
                      value={socialX}
                      onChange={(e) => setSocialX(e.target.value)}
                      placeholder="https://x.com/..."
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text">Instagram</label>
                    <input
                      type="url"
                      value={socialInstagram}
                      onChange={(e) => setSocialInstagram(e.target.value)}
                      placeholder="https://instagram.com/..."
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text">LinkedIn</label>
                    <input
                      type="url"
                      value={socialLinkedin}
                      onChange={(e) => setSocialLinkedin(e.target.value)}
                      placeholder="https://linkedin.com/in/..."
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
                    {saving ? "Saving..." : editing ? "Save Changes" : "Invite Author"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
