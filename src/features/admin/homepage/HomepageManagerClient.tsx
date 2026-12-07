"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Layers,
  Pin,
  Plus,
  Save,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
  Zap,
} from "lucide-react";
import { HOME_SECTIONS } from "@/features/home/sections.config";
import type { HomepageConfig } from "@/server/repositories/homepage.service";
import { cn } from "@/lib/utils";
import { useAdminFeedback } from "../components/AdminToast";

export interface PublishedArticleOption {
  id: string;
  title: string;
  slug: string;
  category: string;
  publishedAt: string;
  views: number;
  isFeatured: boolean;
  featuredOrder: number;
}

export function HomepageManagerClient({
  initialConfig,
  publishedArticles,
}: {
  initialConfig: HomepageConfig;
  publishedArticles: PublishedArticleOption[];
}) {
  const { notify } = useAdminFeedback();
  const [config, setConfig] = useState<HomepageConfig>(initialConfig);
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const byId = new Map(publishedArticles.map((a) => [a.id, a]));
  const pinnedList = config.pinnedArticleIds
    .map((id) => byId.get(id))
    .filter((a): a is PublishedArticleOption => Boolean(a));

  const availablePool = publishedArticles.filter((a) => {
    if (config.pinnedArticleIds.includes(a.id)) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q);
  });

  function pinArticle(id: string) {
    if (config.pinnedArticleIds.length >= 6) {
      notify("Hero supports up to 6 pinned slots.", "info");
      return;
    }
    setConfig((prev) => ({
      ...prev,
      heroMode: "manual",
      pinnedArticleIds: [...prev.pinnedArticleIds, id],
    }));
  }

  function unpinArticle(id: string) {
    setConfig((prev) => ({
      ...prev,
      pinnedArticleIds: prev.pinnedArticleIds.filter((item) => item !== id),
    }));
  }

  function movePinned(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= config.pinnedArticleIds.length) return;
    setConfig((prev) => {
      const next = [...prev.pinnedArticleIds];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...prev, pinnedArticleIds: next };
    });
  }

  const normalizedSections = (() => {
    const overrides = new Map(config.sections.map((s) => [s.id, s]));
    return HOME_SECTIONS.map((sec, idx) => ({
      id: sec.id,
      label: "title" in sec ? sec.title : sec.id.toUpperCase(),
      visible: overrides.get(sec.id)?.visible ?? true,
      order: overrides.get(sec.id)?.order ?? idx,
    })).sort((a, b) => a.order - b.order);
  })();

  function updateSectionList(next: typeof normalizedSections) {
    setConfig((prev) => ({
      ...prev,
      sections: next.map((item, idx) => ({
        id: item.id,
        visible: item.visible,
        order: idx,
      })),
    }));
  }

  function moveSection(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= normalizedSections.length) return;
    const next = [...normalizedSections];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    updateSectionList(next);
  }

  function toggleSectionVisibility(id: string) {
    const next = normalizedSections.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s));
    updateSectionList(next);
  }

  function addTrendingId(id: string) {
    if (config.manualTrendingIds.includes(id)) return;
    if (config.manualTrendingIds.length >= 6) {
      notify("Trending rail displays up to 6 articles.", "info");
      return;
    }
    setConfig((prev) => ({
      ...prev,
      trendingMode: "manual",
      manualTrendingIds: [...prev.manualTrendingIds, id],
    }));
  }

  function removeTrendingId(id: string) {
    setConfig((prev) => ({
      ...prev,
      manualTrendingIds: prev.manualTrendingIds.filter((item) => item !== id),
    }));
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/homepage", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(config),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        notify(err.error || "Could not save homepage settings.", "error");
        return;
      }
      const data = (await res.json()) as { config: HomepageConfig };
      setConfig(data.config);
      notify("Homepage hero settings saved and cache refreshed.", "success");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted">Dashboard &gt; Homepage</p>
          <h1 className="font-heading text-2xl font-bold text-text sm:text-3xl">
            Homepage &amp; Hero Manager
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Control automatic latest rotation or manually pin headline stories, carousel speed, and
            slot count.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-5 py-2.5 text-sm font-semibold text-on-brand shadow-card hover:bg-brand-navy disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? "Saving..." : "Save & Publish Live"}</span>
        </button>
      </div>

      {/* Hero Playback & Mode Controls */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <Sliders className="h-4 w-4 text-brand-blue" />
            <h2 className="font-heading text-base font-bold text-text">Hero Carousel Behaviour</h2>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-muted">Selection Mode</span>
            <div className="grid grid-cols-2 gap-2.5">
              {(
                [
                  {
                    id: "auto",
                    title: "Auto (Latest N)",
                    desc: "Most recent published articles sorted by date",
                  },
                  {
                    id: "manual",
                    title: "Manual Pin",
                    desc: "Pinned stories first, empty slots fill with latest",
                  },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setConfig((prev) => ({ ...prev, heroMode: opt.id }))}
                  className={cn(
                    "rounded-xl border p-3 text-left transition-colors",
                    config.heroMode === opt.id
                      ? "border-brand-blue bg-[var(--admin-status-blue-bg)]"
                      : "border-border bg-[var(--admin-card-subtle)] hover:border-border-strong"
                  )}
                >
                  <p className="text-xs font-bold text-text">{opt.title}</p>
                  <p className="mt-1 text-[11px] leading-snug text-muted">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-1">
            <div>
              <label
                htmlFor="hp-slide-count"
                className="mb-1 block text-xs font-semibold text-muted"
              >
                Slides (1–6)
              </label>
              <input
                id="hp-slide-count"
                type="number"
                min={1}
                max={6}
                value={config.heroSlideCount}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    heroSlideCount: Math.max(
                      1,
                      Math.min(6, Number.parseInt(e.target.value || "4", 10) || 4)
                    ),
                  }))
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-sm text-text"
              />
            </div>

            <div>
              <label htmlFor="hp-interval" className="mb-1 block text-xs font-semibold text-muted">
                Interval (seconds)
              </label>
              <input
                id="hp-interval"
                type="number"
                min={2}
                max={15}
                value={Math.round(config.heroIntervalMs / 1000)}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    heroIntervalMs:
                      Math.max(2, Math.min(15, Number.parseInt(e.target.value || "6", 10) || 6)) *
                      1000,
                  }))
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-sm text-text"
              />
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5 text-sm font-medium text-text">
            <span>Autoplay Carousel (pauses on hover/focus)</span>
            <input
              type="checkbox"
              checked={config.heroAutoplay}
              onChange={(e) => setConfig((prev) => ({ ...prev, heroAutoplay: e.target.checked }))}
              className="h-4 w-4 accent-brand-blue"
            />
          </label>
        </section>

        {/* Pinned Hero Order + Picker */}
        <section className="space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Pin className="h-4 w-4 text-brand-red" />
              <h2 className="font-heading text-base font-bold text-text">
                Pinned Hero Queue ({pinnedList.length}/{config.heroSlideCount})
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-pill bg-[var(--admin-status-blue-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--admin-status-blue-text)]">
              <Sparkles className="h-3 w-3" />
              {config.heroMode === "auto"
                ? "Auto mode ignores pins & uses latest published"
                : "Empty slots auto-fill with latest published"}
            </span>
          </div>

          {pinnedList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-[var(--admin-card-subtle)] p-5 text-center text-xs text-muted">
              No stories pinned. Pick published articles below to pin them into slots 1–
              {config.heroSlideCount}, or keep Auto mode active.
            </div>
          ) : (
            <ol className="space-y-2">
              {pinnedList.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-blue text-xs font-bold text-on-brand">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text">{item.title}</p>
                      <p className="text-[11px] text-muted uppercase">{item.category}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => movePinned(idx, -1)}
                      disabled={idx === 0}
                      title="Move up"
                      className="rounded-lg border border-border p-1.5 text-muted hover:text-text disabled:opacity-40"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePinned(idx, 1)}
                      disabled={idx === pinnedList.length - 1}
                      title="Move down"
                      className="rounded-lg border border-border p-1.5 text-muted hover:text-text disabled:opacity-40"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => unpinArticle(item.id)}
                      title="Unpin"
                      className="rounded-lg border border-border p-1.5 text-muted hover:text-brand-red"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          )}

          <div className="space-y-2 border-t border-border pt-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search published stories to pin..."
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] py-2 pr-3 pl-9 text-xs text-text placeholder:text-muted"
              />
            </div>

            <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border">
              {availablePool.slice(0, 12).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-text">{item.title}</p>
                    <p className="text-[11px] text-muted uppercase">{item.category}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => pinArticle(item.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-[var(--admin-card)] px-2.5 py-1 font-semibold text-brand-blue hover:border-brand-blue"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Pin</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Breaking News Ticker + Trending Now + Homepage Section Order */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-brand-red" />
              <h2 className="font-heading text-base font-bold text-text">Breaking News Ticker</h2>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-text">
              <input
                type="checkbox"
                checked={config.breakingTicker.enabled}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    breakingTicker: { ...prev.breakingTicker, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 rounded accent-brand-red"
              />
              <span>Live</span>
            </label>
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Ticker Headline (EN)
              </label>
              <input
                value={config.breakingTicker.text}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    breakingTicker: { ...prev.breakingTicker, text: e.target.value },
                  }))
                }
                placeholder="Breaking: Parliament Committee releases final DPDP enforcement timeline"
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Ticker Headline (HI, Optional)
              </label>
              <input
                value={config.breakingTicker.textHi}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    breakingTicker: { ...prev.breakingTicker, textHi: e.target.value },
                  }))
                }
                className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">Target Link</label>
                <input
                  value={config.breakingTicker.href}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      breakingTicker: { ...prev.breakingTicker, href: e.target.value },
                    }))
                  }
                  placeholder="/article/..."
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Auto-Expire At (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={
                    config.breakingTicker.expiresAt
                      ? config.breakingTicker.expiresAt.slice(0, 16)
                      : ""
                  }
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      breakingTicker: {
                        ...prev.breakingTicker,
                        expiresAt: e.target.value ? new Date(e.target.value).toISOString() : "",
                      },
                    }))
                  }
                  className="w-full rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-brand-blue" />
                <h3 className="font-heading text-sm font-bold text-text">Trending Now Selection</h3>
              </div>
              <select
                value={config.trendingMode}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    trendingMode: e.target.value === "manual" ? "manual" : "auto",
                  }))
                }
                className="rounded-lg border border-border bg-[var(--admin-card-subtle)] px-2.5 py-1 text-xs font-semibold text-text"
              >
                <option value="auto">Auto (Top Reads)</option>
                <option value="manual">Manual Override</option>
              </select>
            </div>

            {config.trendingMode === "manual" && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        addTrendingId(e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="flex-1 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs text-text"
                  >
                    <option value="">+ Add published story to Trending Now...</option>
                    {publishedArticles
                      .filter((a) => !config.manualTrendingIds.includes(a.id))
                      .slice(0, 40)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.title} ({a.views} views)
                        </option>
                      ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  {config.manualTrendingIds.map((id, i) => {
                    const art = byId.get(id);
                    if (!art) return null;
                    return (
                      <div
                        key={id}
                        className="flex items-center justify-between rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2 text-xs"
                      >
                        <span className="truncate font-semibold text-text">
                          #{i + 1} {art.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeTrendingId(id)}
                          className="text-muted hover:text-brand-red"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-brand-blue" />
              <h2 className="font-heading text-base font-bold text-text">
                Homepage Sections Order &amp; Visibility
              </h2>
            </div>
            <span className="text-[11px] text-muted">{normalizedSections.length} bands</span>
          </div>

          <div className="space-y-2">
            {normalizedSections.map((sec, idx) => (
              <div
                key={sec.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-[var(--admin-card-subtle)] px-3 py-2"
              >
                <label className="flex min-w-0 flex-1 items-center gap-2.5 text-xs font-semibold text-text">
                  <input
                    type="checkbox"
                    checked={sec.visible}
                    onChange={() => toggleSectionVisibility(sec.id)}
                    className="h-4 w-4 rounded accent-brand-blue"
                  />
                  <span className={cn("truncate", !sec.visible && "text-muted line-through")}>
                    {sec.label}
                  </span>
                </label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveSection(idx, -1)}
                    className="rounded-lg border border-border p-1 text-muted hover:text-text disabled:opacity-35"
                    aria-label={`Move ${sec.label} up`}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === normalizedSections.length - 1}
                    onClick={() => moveSection(idx, 1)}
                    className="rounded-lg border border-border p-1 text-muted hover:text-text disabled:opacity-35"
                    aria-label={`Move ${sec.label} down`}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </form>
  );
}
