import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function AdminStatCard({
  icon,
  tone = "blue",
  value,
  label,
  trend,
}: {
  icon: ReactNode;
  tone?: "blue" | "green" | "amber" | "purple" | "red";
  value: string | number;
  label: string;
  trend?: string;
}) {
  const toneClasses: Record<string, string> = {
    blue: "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]",
    green: "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]",
    amber: "bg-[var(--admin-status-amber-bg)] text-[var(--admin-status-amber-text)]",
    purple: "bg-[var(--admin-status-purple-bg)] text-[var(--admin-status-purple-text)]",
    red: "bg-[var(--admin-status-red-bg)] text-[var(--admin-status-red-text)]",
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-[var(--admin-card)] p-4 shadow-card">
      <div className="flex min-w-0 items-center gap-3.5">
        <span
          className={cn(
            "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
            toneClasses[tone]
          )}
        >
          {icon}
        </span>
        <div className="min-w-0">
          <p className="font-heading text-2xl leading-tight font-bold text-text">{value}</p>
          <p className="truncate text-xs font-medium text-muted">{label}</p>
        </div>
      </div>
      {trend && (
        <span className="shrink-0 text-xs font-semibold text-[var(--admin-status-green-text)]">
          {trend}
        </span>
      )}
    </div>
  );
}

export function AdminStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    published: "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]",
    active: "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]",
    resolved: "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]",
    used: "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]",
    draft: "bg-[var(--admin-status-amber-bg)] text-[var(--admin-status-amber-text)]",
    pending: "bg-[var(--admin-status-amber-bg)] text-[var(--admin-status-amber-text)]",
    in_progress: "bg-[var(--admin-status-amber-bg)] text-[var(--admin-status-amber-text)]",
    scheduled: "bg-[var(--admin-status-purple-bg)] text-[var(--admin-status-purple-text)]",
    new: "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]",
    archived: "bg-[var(--admin-status-gray-bg)] text-[var(--admin-status-gray-text)]",
    inactive: "bg-[var(--admin-status-gray-bg)] text-[var(--admin-status-gray-text)]",
    unused: "bg-[var(--admin-status-gray-bg)] text-[var(--admin-status-gray-text)]",
  };

  const labelMap: Record<string, string> = {
    published: "Published",
    draft: "Draft",
    scheduled: "Scheduled",
    archived: "Archived",
    active: "Active",
    pending: "Pending",
    inactive: "Inactive",
    new: "New",
    in_progress: "In Progress",
    resolved: "Resolved",
    used: "Used",
    unused: "Unused",
  };

  const normalized = status.toLowerCase();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        styles[normalized] ??
          "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {labelMap[normalized] ?? status}
    </span>
  );
}

export function AdminCategoryPill({ label, slug }: { label: string; slug: string }) {
  const palette: Record<string, string> = {
    politiq: "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]",
    "social-samaaj": "bg-[var(--admin-status-red-bg)] text-[var(--admin-status-red-text)]",
    "private-patrachaar":
      "bg-[var(--admin-status-purple-bg)] text-[var(--admin-status-purple-text)]",
    "desi-archive": "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]",
    "entertainment-zila": "bg-[var(--admin-status-red-bg)] text-[var(--admin-status-red-text)]",
    "genz-awaaz": "bg-[var(--admin-status-green-bg)] text-[var(--admin-status-green-text)]",
    "geo-tea": "bg-[var(--admin-status-amber-bg)] text-[var(--admin-status-amber-text)]",
  };
  return (
    <span
      className={cn(
        "inline-flex rounded-pill px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        palette[slug] ?? "bg-[var(--admin-status-blue-bg)] text-[var(--admin-status-blue-text)]"
      )}
    >
      {label}
    </span>
  );
}
