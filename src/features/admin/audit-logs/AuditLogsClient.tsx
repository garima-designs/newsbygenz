"use client";

import { useState } from "react";
import { ClipboardList, Search } from "lucide-react";

interface AuditLogRow {
  id: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

interface AuditLogsPayload {
  items: AuditLogRow[];
  total: number;
  page: number;
  totalPages: number;
}

export function AuditLogsClient({ initialData }: { initialData: AuditLogsPayload }) {
  const [data, setData] = useState<AuditLogsPayload>(initialData);
  const [action, setAction] = useState("all");
  const [targetType, setTargetType] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  async function fetchLogs(opts?: {
    action?: string;
    targetType?: string;
    search?: string;
    page?: number;
  }) {
    const nextAction = opts?.action ?? action;
    const nextType = opts?.targetType ?? targetType;
    const nextSearch = opts?.search ?? search;
    const nextPage = opts?.page ?? 1;

    setLoading(true);
    try {
      const qs = new URLSearchParams({
        action: nextAction,
        targetType: nextType,
        page: String(nextPage),
      });
      if (nextSearch.trim()) qs.set("search", nextSearch.trim());
      const res = await fetch(`/api/admin/audit-logs?${qs.toString()}`);
      if (res.ok) {
        setData((await res.json()) as AuditLogsPayload);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-muted">Dashboard &gt; Audit Logs</p>
        <h1 className="font-heading text-2xl font-bold text-text md:text-3xl">Audit Logs</h1>
        <p className="mt-0.5 text-sm text-muted">
          Immutable log of editorial actions, publishing events, media uploads, and settings
          changes.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-[var(--admin-card)] shadow-card">
        <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                const v = e.target.value;
                setSearch(v);
                void fetchLogs({ search: v, page: 1 });
              }}
              placeholder="Search actor email, summary, or target ID..."
              className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] py-2 pr-3 pl-9 text-xs text-text focus:border-brand-blue focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by action"
            value={action}
            onChange={(e) => {
              const v = e.target.value;
              setAction(v);
              void fetchLogs({ action: v, page: 1 });
            }}
            className="rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text"
          >
            <option value="all">All Actions</option>
            <option value="create">Create</option>
            <option value="update">Update</option>
            <option value="publish">Publish</option>
            <option value="schedule">Schedule</option>
            <option value="archive">Archive</option>
            <option value="delete">Delete</option>
            <option value="media">Media</option>
            <option value="settings">Settings</option>
          </select>

          <select
            aria-label="Filter by entity type"
            value={targetType}
            onChange={(e) => {
              const v = e.target.value;
              setTargetType(v);
              void fetchLogs({ targetType: v, page: 1 });
            }}
            className="rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs font-medium text-text"
          >
            <option value="all">All Entities</option>
            <option value="article">Articles</option>
            <option value="category">Categories</option>
            <option value="author">Authors</option>
            <option value="user">Users</option>
            <option value="tag">Tags</option>
            <option value="show">Shows</option>
            <option value="video">Videos</option>
            <option value="enquiry">Enquiries</option>
            <option value="media">Media</option>
            <option value="setting">Settings</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-[var(--admin-card-subtle)] text-xs font-semibold text-muted">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-xs text-muted">
                    <ClipboardList className="mx-auto mb-2 h-6 w-6 opacity-40" />
                    {loading ? "Loading audit logs..." : "No matching audit log events."}
                  </td>
                </tr>
              ) : (
                data.items.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--admin-card-subtle)]/60">
                    <td className="px-4 py-3 font-mono text-[11px] whitespace-nowrap text-muted">
                      {row.createdAt ? new Date(row.createdAt).toLocaleString("en-IN") : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-text">{row.actorEmail}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-pill bg-[var(--admin-status-blue-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--admin-status-blue-text)] uppercase">
                        {row.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-muted uppercase">
                      {row.targetType}
                    </td>
                    <td className="px-4 py-3 text-xs text-text">{row.summary}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {data.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted">
            <span>
              Page {data.page} of {data.totalPages} ({data.total} events)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => void fetchLogs({ page: data.page - 1 })}
                className="rounded-lg border border-border px-3 py-1 font-semibold text-text disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={data.page >= data.totalPages}
                onClick={() => void fetchLogs({ page: data.page + 1 })}
                className="rounded-lg border border-border px-3 py-1 font-semibold text-text disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
