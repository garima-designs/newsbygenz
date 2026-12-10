"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Eye,
  FileEdit,
  FileText,
  Share2,
  Users,
} from "lucide-react";
import { SafeImage } from "@/components/ui/SafeImage";
import { AdminCategoryPill, AdminStatCard, AdminStatusBadge } from "../components/AdminBadges";

interface DashboardData {
  serverNowIso?: string;
  stats: {
    totalArticles: number;
    publishedArticles: number;
    draftArticles: number;
    scheduledArticles: number;
    archivedArticles: number;
    totalViews: number;
    totalLikes: number;
    totalShares: number;
    estimatedReaders: number;
    articleGrowthPct: number;
    publishedGrowthPct: number;
    viewsGrowthPct: number;
    newEnquiriesCount: number;
  };
  recentArticles: Array<{
    id: string;
    slug: string;
    title: string;
    category: string;
    categoryLabel: string;
    status: string;
    views: number;
    thumbnailSrc: string;
    publishedAt: string | null;
    updatedAt: string;
  }>;
  topArticles?: Array<{
    id: string;
    slug: string;
    title: string;
    categoryLabel: string;
    views: number;
  }>;
  upcomingScheduled?: Array<{
    id: string;
    title: string;
    categoryLabel: string;
    scheduledAt: string;
  }>;
  unreadEnquiries?: Array<{
    id: string;
    name: string;
    category: string;
    subject: string;
    receivedAt: string;
  }>;
  categoryBreakdown: Array<{
    slug: string;
    label: string;
    count: number;
    percentage: number;
  }>;
  activitySeries: Array<{
    date: string;
    label: string;
    count: number;
  }>;
}

const CHART_COLORS = [
  "var(--admin-chart-1)",
  "var(--admin-chart-2)",
  "var(--admin-chart-3)",
  "var(--admin-chart-4)",
  "var(--admin-chart-5)",
  "var(--admin-chart-6)",
  "var(--admin-chart-7)",
];

