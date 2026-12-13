"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Edit3,
  FileWarning,
  GitMerge,
  Plus,
  Search,
  Tags,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { slugify } from "@/lib/editorial";
import { cn } from "@/lib/utils";
import { AdminStatCard, AdminStatusBadge } from "../components/AdminBadges";
import { useAdminFeedback } from "../components/AdminToast";

interface TagItem {
  id: string;
  name: string;
  nameHi?: string;
  slug: string;
  articleCount: number;
  lastUsedAt: string | null;
  status: "used" | "unused";
}

interface TagsPayload {
  items: TagItem[];
  stats: {
    totalTags: number;
    usedTags: number;
    unusedTags: number;
    growthPct: number;
  };
}

export function TagsManagerClient({ initialData }: { initialData: TagsPayload }) {
  const { notify, confirmAction } = useAdminFeedback();
  const [data, setData] = useState<TagsPayload>(initialData);
  const [tab, setTab] = useState<"all" | "used" | "unused">("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TagItem | null>(null);
  const [name, setName] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [slug, setSlug] = useState("");
  const [mergeTargetId, setMergeTargetId] = useState("");
  const [mergeModalOpen, setMergeModalOpen] = useState(false);

  async function refresh() {
    const res = await fetch("/api/admin/tags");
    if (res.ok) {
      setData((await res.json()) as TagsPayload);
      setSelected(new Set());
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    const url = editing ? `/api/admin/tags/${editing.id}` : "/api/admin/tags";
    const method = editing ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, nameHi: nameHi.trim(), slug: slug || slugify(name) }),
    });
    if (res.ok) {
      notify(editing ? "Tag updated." : "Tag created.", "success");
      setModalOpen(false);
      await refresh();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Failed to save tag.", "error");
    }
  }

  async function handleDelete(item: TagItem) {
    const ok = await confirmAction({
      title: `Delete "#${item.name}"?`,
      message: "Unused tag will be permanently removed.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/tags/${item.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Tag deleted.", "success");
      await refresh();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Delete blocked.", "error");
    }
  }

  async function handleMerge(e: FormEvent) {
    e.preventDefault();
    if (!mergeTargetId || selected.size === 0) return;
    const res = await fetch("/api/admin/tags/merge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sourceIds: Array.from(selected),
        targetId: mergeTargetId,
      }),
    });
    if (res.ok) {
      notify("Tags merged successfully.", "success");
      setMergeModalOpen(false);
      await refresh();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Merge failed.", "error");
    }
  }

  const q = search.trim().toLowerCase();
  const visible = data.items.filter((t) => {
    if (tab !== "all" && t.status !== tab) return false;
    if (q && !t.name.toLowerCase().includes(q) && !t.slug.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text md:text-3xl">Tags</h1>
          <p className="mt-0.5 text-sm text-muted">
            Create, merge, and organize tags for content discoverability.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setName("");
            setNameHi("");
            setSlug("");
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-on-brand shadow-card hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          <span>Add Tag</span>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          icon={<Tags className="h-5 w-5" />}
          tone="blue"
          value={data.stats.totalTags}
          label="Total Tags"
        />
        <AdminStatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="green"
          value={data.stats.usedTags}
          label="Used Tags"
        />
        <AdminStatCard
          icon={<FileWarning className="h-5 w-5" />}
          tone="amber"
          value={data.stats.unusedTags}
          label="Unused Tags"
        />
        <AdminStatCard
          icon={<TrendingUp className="h-5 w-5" />}
          tone="purple"
          value={`+${data.stats.growthPct}%`}
          label="Tag Usage (30 days)"
        />
      </div>

      <div className="rounded-2xl border border-border bg-[var(--admin-card)] shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "used", "unused"] as const).map((t) => {
              const count =
                t === "all"
                  ? data.stats.totalTags
                  : t === "used"
                    ? data.stats.usedTags
                    : data.stats.unusedTags;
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
                  {t} Tags ({count})
                </button>
              );
            })}

            {selected.size >= 1 && (
              <button
                type="button"
                onClick={() => {
                  setMergeTargetId(data.items[0]?.id || "");
                  setMergeModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--admin-status-purple-bg)] px-3 py-1.5 text-xs font-semibold text-[var(--admin-status-purple-text)]"
              >
                <GitMerge className="h-3.5 w-3.5" />
                <span>Merge ({selected.size})</span>
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tags by name..."
              className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] py-2 pr-3 pl-9 text-xs text-text focus:border-brand-blue focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-[var(--admin-card-subtle)] text-xs font-semibold text-muted">
                <th className="w-10 px-4 py-3" />
                <th className="px-4 py-3">Tag</th>
                <th className="px-4 py-3">Articles</th>
                <th className="px-4 py-3">Last Used</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visible.map((tag) => (
                <tr key={tag.id} className="hover:bg-[var(--admin-card-subtle)]/60">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selected.has(tag.id)}
                      onChange={() =>
                        setSelected((prev) => {
                          const next = new Set(prev);
                          if (next.has(tag.id)) next.delete(tag.id);
                          else next.add(tag.id);
                          return next;
                        })
                      }
                      aria-label={`Select tag ${tag.name}`}
                      className="h-4 w-4 rounded accent-brand-blue"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex rounded-pill bg-[var(--admin-status-blue-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-status-blue-text)]">
                      # {tag.name}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-text">{tag.articleCount}</td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {tag.lastUsedAt
                      ? new Date(tag.lastUsedAt).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "Never"}
                  </td>
                  <td className="px-4 py-3">
                    <AdminStatusBadge status={tag.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(tag);
                          setName(tag.name);
                          setNameHi(tag.nameHi ?? "");
                          setSlug(tag.slug);
                          setModalOpen(true);
                        }}
                        aria-label={`Edit ${tag.name}`}
                        className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)] hover:text-brand-blue"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(tag)}
                        aria-label={`Delete ${tag.name}`}
                        className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-status-red-bg)] hover:text-brand-red"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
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
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-6 shadow-glass"
          >
            <h2 className="font-heading text-lg font-bold text-text">
              {editing ? `Edit #${editing.name}` : "Add Tag"}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Name (EN) *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (!editing) setSlug(slugify(e.target.value));
                  }}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Name (HI)</label>
                <input
                  lang="hi"
                  value={nameHi}
                  onChange={(e) => setNameHi(e.target.value)}
                  placeholder="उदा. संसद, अर्थव्यवस्था..."
                  className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Slug</label>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand"
              >
                Save Tag
              </button>
            </div>
          </form>
        </div>
      )}

      {mergeModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-bg/70 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleMerge}
            className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-6 shadow-glass"
          >
            <h2 className="font-heading text-lg font-bold text-text">Merge Selected Tags</h2>
            <p className="text-xs text-muted">
              Choose the destination tag. All articles using the selected tags will point here:
            </p>
            <select
              value={mergeTargetId}
              onChange={(e) => setMergeTargetId(e.target.value)}
              className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
            >
              {data.items.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.name} ({t.articleCount})
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMergeModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand"
              >
                Merge Tags
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
