"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpDown, Copy, Edit3, Eye, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { formatIstDisplay } from "@/lib/editorial";
import { cn } from "@/lib/utils";
import { AdminCategoryPill, AdminStatusBadge } from "../components/AdminBadges";
import { useAdminFeedback } from "../components/AdminToast";

export interface AdminArticleRow {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  categoryLabel: string;
  tag: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string;
  views: number;
  status: string;
  isFeatured: boolean;
  publishedAt: string | null;
  scheduledAt: string | null;
  updatedAt: string;
  thumbnailSrc: string;
}

export interface ArticlesListPayload {
  items: AdminArticleRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  counts: {
    all: number;
    published: number;
    draft: number;
    scheduled: number;
    archived: number;
  };
}

interface FilterOption {
  value: string;
  label: string;
}

export function ArticlesManagerClient({
  initialData,
  initialTab = "all",
  initialSortBy,
  categoryOptions,
  authorOptions,
  canFilterByAuthor,
}: {
  initialData: ArticlesListPayload;
  initialTab?: "all" | "published" | "draft" | "scheduled" | "archived";
  initialSortBy?: "views" | "publishedAt" | "updatedAt";
  categoryOptions: FilterOption[];
  authorOptions: FilterOption[];
  canFilterByAuthor: boolean;
}) {
  const { notify, confirmAction } = useAdminFeedback();
  const [data, setData] = useState<ArticlesListPayload>(initialData);
  const [tab, setTab] = useState<"all" | "published" | "draft" | "scheduled" | "archived">(
    initialTab
  );
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [author, setAuthor] = useState("all");
  const [sortBy, setSortBy] = useState<"views" | "publishedAt" | "updatedAt">(
    initialSortBy ?? (initialTab === "draft" ? "updatedAt" : "publishedAt")
  );
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkCategory, setBulkCategory] = useState(categoryOptions[0]?.value ?? "");
  const [loading, setLoading] = useState(false);
  const [busyBulk, setBusyBulk] = useState(false);
  const [busyRowId, setBusyRowId] = useState<string | null>(null);

  const loadArticles = useCallback(
    async (
      opts?: Partial<{
        tab: typeof tab;
        search: string;
        category: string;
        author: string;
        sortBy: typeof sortBy;
        sortDir: typeof sortDir;
        page: number;
      }>
    ) => {
      const nextTab = opts?.tab ?? tab;
      const nextSearch = opts?.search ?? search;
      const nextCat = opts?.category ?? category;
      const nextAuth = opts?.author ?? author;
      const nextSortBy = opts?.sortBy ?? sortBy;
      const nextSortDir = opts?.sortDir ?? sortDir;
      const nextPage = opts?.page ?? page;

      setLoading(true);
      try {
        const qs = new URLSearchParams({
          tab: nextTab,
          search: nextSearch,
          category: nextCat,
          author: nextAuth,
          sortBy: nextSortBy,
          sortDir: nextSortDir,
          page: String(nextPage),
          limit: "10",
        });
        const res = await fetch(`/api/admin/articles?${qs.toString()}`);
        if (res.ok) {
          const payload = (await res.json()) as ArticlesListPayload;
          setData(payload);
          setSelected(new Set());
        } else {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          notify(err.error || "Could not refresh articles list.", "error");
        }
      } finally {
        setLoading(false);
      }
    },
    [author, category, notify, page, search, sortBy, sortDir, tab]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadArticles();
    }, 180);
    return () => clearTimeout(timer);
  }, [tab, search, category, author, sortBy, sortDir, page, loadArticles]);

  function toggleSort(column: "views" | "publishedAt") {
    if (sortBy === column) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortBy(column);
      setSortDir("desc");
    }
    setPage(1);
  }

  function resetFilters() {
    setTab("all");
    setSearch("");
    setCategory("all");
    setAuthor("all");
    setSortBy("publishedAt");
    setSortDir("desc");
    setPage(1);
  }

  function toggleAllRows(checked: boolean) {
    if (!checked) {
      setSelected(new Set());
    } else {
      setSelected(new Set(data.items.map((i) => i.id)));
    }
  }

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleBulk(
    action: "publish" | "archive" | "draft" | "delete" | "changeCategory",
    targetCategory?: string
  ) {
    if (selected.size === 0) return;
    if (action === "delete") {
      const ok = await confirmAction({
        title: `Delete ${selected.size} article(s)?`,
        message: "This permanently removes the selected articles and cannot be undone.",
        confirmLabel: "Delete Selected",
        destructive: true,
      });
      if (!ok) return;
    }

    setBusyBulk(true);
    try {
      const res = await fetch("/api/admin/articles/bulk", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ids: Array.from(selected),
          action,
          ...(action === "changeCategory" && targetCategory ? { category: targetCategory } : {}),
        }),
      });
      if (res.ok) {
        notify(`Updated ${selected.size} article(s).`, "success");
        await loadArticles();
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        notify(err.error || "Bulk action failed.", "error");
      }
    } finally {
      setBusyBulk(false);
    }
  }

  async function handleDuplicate(item: AdminArticleRow) {
    setBusyRowId(item.id);
    try {
      const res = await fetch(`/api/admin/articles/${item.id}/duplicate`, {
        method: "POST",
      });
      if (res.ok) {
        notify(`Duplicated "${item.title}" as draft.`, "success");
        await loadArticles();
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        notify(err.error || "Could not duplicate article.", "error");
      }
    } finally {
      setBusyRowId(null);
    }
  }

  async function handleDeleteSingle(item: AdminArticleRow) {
    const ok = await confirmAction({
      title: "Delete article?",
      message: `Are you sure you want to permanently delete "${item.title}"?`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;

    setBusyRowId(item.id);
    try {
      const res = await fetch(`/api/admin/articles/${item.id}`, { method: "DELETE" });
      if (res.ok) {
        notify("Article deleted.", "success");
        await loadArticles();
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        notify(err.error || "Delete failed.", "error");
      }
    } finally {
      setBusyRowId(null);
    }
  }

  const tabs: Array<{ key: typeof tab; label: string; count: number }> = [
    { key: "all", label: "All", count: data.counts.all },
    { key: "published", label: "Published", count: data.counts.published },
    { key: "draft", label: "Drafts", count: data.counts.draft },
    { key: "scheduled", label: "Scheduled", count: data.counts.scheduled },
    { key: "archived", label: "Archived", count: data.counts.archived },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-2xl font-bold text-text md:text-3xl">Articles</h1>
          <p className="mt-0.5 text-sm text-muted">
            Create, edit, and manage news articles for Khabar By GenZ.
          </p>
        </div>

        <Link
          href="/admin/articles/new"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-on-brand shadow-card hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          <span>New Article</span>
        </Link>
      </div>

      <div className="rounded-2xl border border-border bg-[var(--admin-card)] shadow-card">
        {/* Status tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 pt-3 pb-2.5">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setTab(t.key);
                  if (t.key === "draft" && sortBy === "publishedAt") {
                    setSortBy("updatedAt");
                  } else if (t.key !== "draft" && sortBy === "updatedAt") {
                    setSortBy("publishedAt");
                  }
                  setPage(1);
                }}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  tab === t.key
                    ? "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
                    : "text-muted hover:bg-[var(--admin-card-subtle)] hover:text-text"
                )}
              >
                {t.label} ({t.count})
              </button>
            ))}
          </div>

          {selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-muted">{selected.size} selected:</span>
              <button
                type="button"
                disabled={busyBulk}
                onClick={() => handleBulk("publish")}
                className="rounded-lg bg-[var(--admin-status-green-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--admin-status-green-text)] disabled:opacity-50"
              >
                Publish
              </button>
              <button
                type="button"
                disabled={busyBulk}
                onClick={() => handleBulk("draft")}
                className="rounded-lg bg-[var(--admin-status-amber-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--admin-status-amber-text)] disabled:opacity-50"
              >
                Unpublish (Draft)
              </button>
              <button
                type="button"
                disabled={busyBulk}
                onClick={() => handleBulk("archive")}
                className="rounded-lg bg-[var(--admin-status-gray-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--admin-status-gray-text)] disabled:opacity-50"
              >
                Archive
              </button>
              {categoryOptions.length > 0 && (
                <div className="flex items-center gap-1 rounded-lg border border-border bg-[var(--admin-card-subtle)] p-0.5 pl-2">
                  <select
                    aria-label="Move selected articles to category"
                    value={bulkCategory}
                    onChange={(e) => setBulkCategory(e.target.value)}
                    className="bg-transparent text-xs font-medium text-text focus:outline-none"
                  >
                    {categoryOptions.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={busyBulk}
                    onClick={() => handleBulk("changeCategory", bulkCategory)}
                    className="rounded-md bg-brand-blue px-2 py-0.5 text-[11px] font-semibold text-on-brand disabled:opacity-50"
                  >
                    Move
                  </button>
                </div>
              )}
              <button
                type="button"
                disabled={busyBulk}
                onClick={() => handleBulk("delete")}
                className="rounded-lg bg-[var(--admin-status-red-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--admin-status-red-text)] disabled:opacity-50"
              >
                Delete
              </button>
            </div>
          )}
        </div>

        {/* Search & filters */}
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search articles by title, keyword, or author..."
              className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] py-2 pr-3 pl-9 text-xs text-text focus:border-brand-blue focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categoryOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {canFilterByAuthor && (
            <select
              aria-label="Filter by author"
              value={author}
              onChange={(e) => {
                setAuthor(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text focus:border-brand-blue focus:outline-none"
            >
              <option value="all">All Authors</option>
              {authorOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-semibold text-brand-blue hover:bg-[var(--admin-card-subtle)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>

        {/* Desktop Table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-[var(--admin-card-subtle)] text-xs font-semibold text-muted">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all articles"
                    checked={data.items.length > 0 && selected.size === data.items.length}
                    onChange={(e) => toggleAllRows(e.target.checked)}
                    className="h-4 w-4 rounded border-border accent-brand-blue"
                  />
                </th>
                <th className="px-4 py-3">Article</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Author</th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("views")}
                    className="inline-flex items-center gap-1 hover:text-text"
                  >
                    <span>Views</span>
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("publishedAt")}
                    className="inline-flex items-center gap-1 hover:text-text"
                  >
                    <span>Date</span>
                    <ArrowUpDown className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted">
                    {loading ? "Loading articles..." : "No articles match the current filters."}
                  </td>
                </tr>
              ) : (
                data.items.map((item) => {
                  return (
                    <tr key={item.id} className="hover:bg-[var(--admin-card-subtle)]/60">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${item.title}`}
                          checked={selected.has(item.id)}
                          onChange={() => toggleRow(item.id)}
                          className="h-4 w-4 rounded border-border accent-brand-blue"
                        />
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-[var(--admin-card-subtle)]">
                            <SafeImage
                              src={item.thumbnailSrc || "/brand/logo-app-icon.png"}
                              alt={item.title}
                              fill
                              sizes="64px"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={`/admin/articles/${item.id}/edit`}
                              className="line-clamp-1 font-heading text-sm font-bold text-text hover:text-brand-blue"
                            >
                              {item.title}
                            </Link>
                            <p className="line-clamp-1 text-xs text-muted">{item.excerpt}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <AdminCategoryPill label={item.categoryLabel} slug={item.category} />
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-text">
                        <div className="flex items-center gap-2">
                          <AuthorAvatar src={item.authorAvatar} name={item.authorName} size="xs" />
                          <span>{item.authorName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-text">
                        {item.views.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap text-muted">
                        <span className="block font-medium text-text">
                          {item.status === "scheduled" && item.scheduledAt
                            ? `Sched: ${formatIstDisplay(item.scheduledAt)}`
                            : item.publishedAt
                              ? `Pub: ${formatIstDisplay(item.publishedAt)}`
                              : "Pub: Draft"}
                        </span>
                        <span className="block text-[11px] text-muted">
                          Upd: {formatIstDisplay(item.updatedAt)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <AdminStatusBadge status={item.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/admin/articles/${item.id}/edit`}
                            title="Edit article"
                            aria-label={`Edit ${item.title}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)] hover:text-brand-blue"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Link>
                          <Link
                            href={`/article/${item.slug}?preview=1`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Preview article"
                            aria-label={`Preview ${item.title}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)] hover:text-text"
                          >
                            <Eye className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            disabled={busyRowId === item.id}
                            onClick={() => handleDuplicate(item)}
                            title="Duplicate as draft"
                            aria-label={`Duplicate ${item.title}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-card-subtle)] hover:text-brand-blue disabled:opacity-40"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={busyRowId === item.id}
                            onClick={() => handleDeleteSingle(item)}
                            title="Delete article"
                            aria-label={`Delete ${item.title}`}
                            className="rounded-lg p-1.5 text-muted hover:bg-[var(--admin-status-red-bg)] hover:text-[var(--admin-status-red-text)] disabled:opacity-40"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile card layout (<768px) */}
        <div className="divide-y divide-border md:hidden">
          {data.items.map((item) => (
            <div key={item.id} className="space-y-2.5 p-4">
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/admin/articles/${item.id}/edit`}
                  className="font-heading text-sm font-bold text-text"
                >
                  {item.title}
                </Link>
                <AdminStatusBadge status={item.status} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <AdminCategoryPill label={item.categoryLabel} slug={item.category} />
                <span>by {item.authorName}</span>
                <span>• {item.views.toLocaleString()} views</span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Link
                  href={`/admin/articles/${item.id}/edit`}
                  className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-text"
                >
                  Edit
                </Link>
                <Link
                  href={`/article/${item.slug}?preview=1`}
                  target="_blank"
                  className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-text"
                >
                  Preview
                </Link>
                <button
                  type="button"
                  onClick={() => handleDuplicate(item)}
                  className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-text"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSingle(item)}
                  className="rounded-lg px-2.5 py-1 text-xs font-semibold text-brand-red"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted">
          <span>
            Showing {data.items.length > 0 ? (data.page - 1) * data.limit + 1 : 0}–
            {(data.page - 1) * data.limit + data.items.length} of {data.total} articles
          </span>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-border px-2.5 py-1 font-semibold text-text disabled:opacity-40"
            >
              Prev
            </button>
            {Array.from({ length: data.totalPages }).map((_, idx) => {
              const p = idx + 1;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={cn(
                    "h-7 min-w-7 rounded-lg px-2 font-semibold",
                    p === data.page
                      ? "bg-brand-blue text-on-brand"
                      : "text-text hover:bg-[var(--admin-card-subtle)]"
                  )}
                >
                  {p}
                </button>
              );
            })}
            <button
              type="button"
              disabled={page >= data.totalPages}
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              className="rounded-lg border border-border px-2.5 py-1 font-semibold text-text disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
