"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Inbox,
  Mail,
  MessageSquare,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminStatCard, AdminStatusBadge } from "../components/AdminBadges";
import { useAdminFeedback } from "../components/AdminToast";

interface EnquiryItem {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  category: "contribution" | "press" | "correction" | "careers" | "partnership" | "general";
  status: "new" | "in_progress" | "resolved";
  receivedAt: string;
  notes: string;
}

interface EnquiriesPayload {
  items: EnquiryItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: {
    total: number;
    newCount: number;
    inProgressCount: number;
    resolvedCount: number;
  };
}

const CATEGORY_BADGE_MAP: Record<EnquiryItem["category"], { label: string; className: string }> = {
  general: {
    label: "General",
    className: "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]",
  },
  contribution: {
    label: "Contribution / Tip",
    className: "bg-[var(--admin-status-purple-bg)] text-[var(--admin-status-purple-text)]",
  },
  press: {
    label: "Press",
    className: "bg-[var(--admin-status-amber-bg)] text-[var(--admin-status-amber-text)]",
  },
  correction: {
    label: "Correction",
    className: "bg-[var(--admin-status-red-bg)] text-[var(--admin-status-red-text)]",
  },
  careers: {
    label: "Careers",
    className: "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]",
  },
  partnership: {
    label: "Partnership",
    className: "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]",
  },
};

