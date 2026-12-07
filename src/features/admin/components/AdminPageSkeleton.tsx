export function AdminShellSkeleton() {
  return (
    <div className="min-h-screen bg-[var(--admin-canvas)] text-text lg:flex">
      {/* Static Sidebar Placeholder */}
      <aside className="hidden w-[230px] shrink-0 flex-col bg-gradient-to-b from-[var(--admin-sidebar-from)] to-[var(--admin-sidebar-to)] p-5 lg:flex">
        <div className="skeleton-shimmer h-9 w-36 rounded-xl bg-white/10" />
        <div className="mt-8 space-y-2.5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="skeleton-shimmer h-10 w-full rounded-xl bg-white/10" />
          ))}
        </div>
      </aside>

      {/* Main Column Placeholder */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border bg-[var(--admin-topbar)] px-5 lg:px-8">
          <div className="skeleton-shimmer h-4 w-40 rounded-pill bg-[var(--admin-card-subtle)]" />
          <div className="flex items-center gap-3">
            <div className="skeleton-shimmer h-9 w-28 rounded-xl bg-[var(--admin-card-subtle)]" />
            <div className="skeleton-shimmer h-9 w-9 rounded-full bg-[var(--admin-card-subtle)]" />
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8">
          <AdminPageSkeleton />
        </main>
      </div>
    </div>
  );
}

export function AdminPageSkeleton() {
  return (
    <div aria-label="Loading admin view" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="skeleton-shimmer h-3.5 w-36 rounded-pill bg-[var(--admin-card-subtle)]" />
          <div className="skeleton-shimmer h-8 w-56 rounded-xl bg-[var(--admin-card-subtle)]" />
        </div>
        <div className="skeleton-shimmer h-10 w-32 rounded-xl bg-[var(--admin-card-subtle)]" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="skeleton-shimmer h-24 rounded-2xl border border-border bg-[var(--admin-card)]"
          />
        ))}
      </div>

      <div className="skeleton-shimmer h-80 rounded-2xl border border-border bg-[var(--admin-card)]" />
    </div>
  );
}
