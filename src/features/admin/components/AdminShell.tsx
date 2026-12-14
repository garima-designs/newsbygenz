"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Camera,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileText,
  Film,
  FolderKanban,
  Home,
  Image as ImageIcon,
  LayoutTemplate,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldCheck,
  Tags,
  Users,
  X,
} from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { AuthorAvatar } from "@/components/ui/AuthorAvatar";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { cn } from "@/lib/utils";
import type { UserDto } from "@/server/auth/session";
import { AdminFeedbackProvider } from "./AdminToast";
import { ProfilePhotoUploader } from "./ProfilePhotoUploader";

interface AdminShellProps {
  user: UserDto;
  newEnquiriesCount: number;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: Home, exact: true },
  { href: "/admin/homepage", label: "Homepage", icon: LayoutTemplate, exact: false },
  { href: "/admin/articles", label: "Articles", icon: FileText, exact: false },
  { href: "/admin/shows", label: "Shows & Videos", icon: Film, exact: false },
  { href: "/admin/categories", label: "Categories", icon: FolderKanban, exact: false },
  { href: "/admin/authors", label: "Authors", icon: Users, exact: false },
  { href: "/admin/tags", label: "Tags", icon: Tags, exact: false },
  { href: "/admin/enquiries", label: "Enquiries", icon: Mail, exact: false },
  { href: "/admin/media", label: "Media", icon: ImageIcon, exact: false },
  { href: "/admin/users", label: "Users", icon: ShieldCheck, exact: false },
  { href: "/admin/audit-logs", label: "Audit Logs", icon: ClipboardList, exact: false },
  { href: "/admin/settings", label: "Settings", icon: Settings, exact: false },
] as const;

function buildBreadcrumb(pathname: string): Array<{ label: string; href?: string }> {
  const clean = pathname.replace(/^\/admin\/?/, "");
  if (!clean) return [];
  const parts = clean.split("/").filter(Boolean);
  const crumbs: Array<{ label: string; href?: string }> = [{ label: "Dashboard", href: "/admin" }];
  const map: Record<string, string> = {
    homepage: "Homepage",
    articles: "Articles",
    shows: "Shows & Videos",
    new: "New Article",
    edit: "Edit Article",
    categories: "Categories",
    authors: "Authors",
    tags: "Tags",
    enquiries: "Enquiries",
    media: "Media Library",
    users: "Users & Roles",
    "audit-logs": "Audit Logs",
    settings: "Settings",
  };
  parts.forEach((part, idx) => {
    const isObjectIdSegment = part.length > 16 && /^[a-f0-9]+$/i.test(part);
    if (isObjectIdSegment) {
      return;
    }
    const label = map[part] ?? part;
    crumbs.push({
      label,
      href: idx < parts.length - 1 ? `/admin/${parts.slice(0, idx + 1).join("/")}` : undefined,
    });
  });
  return crumbs;
}