export function EnquiriesManagerClient({
  initialData,
  initialStatus = "all",
}: {
  initialData: EnquiriesPayload;
  initialStatus?: "all" | "new" | "in_progress" | "resolved";
}) {
  const { notify, confirmAction } = useAdminFeedback();
  const [data, setData] = useState<EnquiriesPayload>(initialData);
  const [statusFilter, setStatusFilter] = useState<"all" | "new" | "in_progress" | "resolved">(
    initialStatus
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeEnquiry, setActiveEnquiry] = useState<EnquiryItem | null>(null);
  const [drawerNotes, setDrawerNotes] = useState("");
  const [drawerStatus, setDrawerStatus] = useState<EnquiryItem["status"]>("new");
  const [savingDrawer, setSavingDrawer] = useState(false);

  const fetchEnquiries = useCallback(
    async (nextStatus = statusFilter, nextSearch = search, nextPage = page) => {
      const qs = new URLSearchParams({
        status: nextStatus,
        page: String(nextPage),
        limit: "10",
      });
      if (nextSearch.trim()) qs.set("search", nextSearch.trim());
      const res = await fetch(`/api/admin/enquiries?${qs.toString()}`);
      if (res.ok) {
        const json = (await res.json()) as EnquiriesPayload;
        setData(json);
        setSelected(new Set());
      }
    },
    [page, search, statusFilter]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchEnquiries(statusFilter, search, page);
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchEnquiries, page, search, statusFilter]);

  function openDrawer(item: EnquiryItem) {
    setActiveEnquiry(item);
    setDrawerNotes(item.notes || "");
    setDrawerStatus(item.status);
  }

  async function saveDrawer() {
    if (!activeEnquiry) return;
    setSavingDrawer(true);
    try {
      const res = await fetch(`/api/admin/enquiries/${activeEnquiry.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: drawerStatus, notes: drawerNotes }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        notify(err.error || "Could not update enquiry.", "error");
        return;
      }
      notify("Enquiry updated.", "success");
      setActiveEnquiry(null);
      await fetchEnquiries();
    } finally {
      setSavingDrawer(false);
    }
  }

  async function quickStatus(item: EnquiryItem, status: EnquiryItem["status"]) {
    const res = await fetch(`/api/admin/enquiries/${item.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      notify(`Marked as ${status.replace("_", " ")}.`, "success");
      await fetchEnquiries();
    } else {
      notify("Failed to update enquiry status.", "error");
    }
  }

  async function handleBulk(action: "in_progress" | "resolve" | "delete") {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    if (action === "delete") {
      const ok = await confirmAction({
        title: `Delete ${ids.length} enquiries?`,
        message: "Deleted enquiries cannot be recovered.",
        confirmLabel: "Delete selected",
        destructive: true,
      });
      if (!ok) return;
    }

    const res = await fetch("/api/admin/enquiries/bulk", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids, action }),
    });
    if (res.ok) {
      notify("Bulk update applied.", "success");
      await fetchEnquiries();
    } else {
      notify("Bulk update failed.", "error");
    }
  }

  function toggleAll() {
    if (selected.size === data.items.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(data.items.map((i) => i.id)));
    }
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">Dashboard &gt; Enquiries</p>
          <h1 className="font-heading text-2xl font-bold text-text sm:text-3xl">Enquiries</h1>
          <p className="mt-0.5 text-sm text-muted">
            Review reader messages, news tips, pitch submissions, and career enquiries.
          </p>
        </div>
        <a
          href="/api/admin/enquiries/export"
          download
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-[var(--admin-card)] px-4 py-2 text-xs font-semibold text-text shadow-card hover:bg-[var(--admin-card-subtle)]"
        >
          <Download className="h-4 w-4" />
          <span>Export CSV</span>
        </a>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <AdminStatCard
          icon={<Inbox className="h-5 w-5" />}
          tone="blue"
          value={data.stats.total}
          label="Total Enquiries"
        />
        <AdminStatCard
          icon={<Mail className="h-5 w-5" />}
          tone="amber"
          value={data.stats.newCount}
          label="New / Unread"
        />
        <AdminStatCard
          icon={<Clock className="h-5 w-5" />}
          tone="purple"
          value={data.stats.inProgressCount}
          label="In Progress"
        />
        <AdminStatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="green"
          value={data.stats.resolvedCount}
          label="Resolved"
        />
      </div>

      <div className="rounded-2xl border border-border bg-[var(--admin-card)] p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: `All (${data.stats.total})` },
                { id: "new", label: `New (${data.stats.newCount})` },
                { id: "in_progress", label: `In Progress (${data.stats.inProgressCount})` },
                { id: "resolved", label: `Resolved (${data.stats.resolvedCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setStatusFilter(t.id);
                  setPage(1);
                }}
                className={cn(
                  "rounded-pill px-3.5 py-1.5 text-xs font-semibold transition",
                  statusFilter === t.id
                    ? "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
                    : "bg-surface text-muted hover:text-text"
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
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or subject..."
              className="w-full rounded-xl border border-border bg-surface py-2 pr-3 pl-9 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {selected.size > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-4 py-2.5">
            <span className="text-xs font-semibold text-text">
              {selected.size} enquiry(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleBulk("in_progress")}
                className="rounded-lg border border-border bg-[var(--admin-card)] px-3 py-1 text-xs font-semibold text-text hover:bg-surface"
              >
                Mark In Progress
              </button>
              <button
                type="button"
                onClick={() => void handleBulk("resolve")}
                className="rounded-lg bg-[var(--admin-status-green-bg)] px-3 py-1 text-xs font-semibold text-[var(--admin-status-green-text)]"
              >
                Mark Resolved
              </button>
              <button
                type="button"
                onClick={() => void handleBulk("delete")}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--admin-status-red-bg)] px-3 py-1 text-xs font-semibold text-[var(--admin-status-red-text)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs font-semibold tracking-wide text-muted uppercase">
                <th className="w-10 py-3 pr-2">
                  <input
                    type="checkbox"
                    aria-label="Select all enquiries"
                    checked={data.items.length > 0 && selected.size === data.items.length}
                    onChange={toggleAll}
                    className="h-4 w-4 rounded border-border accent-primary"
                  />
                </th>
                <th className="py-3 pr-4">Sender</th>
                <th className="py-3 pr-4">Subject &amp; Message</th>
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 pr-4">Received</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-muted">
                    No enquiries match your current filters.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => {
                  const catBadge = CATEGORY_BADGE_MAP[item.category] ?? CATEGORY_BADGE_MAP.general;
                  return (
                    <tr key={item.id} className="transition hover:bg-surface/60">
                      <td className="py-3 pr-2 align-top">
                        <input
                          type="checkbox"
                          aria-label={`Select enquiry from ${item.name}`}
                          checked={selected.has(item.id)}
                          onChange={() => toggleOne(item.id)}
                          className="mt-1 h-4 w-4 rounded border-border accent-primary"
                        />
                      </td>
                      <td className="py-3 pr-4 align-top">
                        <p className="font-semibold text-text">{item.name}</p>
                        <p className="text-xs text-muted">{item.email}</p>
                      </td>
                      <td className="max-w-xs py-3 pr-4 align-top">
                        <button
                          type="button"
                          onClick={() => openDrawer(item)}
                          className="text-left font-semibold text-text hover:text-primary"
                        >
                          {item.subject}
                        </button>
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted">{item.message}</p>
                      </td>
                      <td className="py-3 pr-4 align-top">
                        <span
                          className={cn(
                            "inline-flex rounded-pill px-2.5 py-0.5 text-xs font-semibold",
                            catBadge.className
                          )}
                        >
                          {catBadge.label}
                        </span>
                      </td>
                      <td className="py-3 pr-4 align-top text-xs whitespace-nowrap text-muted">
                        {new Date(item.receivedAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-3 pr-4 align-top">
                        <AdminStatusBadge status={item.status} />
                      </td>
                      <td className="py-3 text-right align-top">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDrawer(item)}
                            title="View message"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted hover:border-primary hover:text-primary"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {item.status !== "resolved" && (
                            <button
                              type="button"
                              onClick={() => void quickStatus(item, "resolved")}
                              title="Mark resolved"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted hover:border-primary hover:text-[var(--admin-status-green-text)]"
                            >
                              <CheckCircle2 className="h-4 w-4" />
                            </button>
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

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted">
          <span>
            Showing page {data.page} of {data.totalPages} ({data.total} total)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={data.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-border px-2.5 py-1 font-semibold text-text disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={data.page >= data.totalPages}
              onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              className="rounded-lg border border-border px-2.5 py-1 font-semibold text-text disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {activeEnquiry && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Enquiry details"
        >
          <div className="flex h-full w-full max-w-lg flex-col border-l border-border bg-[var(--admin-card)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-primary" />
                <h2 className="font-heading text-lg font-bold text-text">Enquiry Details</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveEnquiry(null)}
                aria-label="Close drawer"
                className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-text"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold text-text">{activeEnquiry.subject}</h3>
                  <p className="mt-1 text-sm text-muted">
                    From <span className="font-semibold text-text">{activeEnquiry.name}</span> (
                    {activeEnquiry.email})
                  </p>
                  <p className="text-xs text-muted">
                    Received {new Date(activeEnquiry.receivedAt).toLocaleString("en-IN")}
                  </p>
                </div>
                <AdminStatusBadge status={activeEnquiry.status} />
              </div>

              <div className="rounded-xl border border-border bg-surface p-4 text-sm leading-relaxed whitespace-pre-wrap text-text">
                {activeEnquiry.message}
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold tracking-wide text-muted uppercase">
                  Workflow Status
                </label>
                <select
                  value={drawerStatus}
                  onChange={(e) => setDrawerStatus(e.target.value as EnquiryItem["status"])}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
                >
                  <option value="new">New</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold tracking-wide text-muted uppercase">
                  Internal Newsroom Notes
                </label>
                <textarea
                  rows={4}
                  value={drawerNotes}
                  onChange={(e) => setDrawerNotes(e.target.value)}
                  placeholder="Add verification status, assigned reporter, or follow-up summary..."
                  className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-text placeholder:text-muted focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
              <a
                href={`mailto:${encodeURIComponent(activeEnquiry.email)}?subject=${encodeURIComponent(`Re: ${activeEnquiry.subject}`)}`}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-text hover:border-primary hover:text-primary"
              >
                <Mail className="h-4 w-4" />
                Reply via Email
              </a>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveEnquiry(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-muted hover:text-text"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingDrawer}
                  onClick={() => void saveDrawer()}
                  className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-brand hover:bg-primary-hover disabled:opacity-60"
                >
                  {savingDrawer ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
