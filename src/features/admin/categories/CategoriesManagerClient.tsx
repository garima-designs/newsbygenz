"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  FileText,
  FolderKanban,
  GripVertical,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { slugify } from "@/lib/editorial";
import { cn } from "@/lib/utils";
import { AdminStatCard, AdminStatusBadge } from "../components/AdminBadges";
import { useAdminFeedback } from "../components/AdminToast";

interface CategoryItem {
  id: string;
  slug: string;
  label: string;
  labelHi: string;
  description: string;
  descriptionHi?: string;
  coverImage: string;
  color?: string;
  showInNav?: boolean;
  showOnHomepage?: boolean;
  legacySlugs?: string[];
  status: "active" | "inactive";
  order: number;
  subTags: string[];
  articleCount: number;
  totalViews: number;
}

interface CategoriesPayload {
  items: CategoryItem[];
  stats: {
    totalCategories: number;
    activeCategories: number;
    inactiveCategories: number;
    totalSubcategories: number;
    totalArticles: number;
    totalViews: number;
  };
}

export function CategoriesManagerClient({ initialData }: { initialData: CategoriesPayload }) {
  const { notify, confirmAction } = useAdminFeedback();
  const [data, setData] = useState<CategoriesPayload>(initialData);
  const [tab, setTab] = useState<"all" | "inactive">("all");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryItem | null>(null);

  const [label, setLabel] = useState("");
  const [labelHi, setLabelHi] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionHi, setDescriptionHi] = useState("");
  const [coverImage, setCoverImage] = useState("/brand/logo-app-icon.png");
  const [color, setColor] = useState("#0d44dc");
  const [showInNav, setShowInNav] = useState(true);
  const [showOnHomepage, setShowOnHomepage] = useState(true);
  const [legacySlugsText, setLegacySlugsText] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [order, setOrder] = useState(1);
  const [subTags, setSubTags] = useState<string[]>([]);
  const [newSubTag, setNewSubTag] = useState("");
  const [saving, setSaving] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  // Reassignment modal state when deleting non-empty category
  const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
  const [reassignSlug, setReassignSlug] = useState("");

  async function refreshList() {
    const res = await fetch("/api/admin/categories");
    if (res.ok) setData((await res.json()) as CategoriesPayload);
  }

  function openCreate() {
    setEditing(null);
    setLabel("");
    setLabelHi("");
    setSlug("");
    setDescription("");
    setDescriptionHi("");
    setCoverImage("/brand/logo-app-icon.png");
    setColor("#0d44dc");
    setShowInNav(true);
    setShowOnHomepage(true);
    setLegacySlugsText("");
    setStatus("active");
    setOrder(data.items.length + 1);
    setSubTags([]);
    setModalOpen(true);
  }

  function openEdit(cat: CategoryItem) {
    setEditing(cat);
    setLabel(cat.label);
    setLabelHi(cat.labelHi);
    setSlug(cat.slug);
    setDescription(cat.description);
    setDescriptionHi(cat.descriptionHi || "");
    setCoverImage(cat.coverImage);
    setColor(cat.color || "#0d44dc");
    setShowInNav(cat.showInNav !== false);
    setShowOnHomepage(cat.showOnHomepage !== false);
    setLegacySlugsText((cat.legacySlugs ?? []).join(", "));
    setStatus(cat.status);
    setOrder(cat.order);
    setSubTags(cat.subTags);
    setModalOpen(true);
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/admin/categories/${editing.id}` : "/api/admin/categories";
      const method = editing ? "PATCH" : "POST";
      const parsedLegacy = legacySlugsText
        .split(",")
        .map((s) => slugify(s))
        .filter(Boolean);
      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          label,
          labelHi,
          slug: slug || slugify(label),
          description,
          descriptionHi,
          coverImage,
          color,
          showInNav,
          showOnHomepage,
          legacySlugs: parsedLegacy,
          status,
          order,
          subTags,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        notify(json.error || "Save failed.", "error");
        return;
      }
      notify(editing ? "Category updated." : "Category created.", "success");
      setModalOpen(false);
      await refreshList();
    } finally {
      setSaving(false);
    }
  }

  async function handleMoveOrder(cat: CategoryItem, delta: -1 | 1) {
    const nextOrder = Math.max(0, cat.order + delta);
    const res = await fetch(`/api/admin/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: cat.slug,
        label: cat.label,
        labelHi: cat.labelHi,
        description: cat.description,
        descriptionHi: cat.descriptionHi || "",
        coverImage: cat.coverImage,
        color: cat.color || "#0d44dc",
        showInNav: cat.showInNav !== false,
        showOnHomepage: cat.showOnHomepage !== false,
        legacySlugs: cat.legacySlugs ?? [],
        status: cat.status,
        order: nextOrder,
        subTags: cat.subTags,
      }),
    });
    if (res.ok) {
      await refreshList();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Could not reorder category.", "error");
    }
  }

  async function handleToggleStatus(cat: CategoryItem) {
    const nextStatus = cat.status === "active" ? "inactive" : "active";
    const res = await fetch(`/api/admin/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug: cat.slug,
        label: cat.label,
        labelHi: cat.labelHi,
        description: cat.description,
        descriptionHi: cat.descriptionHi || "",
        coverImage: cat.coverImage,
        color: cat.color || "#0d44dc",
        showInNav: cat.showInNav !== false,
        showOnHomepage: cat.showOnHomepage !== false,
        legacySlugs: cat.legacySlugs ?? [],
        status: nextStatus,
        order: cat.order,
        subTags: cat.subTags,
      }),
    });
    if (res.ok) {
      notify(`${cat.label} marked ${nextStatus}.`, "success");
      await refreshList();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Could not update category status.", "error");
    }
  }

  async function handleDelete(cat: CategoryItem) {
    if (cat.articleCount > 0) {
      const other = data.items.find((c) => c.id !== cat.id);
      setReassignSlug(other?.slug || "");
      setDeleteTarget(cat);
      return;
    }
    const ok = await confirmAction({
      title: `Delete "${cat.label}"?`,
      message: "This empty category will be permanently deleted.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
    const res = await fetch(`/api/admin/categories/${cat.id}`, { method: "DELETE" });
    if (res.ok) {
      notify("Category deleted.", "success");
      await refreshList();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Delete failed.", "error");
    }
  }

  async function confirmReassignDelete() {
    if (!deleteTarget || !reassignSlug) return;
    const res = await fetch(
      `/api/admin/categories/${deleteTarget.id}?reassignTo=${encodeURIComponent(reassignSlug)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      notify(`Reassigned articles and deleted "${deleteTarget.label}".`, "success");
      setDeleteTarget(null);
      await refreshList();
    } else {
      const j = (await res.json().catch(() => ({}))) as { error?: string };
      notify(j.error || "Could not delete category.", "error");
    }
  }

  async function handleDropReorder(targetId: string) {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      return;
    }
    const current = [...data.items];
    const fromIdx = current.findIndex((c) => c.id === draggedId);
    const toIdx = current.findIndex((c) => c.id === targetId);
    setDraggedId(null);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = current.splice(fromIdx, 1);
    current.splice(toIdx, 0, moved!);
    const reordered = current.map((item, idx) => ({ ...item, order: idx + 1 }));
    setData((prev) => ({ ...prev, items: reordered }));

    const res = await fetch("/api/admin/categories/reorder", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderedIds: reordered.map((c) => c.id) }),
    });
    if (res.ok) {
      notify("Category order updated.", "success");
      await refreshList();
    } else {
      notify("Could not save category order.", "error");
      await refreshList();
    }
  }

  const q = search.trim().toLowerCase();
  const visible = data.items.filter((c) => {
    if (tab === "inactive" && c.status !== "inactive") return false;
    if (q && !c.label.toLowerCase().includes(q) && !c.slug.toLowerCase().includes(q)) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text md:text-3xl">Categories</h1>
          <p className="mt-0.5 text-sm text-muted">
            Organize Khabar By GenZ coverage desks and sub-tags.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-on-brand shadow-card hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          <span>Add Category</span>
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          icon={<FolderKanban className="h-5 w-5" />}
          tone="blue"
          value={data.stats.totalCategories}
          label="Total Categories"
        />
        <AdminStatCard
          icon={<Layers className="h-5 w-5" />}
          tone="green"
          value={data.stats.totalSubcategories}
          label="Subcategories"
        />
        <AdminStatCard
          icon={<FileText className="h-5 w-5" />}
          tone="amber"
          value={data.stats.totalArticles}
          label="Articles"
        />
        <AdminStatCard
          icon={<Eye className="h-5 w-5" />}
          tone="purple"
          value={data.stats.totalViews.toLocaleString()}
          label="Total Views"
        />
      </div>

      <div className="rounded-2xl border border-border bg-[var(--admin-card)] shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab("all")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold",
                tab === "all"
                  ? "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
                  : "text-muted hover:text-text"
              )}
            >
              All Categories ({data.stats.totalCategories})
            </button>
            <button
              type="button"
              onClick={() => setTab("inactive")}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold",
                tab === "inactive"
                  ? "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
                  : "text-muted hover:text-text"
              )}
            >
              Inactive ({data.stats.inactiveCategories})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories..."
              className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] py-2 pr-3 pl-9 text-xs text-text focus:border-brand-blue focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-[var(--admin-card-subtle)] text-xs font-semibold text-muted">
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Sub-Tags</th>
                <th className="px-4 py-3">Articles</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {visible.map((cat) => (
                <tr
                  key={cat.id}
                  draggable={!q && tab === "all"}
                  onDragStart={() => setDraggedId(cat.id)}
                  onDragOver={(e) => {
                    if (!q && tab === "all") e.preventDefault();
                  }}
                  onDrop={() => {
                    if (!q && tab === "all") void handleDropReorder(cat.id);
                  }}
                  onDragEnd={() => setDraggedId(null)}
                  className={cn(
                    "transition-colors hover:bg-[var(--admin-card-subtle)]/60",
                    draggedId === cat.id && "opacity-50"
                  )}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span
                        title={
                          !q && tab === "all"
                            ? "Drag row to reorder"
                            : "Clear search/filter to drag-reorder"
                        }
                        className="cursor-grab text-muted hover:text-text active:cursor-grabbing"
                      >
                        <GripVertical className="h-4 w-4" />
                      </span>
                      <div className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg bg-[var(--admin-card-subtle)]">
                        <SafeImage
                          src={cat.coverImage}
                          alt={cat.label}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-heading text-sm font-bold text-text">{cat.label}</p>
                        <p className="line-clamp-1 max-w-xs text-xs text-muted">
                          {cat.description}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-pill bg-[var(--admin-status-blue-bg)] px-2.5 py-0.5 font-mono text-xs font-semibold text-[var(--admin-status-blue-text)]">
                      {cat.slug}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-text">
                    {cat.subTags.length}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-text">{cat.articleCount}</td>
                  <td className="px-4 py-3">
                    <button type="button" onClick={() => handleToggleStatus(cat)}>
                      <AdminStatusBadge status={cat.status} />
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveOrder(cat, -1)}
                        title="Move up"
                        className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)]"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveOrder(cat, 1)}
                        title="Move down"
                        className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)]"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        aria-label={`Edit ${cat.label}`}
                        className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)] hover:text-brand-blue"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(cat)}
                        aria-label={`Delete ${cat.label}`}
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

      {/* Add / Edit Modal */}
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
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-text">
                {editing ? `Edit ${editing.label}` : "Add Category"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-muted">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Name (EN) *</label>
                <input
                  required
                  value={label}
                  onChange={(e) => {
                    setLabel(e.target.value);
                    if (!editing) setSlug(slugify(e.target.value));
                  }}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Name (HI)</label>
                <input
                  lang="hi"
                  value={labelHi}
                  onChange={(e) => setLabelHi(e.target.value)}
                  placeholder="जैसे: पॉलिटिक्यू"
                  className="font-devanagari w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Slug *</label>
                <input
                  required
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as "active" | "inactive")}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">
                  Description (EN) *
                </label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">
                  Description (HI)
                </label>
                <textarea
                  lang="hi"
                  rows={2}
                  value={descriptionHi}
                  onChange={(e) => setDescriptionHi(e.target.value)}
                  placeholder="यदि आवश्यक हो तो हिंदी विवरण लिखें..."
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 [font-family:var(--font-devanagari),sans-serif] text-xs text-text"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-text">
                Legacy Slugs for 301 Redirects (comma-separated)
              </label>
              <input
                value={legacySlugsText}
                onChange={(e) => setLegacySlugsText(e.target.value)}
                placeholder="e.g. private-patrachar, the-desi-archive"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-text">Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
                  />
                  <input
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    placeholder="#0d44dc"
                    className="flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 font-mono text-xs text-text"
                  />
                </div>
              </div>
              <div className="flex flex-col justify-end gap-2 pb-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-text">
                  <input
                    type="checkbox"
                    checked={showInNav}
                    onChange={(e) => setShowInNav(e.target.checked)}
                    className="h-4 w-4 rounded accent-brand-blue"
                  />
                  <span>Show in navigation</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-text">
                  <input
                    type="checkbox"
                    checked={showOnHomepage}
                    onChange={(e) => setShowOnHomepage(e.target.checked)}
                    className="h-4 w-4 rounded accent-brand-blue"
                  />
                  <span>Show on homepage when it has articles</span>
                </label>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-text">Sub-Tags</label>
              <div className="flex gap-2">
                <input
                  value={newSubTag}
                  onChange={(e) => setNewSubTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const clean = newSubTag.trim();
                      if (clean && !subTags.includes(clean)) setSubTags([...subTags, clean]);
                      setNewSubTag("");
                    }
                  }}
                  placeholder="Add sub-tag (e.g. Parliament)"
                  className="flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-1.5 text-xs text-text"
                />
                <button
                  type="button"
                  onClick={() => {
                    const clean = newSubTag.trim();
                    if (clean && !subTags.includes(clean)) setSubTags([...subTags, clean]);
                    setNewSubTag("");
                  }}
                  className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-text"
                >
                  Add
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {subTags.map((st) => (
                  <span
                    key={st}
                    className="inline-flex items-center gap-1 rounded-pill bg-[var(--admin-status-blue-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-status-blue-text)]"
                  >
                    {st}
                    <button
                      type="button"
                      onClick={() => setSubTags(subTags.filter((item) => item !== st))}
                      aria-label={`Remove ${st}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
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
                {saving ? "Saving..." : "Save Category"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reassign Delete Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[85] flex items-center justify-center bg-bg/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-6 shadow-glass">
            <h3 className="font-heading text-lg font-bold text-text">
              Move Articles to Another Category First
            </h3>
            <p className="text-xs text-muted">
              &ldquo;{deleteTarget.label}&rdquo; currently has {deleteTarget.articleCount}{" "}
              article(s) and cannot be deleted directly. Move articles to:
            </p>
            <select
              value={reassignSlug}
              onChange={(e) => setReassignSlug(e.target.value)}
              className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
            >
              {data.items
                .filter((c) => c.id !== deleteTarget.id)
                .map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.label}
                  </option>
                ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmReassignDelete}
                className="rounded-xl bg-brand-red px-4 py-2 text-xs font-semibold text-on-brand"
              >
                Reassign & Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