export function AdminShell({ user, newEnquiriesCount, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarOverride, setAvatarOverride] = useState<string | null>(null);
  const currentAvatar = avatarOverride ?? user.avatar;
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [draftAvatar, setDraftAvatar] = useState(user.avatar);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");

  async function saveSelfPhoto() {
    setSavingPhoto(true);
    setPhotoError("");
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ avatar: draftAvatar }),
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setPhotoError(j.error || "Could not save profile photo.");
        return;
      }
      setAvatarOverride(draftAvatar);
      setPhotoModalOpen(false);
      router.refresh();
    } finally {
      setSavingPhoto(false);
    }
  }

  const visibleNav = NAV_ITEMS.filter((item) => {
    if (user.role === "author") {
      return ["/admin", "/admin/articles", "/admin/media", "/admin/settings"].includes(item.href);
    }
    if (user.role === "editor" && item.href === "/admin/users") {
      return false;
    }
    return true;
  });

  const breadcrumbs = buildBreadcrumb(pathname);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/admin/login");
  }

  const sidebarContent = (
    <div
      className="flex h-full flex-col justify-between px-3 py-5 text-on-brand"
      style={{ backgroundImage: "var(--admin-sidebar-bg)" }}
    >
      <div>
        <div className="mb-6 flex items-center justify-between px-3">
          <Link href="/admin" className="block" onClick={() => setDrawerOpen(false)}>
            <Logo priority className="h-10 w-auto drop-shadow-[0_2px_8px_rgba(255,255,255,0.2)]" />
          </Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-on-brand/80 hover:bg-brand-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Admin navigation" className="space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "text-on-brand shadow-card"
                    : "text-on-brand/80 hover:bg-brand-white/10 hover:text-on-brand"
                )}
                style={active ? { backgroundImage: "var(--admin-sidebar-active)" } : undefined}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.href === "/admin/enquiries" && newEnquiriesCount > 0 && (
                  <span className="rounded-pill bg-brand-red px-1.5 py-0.5 text-[10px] font-bold text-on-brand">
                    {newEnquiriesCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[var(--admin-sidebar-border)] pt-3">
        <Link
          href="/admin/settings"
          onClick={() => setDrawerOpen(false)}
          className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 hover:bg-brand-white/10"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <AuthorAvatar
              src={currentAvatar}
              name={user.name}
              size="sm"
              className="border-white/25"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-on-brand">{user.name}</p>
              <p className="truncate text-[11px] text-on-brand/65 capitalize">
                {user.role.replace("_", " ")}
              </p>
            </div>
          </div>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-on-brand/70" />
        </Link>
      </div>
    </div>
  );

  return (
    <AdminFeedbackProvider>
      <div className="admin-cms-shell flex min-h-screen bg-[var(--admin-canvas)] text-text">
        {/* Desktop fixed sidebar */}
        <aside className="hidden w-[228px] shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile / tablet drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-[70] flex lg:hidden">
            <div
              className="fixed inset-0 bg-bg/60 backdrop-blur-sm"
              onClick={() => setDrawerOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 h-full w-64 shadow-glass">{sidebarContent}</aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topbar */}
          <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-border bg-[var(--admin-card)]/90 px-4 py-3 backdrop-blur-md md:px-7">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-lg border border-border p-2 text-text hover:bg-[var(--admin-card-subtle)] lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              {breadcrumbs.length > 0 ? (
                <nav
                  aria-label="Breadcrumb"
                  className="hidden items-center gap-1.5 text-xs sm:flex"
                >
                  {breadcrumbs.map((crumb, idx) => (
                    <span key={`${crumb.label}-${idx}`} className="flex items-center gap-1.5">
                      {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-muted" />}
                      {crumb.href ? (
                        <Link href={crumb.href} className="text-muted hover:text-text">
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className="font-semibold text-text">{crumb.label}</span>
                      )}
                    </span>
                  ))}
                </nav>
              ) : (
                <p className="hidden text-xs font-medium text-muted sm:block">Editorial Console</p>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href="/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-[var(--admin-card)] px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:border-border-strong hover:bg-[var(--admin-card-subtle)]"
              >
                <span>View Website</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>

              <Link
                href="/admin/enquiries?status=new"
                aria-label={`New enquiries (${newEnquiriesCount})`}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-[var(--admin-card)] text-text hover:bg-[var(--admin-card-subtle)]"
              >
                <Bell className="h-4 w-4" />
                {newEnquiriesCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-pill bg-brand-red px-1 text-[10px] font-bold text-on-brand">
                    {newEnquiriesCount}
                  </span>
                )}
              </Link>

              <ThemeToggle />

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  aria-label="User menu"
                  className="flex items-center gap-1.5 rounded-pill border border-border bg-[var(--admin-card-subtle)] p-1 pr-2 text-xs font-semibold text-text"
                >
                  <AuthorAvatar src={currentAvatar} name={user.name} size="xs" />
                  <ChevronDown className="h-3.5 w-3.5 text-muted" />
                </button>

                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-xl border border-border bg-[var(--admin-card)] p-1.5 shadow-glass">
                    <div className="border-b border-border px-3 py-2">
                      <p className="truncate text-xs font-semibold text-text">{user.name}</p>
                      <p className="truncate text-[11px] text-muted">{user.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setDraftAvatar(currentAvatar);
                        setPhotoError("");
                        setPhotoModalOpen(true);
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-text hover:bg-[var(--admin-card-subtle)]"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Change Profile Photo</span>
                    </button>
                    <Link
                      href="/admin/settings"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-text hover:bg-[var(--admin-card-subtle)]"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      <span>Profile & Settings</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-brand-red hover:bg-[var(--admin-status-red-bg)]"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          <main className="flex-1 p-4 md:p-7">
            {user.mustChangePassword && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-red/30 bg-[var(--admin-status-red-bg)] px-4 py-3 text-xs text-text">
                <div className="flex items-center gap-2 font-semibold text-brand-red">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    Temporary password active — please update your password in Settings to keep your
                    account secure.
                  </span>
                </div>
                <Link
                  href="/admin/settings#password"
                  className="rounded-lg bg-brand-red px-3 py-1.5 font-semibold text-on-brand hover:opacity-90"
                >
                  Change Password →
                </Link>
              </div>
            )}
            {children}
          </main>
        </div>
      </div>

      {photoModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Update your profile photo"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-bg/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-6 shadow-glass">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-heading text-lg font-bold text-text">Your Profile Photo</h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPhotoModalOpen(false)}
                className="rounded-lg p-1 text-muted hover:text-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ProfilePhotoUploader
              value={draftAvatar}
              name={user.name}
              onChange={setDraftAvatar}
              onError={setPhotoError}
            />

            {photoError && (
              <p role="alert" className="text-xs font-semibold text-[var(--admin-status-red-text)]">
                {photoError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPhotoModalOpen(false)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingPhoto}
                onClick={() => void saveSelfPhoto()}
                className="rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand disabled:opacity-60"
              >
                {savingPhoto ? "Saving..." : "Save Photo"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminFeedbackProvider>
  );
}