function formatCompact(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

function formatRelative(iso: string, referenceNowIso?: string): string {
  const refMs = referenceNowIso ? new Date(referenceNowIso).getTime() : new Date(iso).getTime();
  const diffMs = Math.max(0, refMs - new Date(iso).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs > 1 ? "s" : ""} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days > 1 ? "s" : ""} ago`;
}

export function AdminDashboardClient({
  userName,
  initialData,
}: {
  userName: string;
  initialData: DashboardData;
}) {
  const [data, setData] = useState<DashboardData>(initialData);
  const [days, setDays] = useState<7 | 30>(7);
  const [loadingRange, setLoadingRange] = useState(false);

  async function handleRangeChange(nextDays: 7 | 30) {
    setDays(nextDays);
    setLoadingRange(true);
    try {
      const res = await fetch(`/api/admin/dashboard?days=${nextDays}`);
      if (res.ok) {
        const fresh = (await res.json()) as DashboardData;
        setData(fresh);
      }
    } finally {
      setLoadingRange(false);
    }
  }

  // Compute SVG donut ring segments cleanly
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const totalBreakdown = Math.max(
    1,
    data.categoryBreakdown.reduce((sum, c) => sum + c.count, 0)
  );
  const slices = data.categoryBreakdown.reduce<
    Array<{
      slug: string;
      label: string;
      count: number;
      percentage: number;
      len: number;
      offset: number;
      color: string;
    }>
  >((acc, item, idx) => {
    const prevUsed = acc.length > 0 ? acc[acc.length - 1].offset + acc[acc.length - 1].len : 0;
    const len = (item.count / totalBreakdown) * circumference;
    acc.push({
      ...item,
      len,
      offset: prevUsed,
      color: CHART_COLORS[idx % CHART_COLORS.length],
    });
    return acc;
  }, []);

  const maxActivity = Math.max(1, ...data.activitySeries.map((d) => d.count));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted">Welcome back,</p>
          <h1 className="font-heading text-2xl font-bold text-text md:text-3xl">{userName}</h1>
          <p className="mt-0.5 text-xs text-muted">
            Khabar By GenZ • News Content Management System
          </p>
        </div>

        <Link
          href="/admin/articles/new"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-on-brand shadow-card transition-opacity hover:opacity-95"
        >
          <FileText className="h-4 w-4" />
          <span>New Article</span>
        </Link>
      </div>

      {/* Top 4 KPI Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          icon={<FileText className="h-5 w-5" />}
          tone="blue"
          value={data.stats.totalArticles}
          label="Total Articles"
          trend={`↑ ${data.stats.articleGrowthPct >= 0 ? "+" : ""}${data.stats.articleGrowthPct}%`}
        />
        <AdminStatCard
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="green"
          value={data.stats.publishedArticles}
          label="Published"
          trend={`↑ +${data.stats.publishedGrowthPct}%`}
        />
        <AdminStatCard
          icon={<FileEdit className="h-5 w-5" />}
          tone="amber"
          value={data.stats.draftArticles}
          label="Drafts"
        />
        <AdminStatCard
          icon={<Eye className="h-5 w-5" />}
          tone="purple"
          value={formatCompact(data.stats.totalViews)}
          label="Total Views"
          trend={`↑ +${data.stats.viewsGrowthPct}%`}
        />
      </div>

      {/* Middle Row: Recent Articles + Category Donut */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-text">Recent Articles</h2>
            <Link
              href="/admin/articles"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue hover:underline"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-border">
            {data.recentArticles.map((art) => (
              <div
                key={art.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="relative h-12 w-18 shrink-0 overflow-hidden rounded-lg bg-[var(--admin-card-subtle)]">
                    <SafeImage
                      src={art.thumbnailSrc || "/brand/logo-app-icon.png"}
                      alt={art.title}
                      fill
                      sizes="72px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <Link
                      href={`/admin/articles/${art.id}/edit`}
                      className="line-clamp-1 font-heading text-sm font-bold text-text hover:text-brand-blue"
                    >
                      {art.title}
                    </Link>
                    <div className="mt-1">
                      <AdminCategoryPill label={art.categoryLabel} slug={art.category} />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs text-muted">
                  <div className="text-right">
                    <AdminStatusBadge status={art.status} />
                    <div className="mt-1 flex items-center justify-end gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" />
                        {art.views > 0 ? formatCompact(art.views) : "—"}
                      </span>
                      <span>{formatRelative(art.updatedAt, data.serverNowIso)}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-text">Articles by Category</h2>
            <Link
              href="/admin/categories"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue hover:underline"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative h-36 w-36 shrink-0">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="var(--border)"
                  strokeWidth="18"
                />
                {slices.map((slice) => (
                  <circle
                    key={slice.slug}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="18"
                    strokeDasharray={`${slice.len} ${circumference}`}
                    strokeDashoffset={-slice.offset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-heading text-2xl font-bold text-text">
                  {data.stats.totalArticles}
                </span>
                <span className="text-[11px] font-medium text-muted">Articles</span>
              </div>
            </div>

            <div className="w-full space-y-2">
              {slices.map((item) => (
                <div key={item.slug} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-sm"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate font-medium text-text">{item.label}</span>
                  </span>
                  <span className="shrink-0 font-semibold text-text">
                    {item.percentage}%{" "}
                    <span className="font-normal text-muted">({item.count})</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: This Month + Publishing Activity Bar Chart */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-text">This Month</h2>
            <span className="rounded-lg border border-border bg-[var(--admin-card-subtle)] px-2.5 py-1 text-xs font-medium text-muted">
              Rolling 30 Days
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl bg-[var(--admin-card-subtle)] p-3">
              <Eye className="h-4 w-4 text-brand-blue" />
              <p className="mt-2 font-heading text-xl font-bold text-text">
                {formatCompact(data.stats.totalViews)}
              </p>
              <p className="text-xs text-muted">Views</p>
              <p className="mt-1 text-[11px] font-semibold text-[var(--admin-status-green-text)]">
                ↑ +{data.stats.viewsGrowthPct}%
              </p>
            </div>
            <div className="rounded-xl bg-[var(--admin-card-subtle)] p-3">
              <Users className="h-4 w-4 text-brand-blue" />
              <p className="mt-2 font-heading text-xl font-bold text-text">
                {formatCompact(data.stats.estimatedReaders)}
              </p>
              <p className="text-xs text-muted">Readers</p>
              <p className="mt-1 text-[11px] font-semibold text-[var(--admin-status-green-text)]">
                ↑ +19%
              </p>
            </div>
            <div className="rounded-xl bg-[var(--admin-card-subtle)] p-3">
              <Share2 className="h-4 w-4 text-brand-blue" />
              <p className="mt-2 font-heading text-xl font-bold text-text">
                {formatCompact(data.stats.totalShares)}
              </p>
              <p className="text-xs text-muted">Shares</p>
              <p className="mt-1 text-[11px] font-semibold text-[var(--admin-status-green-text)]">
                ↑ +27%
              </p>
            </div>
            <div className="rounded-xl bg-[var(--admin-card-subtle)] p-3">
              <Bookmark className="h-4 w-4 text-brand-blue" />
              <p className="mt-2 font-heading text-xl font-bold text-text">
                {formatCompact(data.stats.totalLikes)}
              </p>
              <p className="text-xs text-muted">Likes</p>
              <p className="mt-1 text-[11px] font-semibold text-[var(--admin-status-green-text)]">
                ↑ +14%
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-heading text-lg font-bold text-text">Publishing Activity</h2>
            <select
              aria-label="Activity timeframe"
              value={days}
              disabled={loadingRange}
              onChange={(e) => handleRangeChange(Number(e.target.value) === 30 ? 30 : 7)}
              className="rounded-lg border border-border bg-[var(--admin-card-subtle)] px-2.5 py-1 text-xs font-semibold text-text focus:border-brand-blue focus:outline-none"
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
            </select>
          </div>

          <div className="flex h-36 items-end justify-between gap-2 pt-4">
            {data.activitySeries.map((pt) => {
              const barPct = Math.max(8, Math.round((pt.count / maxActivity) * 100));
              return (
                <div
                  key={pt.date}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="text-[11px] font-semibold text-text">{pt.count}</span>
                  <div
                    className="w-full max-w-[34px] rounded-t-lg transition-all duration-300"
                    style={{
                      height: `${barPct}%`,
                      backgroundImage:
                        "linear-gradient(180deg, var(--admin-chart-3) 0%, var(--admin-chart-5) 100%)",
                    }}
                    title={`${pt.date}: ${pt.count} published`}
                  />
                  <span className="truncate text-[10px] font-medium text-muted">{pt.label}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Top Articles by Reads & Unread Enquiries */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-text">Top Articles by Reads</h2>
            <Link
              href="/admin/articles?sortBy=views"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue hover:underline"
            >
              <span>Explore</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <ol className="divide-y divide-border">
            {(data.topArticles ?? []).length === 0 ? (
              <li className="py-4 text-xs text-muted">No published reads tracked yet.</li>
            ) : (
              (data.topArticles ?? []).map((item, idx) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--admin-status-blue-bg)] text-xs font-bold text-[var(--admin-status-blue-text)]">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <Link
                        href={`/admin/articles/${item.id}/edit`}
                        className="line-clamp-1 text-xs font-semibold text-text hover:text-brand-blue"
                      >
                        {item.title}
                      </Link>
                      <span className="text-[11px] text-muted">{item.categoryLabel}</span>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-text">
                    {item.views.toLocaleString()}
                  </span>
                </li>
              ))
            )}
          </ol>
        </section>

        <section className="rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-heading text-lg font-bold text-text">
              Unread Tips &amp; Enquiries ({data.stats.newEnquiriesCount})
            </h2>
            <Link
              href="/admin/enquiries?status=new"
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue hover:underline"
            >
              <span>Inbox</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-border">
            {(data.unreadEnquiries ?? []).length === 0 ? (
              <p className="py-4 text-xs text-muted">All inbox messages and tips are triaged.</p>
            ) : (
              (data.unreadEnquiries ?? []).map((enq) => (
                <Link
                  key={enq.id}
                  href="/admin/enquiries?status=new"
                  className="block py-2.5 transition-colors hover:bg-[var(--admin-card-subtle)]"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-text">{enq.subject}</span>
                    <span className="rounded-pill bg-[var(--admin-status-amber-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--admin-status-amber-text)] uppercase">
                      {enq.category}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">
                    From {enq.name} • {formatRelative(enq.receivedAt, data.serverNowIso)}
                  </p>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Scheduled Publishing Calendar Queue (Next 10 in Asia/Kolkata IST) */}
      <section className="rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold text-text">
              Scheduled Publishing Queue (Next 10 — IST)
            </h2>
            <p className="text-xs text-muted">
              Upcoming articles remain hidden publicly until their exact IST go-live timestamp.
            </p>
          </div>
          <Link
            href="/admin/articles?tab=scheduled"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue hover:underline"
          >
            <span>Manage Scheduled</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {(data.upcomingScheduled ?? []).length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-[var(--admin-card-subtle)] py-6 text-center text-xs text-muted">
            No articles scheduled yet. Choose &ldquo;Schedule&rdquo; in the article editor to queue
            a timed dispatch.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(data.upcomingScheduled ?? []).map((item) => {
              const dt = item.scheduledAt ? new Date(item.scheduledAt) : null;
              const monthLabel = dt
                ? dt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", month: "short" })
                : "—";
              const dayLabel = dt
                ? dt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit" })
                : "—";
              const timeLabel = dt
                ? dt.toLocaleTimeString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: true,
                  })
                : "—";
              return (
                <Link
                  key={item.id}
                  href={`/admin/articles/${item.id}/edit`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3 transition-colors hover:border-brand-blue"
                >
                  <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-blue text-on-brand">
                    <span className="text-[10px] font-bold uppercase">{monthLabel}</span>
                    <span className="font-heading text-base leading-none font-bold">
                      {dayLabel}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 font-heading text-xs font-bold text-text">
                      {item.title}
                    </p>
                    <p className="mt-1 text-[11px] text-muted">
                      {timeLabel} IST • {item.categoryLabel}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
