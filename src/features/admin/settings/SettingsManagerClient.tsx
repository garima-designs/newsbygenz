"use client";

import { useState, type FormEvent } from "react";
import { Globe, KeyRound, Save, Share2 } from "lucide-react";
import { useAdminFeedback } from "../components/AdminToast";

interface SiteSettingsData {
  siteName: string;
  tagline: string;
  contactEmail: string;
  featuredCount: number;
  defaultSeo: {
    title: string;
    description: string;
  };
  socialLinks: {
    youtube?: string;
    instagram?: string;
    facebook?: string;
    x?: string;
    linkedin?: string;
  };
}

export function SettingsManagerClient({
  initialSettings,
  canEditSiteSettings,
  userEmail,
}: {
  initialSettings: SiteSettingsData;
  canEditSiteSettings: boolean;
  userEmail: string;
}) {
  const { notify } = useAdminFeedback();
  const [settings, setSettings] = useState<SiteSettingsData>(initialSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  async function saveSettings(e: FormEvent) {
    e.preventDefault();
    if (!canEditSiteSettings) return;
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        notify("Site settings saved.", "success");
      } else {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        notify(j.error || "Could not save settings.", "error");
      }
    } finally {
      setSavingSettings(false);
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      notify("New password and confirmation do not match.", "error");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      if (res.ok) {
        notify("Password updated cleanly.", "success");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        notify(j.error || "Could not change password.", "error");
      }
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-muted">Dashboard &gt; Settings</p>
        <h1 className="font-heading text-2xl font-bold text-text sm:text-3xl">Settings</h1>
        <p className="mt-0.5 text-sm text-muted">
          Configure global Khabar By GenZ editorial metadata, social channels, and account security.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={(e) => void saveSettings(e)}
          className="space-y-5 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card lg:col-span-2"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <Globe className="text-primary h-5 w-5" />
              <h2 className="font-heading text-lg font-bold text-text">Publication Settings</h2>
            </div>
            {!canEditSiteSettings && (
              <span className="rounded-pill bg-[var(--admin-status-amber-bg)] px-2.5 py-0.5 text-xs font-semibold text-[var(--admin-status-amber-text)]">
                Super Admin Only
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">Site Name</label>
              <input
                type="text"
                disabled={!canEditSiteSettings}
                value={settings.siteName}
                onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">Contact Email</label>
              <input
                type="email"
                disabled={!canEditSiteSettings}
                value={settings.contactEmail}
                onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-muted">Tagline</label>
              <input
                type="text"
                disabled={!canEditSiteSettings}
                value={settings.tagline}
                onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Hero Featured Slides
              </label>
              <input
                type="number"
                min={1}
                max={8}
                disabled={!canEditSiteSettings}
                value={settings.featuredCount}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    featuredCount: Number.parseInt(e.target.value || "4", 10) || 4,
                  })
                }
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
              Default SEO
            </h3>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">Meta Title</label>
              <input
                type="text"
                disabled={!canEditSiteSettings}
                value={settings.defaultSeo.title}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultSeo: { ...settings.defaultSeo, title: e.target.value },
                  })
                }
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Meta Description
              </label>
              <textarea
                rows={3}
                disabled={!canEditSiteSettings}
                value={settings.defaultSeo.description}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultSeo: { ...settings.defaultSeo, description: e.target.value },
                  })
                }
                className="w-full rounded-xl border border-border bg-surface p-3 text-sm text-text disabled:opacity-60"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center gap-2">
              <Share2 className="h-4 w-4 text-muted" />
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                Social Channels
              </h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {(["youtube", "instagram", "facebook", "x", "linkedin"] as const).map((net) => (
                <div key={net}>
                  <label className="mb-1 block text-xs font-semibold text-muted capitalize">
                    {net === "x" ? "X (Twitter)" : net}
                  </label>
                  <input
                    type="url"
                    disabled={!canEditSiteSettings}
                    value={settings.socialLinks[net] || ""}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        socialLinks: { ...settings.socialLinks, [net]: e.target.value },
                      })
                    }
                    placeholder="https://..."
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60"
                  />
                </div>
              ))}
            </div>
          </div>

          {canEditSiteSettings && (
            <div className="flex justify-end border-t border-border pt-4">
              <button
                type="submit"
                disabled={savingSettings}
                className="bg-primary hover:bg-primary-hover inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingSettings ? "Saving..." : "Save Site Settings"}
              </button>
            </div>
          )}
        </form>

        <form
          onSubmit={(e) => void changePassword(e)}
          className="h-fit space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card"
        >
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <KeyRound className="text-primary h-5 w-5" />
            <h2 className="font-heading text-lg font-bold text-text">Change Password</h2>
          </div>

          <p className="text-xs text-muted">
            Signed in as <span className="font-semibold text-text">{userEmail}</span>
          </p>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">Current Password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              New Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-muted">
              Confirm New Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="bg-primary hover:bg-primary-hover w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {savingPassword ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
