"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { cn } from "@/lib/utils";
import { AccountDeleteDialog } from "../components/AccountDeleteDialog";
import { AdminStatCard, AdminStatusBadge } from "../components/AdminBadges";
import { useAdminFeedback } from "../components/AdminToast";
import { ProfilePhotoUploader } from "../components/ProfilePhotoUploader";

interface AuthorRow {
  id: string;
  name: string;
  nameHi?: string;
  slug: string;
  email: string;
  publicEmail?: string;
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
    facebook?: string;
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
  currentUserId = "",
}: {
  initialData: AuthorsPayload;
  canEditUsers: boolean;
  currentUserId?: string;
}) {
  const { notify, confirmAction } = useAdminFeedback();
  const [data, setData] = useState<AuthorsPayload>(initialData);
  const [tab, setTab] = useState<"all" | "active" | "pending" | "inactive">("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AuthorRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AuthorRow | null>(null);
  const [tempPasswordShown, setTempPasswordShown] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [slug, setSlug] = useState("");
  const [email, setEmail] = useState("");
  const [publicEmail, setPublicEmail] = useState("");
  const [role, setRole] = useState<"super_admin" | "editor" | "author">("author");
  const [status, setStatus] = useState<"active" | "pending" | "inactive">("active");
  const [authorTitle, setAuthorTitle] = useState("Correspondent");
  const [avatar, setAvatar] = useState("");
  const [bio, setBio] = useState("");
  const [bioHi, setBioHi] = useState("");
  const [socialInstagram, setSocialInstagram] = useState("");
  const [socialX, setSocialX] = useState("");
  const [socialLinkedin, setSocialLinkedin] = useState("");
  const [socialFacebook, setSocialFacebook] = useState("");
  const [profileDetailsOpen, setProfileDetailsOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const activeSuperAdminCount = data.items.filter(
    (u) => u.role === "super_admin" && u.status === "active"
  ).length;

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
    setPublicEmail("");
    setRole("author");
    setStatus("active");
    setAuthorTitle("Correspondent");
    setAvatar("");
    setBio("");
    setBioHi("");
    setSocialInstagram("");
    setSocialX("");
    setSocialLinkedin("");
    setSocialFacebook("");
    setProfileDetailsOpen(false);
    setAdvancedOpen(false);
    setDirty(false);
    setTempPasswordShown(null);
    setModalOpen(true);
  }

  function openEdit(author: AuthorRow) {
    setEditing(author);
    setName(author.name);
    setNameHi(author.nameHi || "");
    setSlug(author.slug);
    setEmail(author.email);
    setPublicEmail(author.publicEmail || "");
    setRole(author.role);
    setStatus(author.status);
    setAuthorTitle(author.authorTitle?.trim() || "Correspondent");
    setAvatar(author.avatar || "");
    setBio(author.bio || "");
    setBioHi(author.bioHi || "");
    setSocialInstagram(author.socials?.instagram || "");
    setSocialX(author.socials?.x || "");
    setSocialLinkedin(author.socials?.linkedin || "");
    setSocialFacebook(author.socials?.facebook || "");
    setProfileDetailsOpen(
      Boolean(
        author.bio?.trim() ||
        author.bioHi?.trim() ||
        author.publicEmail?.trim() ||
        author.socials?.instagram ||
        author.socials?.x ||
        author.socials?.linkedin ||
        author.socials?.facebook
      )
    );
    setAdvancedOpen(false);
    setDirty(false);
    setTempPasswordShown(null);
    setModalOpen(true);
  }

  async function requestCloseModal() {
    if (saving) return;
    if (dirty && !tempPasswordShown) {
      const ok = await confirmAction({
        title: "Discard unsaved changes?",
        message: "You have unsaved changes to this author profile.",
        confirmLabel: "Discard",
        destructive: true,
      });
      if (!ok) return;
    }
    setModalOpen(false);
  }

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        void requestCloseModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalOpen, dirty, saving, tempPasswordShown]);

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
          name: name.trim(),
          nameHi: nameHi.trim(),
          ...(slug.trim() ? { slug: slug.trim() } : {}),
          email: email.trim(),
          publicEmail: publicEmail.trim(),
          role,
          status,
          authorTitle: authorTitle.trim() || "Correspondent",
          avatar,
          bio: bio.trim(),
          bioHi: bioHi.trim(),
          socials: {
            instagram: socialInstagram.trim(),
            x: socialX.trim(),
            linkedin: socialLinkedin.trim(),
            facebook: socialFacebook.trim(),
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
      setDirty(false);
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
    if (nextStatus === "inactive") {
      const ok = await confirmAction({
        title: `Deactivate ${author.name}?`,
        message: "Deactivated authors cannot sign in, while their published articles remain live.",
        confirmLabel: "Deactivate",
        destructive: true,
      });
      if (!ok) return;
    }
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
            Manage newsroom journalists, contributors, and public editorial designations.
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
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `All Authors (${data.stats.totalAuthors})` },
                { id: "active", label: `Active (${data.stats.activeAuthors})` },
                { id: "pending", label: `Pending (${data.stats.pendingAuthors})` },
                { id: "inactive", label: `Inactive (${data.stats.inactiveAuthors})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  tab === t.id
                    ? "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
                    : "text-muted hover:text-text"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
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
              {visible.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEditUsers ? 7 : 6}
                    className="px-4 py-10 text-center text-xs text-muted"
                  >
                    No authors match this filter.
                  </td>
                </tr>
              ) : (
                visible.map((author) => (
                  <tr key={author.id} className="hover:bg-[var(--admin-card-subtle)]/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <AuthorAvatar src={author.avatar} name={author.name} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-heading text-sm font-bold text-text">
                            {author.name}
                          </p>
                          <p className="truncate text-xs text-muted">{author.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-pill bg-[var(--admin-status-blue-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-status-blue-text)] capitalize">
                        {author.role.replace("_", " ")}
                      </span>
                      <p className="mt-1 text-[11px] font-medium text-muted">
                        {author.authorTitle?.trim() || "Correspondent"}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-text">{author.articleCount}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-text">
                      {author.totalViews.toLocaleString("en-IN")}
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
                          <Link
                            href={`/author/${author.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="View public profile"
                            aria-label={`View profile for ${author.name}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)] hover:text-text"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(author)}
                            title="Edit author"
                            aria-label={`Edit ${author.name}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)] hover:text-brand-blue"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleActive(author)}
                            title={author.status === "inactive" ? "Activate" : "Deactivate"}
                            aria-label={
                              author.status === "inactive"
                                ? `Activate ${author.name}`
                                : `Deactivate ${author.name}`
                            }
                            className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)]"
                          >
                            {author.status === "inactive" ? (
                              <UserCheck className="h-4 w-4 text-[var(--admin-status-green-text)]" />
                            ) : (
                              <UserX className="h-4 w-4 text-brand-red" />
                            )}
                          </button>
                          {author.id !== currentUserId &&
                            !(
                              author.role === "super_admin" &&
                              author.status === "active" &&
                              activeSuperAdminCount <= 1
                            ) && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(author)}
                                title="Delete author"
                                aria-label={`Delete ${author.name}`}
                                className="rounded-lg p-1.5 text-muted hover:bg-brand-red/10 hover:text-brand-red"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editing ? `Edit ${editing.name}` : "Add New Author"}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) void requestCloseModal();
          }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-[var(--admin-card)] shadow-glass">
            {/* Sticky Modal Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
              <h2 className="font-heading text-lg font-bold text-text">
                {editing ? `Edit ${editing.name}` : "Add New Author"}
              </h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => void requestCloseModal()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted hover:bg-[var(--admin-card-subtle)] hover:text-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {tempPasswordShown ? (
              <div className="space-y-4 p-6">
                <div className="rounded-xl border border-[var(--admin-status-green-text)]/30 bg-[var(--admin-status-green-bg)] p-4">
                  <p className="text-xs font-bold text-[var(--admin-status-green-text)]">
                    Author created! Temporary password (shown ONCE):
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-[var(--admin-card)] px-3 py-2 font-mono text-sm font-bold text-text">
                    <span>{tempPasswordShown}</span>
                    <button
                      type="button"
                      aria-label="Copy temporary password"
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
                  className="w-full rounded-xl bg-brand-blue py-2.5 text-xs font-semibold text-on-brand"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
                {/* Scrollable Body */}
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="author-name-en"
                        className="mb-1 block text-xs font-semibold text-text"
                      >
                        Name (English) *
                      </label>
                      <input
                        id="author-name-en"
                        required
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="author-name-hi"
                        className="mb-1 block text-xs font-semibold text-text"
                      >
                        Name (Hindi / हिन्दी)
                      </label>
                      <input
                        id="author-name-hi"
                        lang="hi"
                        value={nameHi}
                        onChange={(e) => {
                          setNameHi(e.target.value);
                          setDirty(true);
                        }}
                        placeholder="हिन्दी नाम (वैकल्पिक)"
                        className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-1">
                      <label
                        htmlFor="author-email"
                        className="mb-1 block text-xs font-semibold text-text"
                      >
                        Email *
                      </label>
                      <input
                        id="author-email"
                        required
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setDirty(true);
                        }}
                        className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="author-role"
                        className="mb-1 block text-xs font-semibold text-text"
                      >
                        Role
                      </label>
                      <select
                        id="author-role"
                        value={role}
                        onChange={(e) => {
                          setRole(e.target.value as typeof role);
                          setDirty(true);
                        }}
                        className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                      >
                        <option value="author">Author</option>
                        <option value="editor">Editor</option>
                        <option value="super_admin">Super Admin</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="author-status"
                        className="mb-1 block text-xs font-semibold text-text"
                      >
                        Status
                      </label>
                      <select
                        id="author-status"
                        value={status}
                        onChange={(e) => {
                          setStatus(e.target.value as typeof status);
                          setDirty(true);
                        }}
                        className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                      >
                        <option value="active">Active</option>
                        <option value="pending">Pending</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="author-designation"
                      className="mb-1 block text-xs font-semibold text-text"
                    >
                      Designation
                    </label>
                    <input
                      id="author-designation"
                      list="author-designation-presets"
                      maxLength={80}
                      value={authorTitle}
                      onChange={(e) => {
                        setAuthorTitle(e.target.value);
                        setDirty(true);
                      }}
                      placeholder="Correspondent"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                    />
                    <datalist id="author-designation-presets">
                      <option value="Correspondent" />
                      <option value="Senior Correspondent" />
                      <option value="Editor" />
                      <option value="Senior Editor" />
                      <option value="Chief Correspondent" />
                    </datalist>
                  </div>

                  <ProfilePhotoUploader
                    value={avatar}
                    name={name || editing?.name || "Author"}
                    onChange={(nextAvatar) => {
                      setAvatar(nextAvatar);
                      setDirty(true);
                    }}
                    onError={(msg) => notify(msg, "error")}
                    onSuccess={(msg) => notify(msg, "success")}
                  />

                  <div className="border-t border-border pt-2">
                    <button
                      type="button"
                      aria-expanded={profileDetailsOpen}
                      onClick={() => setProfileDetailsOpen((v) => !v)}
                      className="flex w-full items-center justify-between text-xs font-semibold text-text hover:text-brand-blue"
                    >
                      <span>Profile Details (About Author, Public Email &amp; Socials)</span>
                      <ChevronDown
                        className={cn(
                          "h-3.5 w-3.5 transition-transform",
                          profileDetailsOpen && "rotate-180"
                        )}
                      />
                    </button>
                    {profileDetailsOpen && (
                      <div className="mt-3 space-y-3 rounded-xl border border-border bg-[var(--admin-card-subtle)]/50 p-3.5">
                        <div>
                          <label
                            htmlFor="author-bio-en"
                            className="mb-1 block text-[11px] font-semibold text-text"
                          >
                            About Author (English)
                          </label>
                          <textarea
                            id="author-bio-en"
                            rows={4}
                            value={bio}
                            onChange={(e) => {
                              setBio(e.target.value);
                              setDirty(true);
                            }}
                            placeholder="Optional editorial biography displayed in the author profile About section..."
                            className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs leading-relaxed text-text focus:border-brand-blue focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="author-bio-hi"
                            className="mb-1 block text-[11px] font-semibold text-text"
                          >
                            About Author (Hindi / हिन्दी)
                          </label>
                          <textarea
                            id="author-bio-hi"
                            lang="hi"
                            rows={3}
                            value={bioHi}
                            onChange={(e) => {
                              setBioHi(e.target.value);
                              setDirty(true);
                            }}
                            placeholder="हिन्दी परिचय (खाली छोड़ने पर ऑटो-अनुवाद प्रयास किया जाएगा)"
                            className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs leading-relaxed text-text focus:border-brand-blue focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="author-public-email"
                            className="mb-1 block text-[11px] font-semibold text-text"
                          >
                            Public Contact Email (Optional — separate from login email)
                          </label>
                          <input
                            id="author-public-email"
                            type="email"
                            value={publicEmail}
                            onChange={(e) => {
                              setPublicEmail(e.target.value);
                              setDirty(true);
                            }}
                            placeholder="Optional public contact email"
                            className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                          />
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="author-social-instagram"
                              className="mb-1 block text-[11px] font-semibold text-text"
                            >
                              Instagram URL
                            </label>
                            <input
                              id="author-social-instagram"
                              type="url"
                              value={socialInstagram}
                              onChange={(e) => {
                                setSocialInstagram(e.target.value);
                                setDirty(true);
                              }}
                              placeholder="https://www.instagram.com/..."
                              className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="author-social-x"
                              className="mb-1 block text-[11px] font-semibold text-text"
                            >
                              X URL
                            </label>
                            <input
                              id="author-social-x"
                              type="url"
                              value={socialX}
                              onChange={(e) => {
                                setSocialX(e.target.value);
                                setDirty(true);
                              }}
                              placeholder="https://x.com/..."
                              className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="author-social-linkedin"
                              className="mb-1 block text-[11px] font-semibold text-text"
                            >
                              LinkedIn URL
                            </label>
                            <input
                              id="author-social-linkedin"
                              type="url"
                              value={socialLinkedin}
                              onChange={(e) => {
                                setSocialLinkedin(e.target.value);
                                setDirty(true);
                              }}
                              placeholder="https://www.linkedin.com/in/..."
                              className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="author-social-facebook"
                              className="mb-1 block text-[11px] font-semibold text-text"
                            >
                              Facebook URL
                            </label>
                            <input
                              id="author-social-facebook"
                              type="url"
                              value={socialFacebook}
                              onChange={(e) => {
                                setSocialFacebook(e.target.value);
                                setDirty(true);
                              }}
                              placeholder="https://www.facebook.com/..."
                              className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="border-t border-border pt-2">
                    <button
                      type="button"
                      aria-expanded={advancedOpen}
                      onClick={() => setAdvancedOpen((v) => !v)}
                      className="flex w-full items-center justify-between text-xs font-semibold text-muted hover:text-text"
                    >
                      <span>Advanced URL slug</span>
                      <ChevronDown
                        className={cn(
                          "h-3.5 w-3.5 transition-transform",
                          advancedOpen && "rotate-180"
                        )}
                      />
                    </button>
                    {advancedOpen && (
                      <div className="mt-2">
                        <label
                          htmlFor="author-slug"
                          className="mb-1 block text-[11px] font-semibold text-muted"
                        >
                          Profile Slug (/author/{slug || "auto-generated"})
                        </label>
                        <input
                          id="author-slug"
                          value={slug}
                          onChange={(e) => {
                            setSlug(e.target.value.toLowerCase());
                            setDirty(true);
                          }}
                          placeholder="auto-generated-from-name"
                          className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Sticky Modal Footer */}
                <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-[var(--admin-card)] px-6 py-3.5">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void requestCloseModal()}
                    className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand hover:opacity-95 disabled:opacity-60"
                  >
                    {saving ? "Saving..." : editing ? "Save Changes" : "Invite Author"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <AccountDeleteDialog
        open={Boolean(deleteTarget)}
        mode="author"
        targetSummary={deleteTarget}
        endpointBase="/api/admin/authors"
        onClose={() => setDeleteTarget(null)}
        onDeleted={async (_id, reassignedCount) => {
          const deletedName = deleteTarget?.name || "Author";
          setDeleteTarget(null);
          notify(
            reassignedCount > 0
              ? `Deleted ${deletedName} and reassigned ${reassignedCount} article(s).`
              : `Author ${deletedName} deleted permanently.`,
            "success"
          );
          await refresh();
        }}
      />
    </div>
  );
}
