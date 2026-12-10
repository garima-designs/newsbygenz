"use client";

import { useState, type FormEvent } from "react";
import { Globe, KeyRound, Plus, Save, Share2, Trash2, UserCircle2 } from "lucide-react";
import type { SiteSettingsDto } from "@/types/settings";
import { useAdminFeedback } from "../components/AdminToast";
import { ProfilePhotoUploader } from "../components/ProfilePhotoUploader";

export function SettingsManagerClient({
  initialSettings,
  canEditSiteSettings,
  userEmail,
  userProfile,
}: {
  initialSettings: SiteSettingsDto;
  canEditSiteSettings: boolean;
  userEmail: string;
  userProfile?: {
    name: string;
    avatar: string;
    authorTitle: string;
    bio: string;
  };
}) {
  const { notify } = useAdminFeedback();
  const [settings, setSettings] = useState<SiteSettingsDto>(initialSettings);
  const [savingSettings, setSavingSettings] = useState(false);

  const [profileAvatar, setProfileAvatar] = useState(userProfile?.avatar ?? "");
  const [profileTitle, setProfileTitle] = useState(userProfile?.authorTitle ?? "Contributor");
  const [profileBio, setProfileBio] = useState(userProfile?.bio ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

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

  async function saveMyProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          avatar: profileAvatar,
          authorTitle: profileTitle,
          bio: profileBio,
        }),
      });
      if (res.ok) {
        notify("Your author profile & photo were updated.", "success");
      } else {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        notify(j.error || "Could not update profile.", "error");
      }
    } finally {
      setSavingProfile(false);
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
              <Globe className="h-5 w-5 text-primary" />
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
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Default Social OG Image URL
              </label>
              <input
                type="text"
                disabled={!canEditSiteSettings}
                value={settings.defaultSeo.ogImage || ""}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultSeo: { ...settings.defaultSeo, ogImage: e.target.value },
                  })
                }
                placeholder="/brand/logo-app-icon.png"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text disabled:opacity-60"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
              Brand Identity, CTA &amp; Localization
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">Logo (Light)</label>
                <input
                  type="text"
                  disabled={!canEditSiteSettings}
                  value={settings.logoLightUrl}
                  onChange={(e) => setSettings({ ...settings, logoLightUrl: e.target.value })}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">Logo (Dark)</label>
                <input
                  type="text"
                  disabled={!canEditSiteSettings}
                  value={settings.logoDarkUrl}
                  onChange={(e) => setSettings({ ...settings, logoDarkUrl: e.target.value })}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">Favicon URL</label>
                <input
                  type="text"
                  disabled={!canEditSiteSettings}
                  value={settings.faviconUrl}
                  onChange={(e) => setSettings({ ...settings, faviconUrl: e.target.value })}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Subscribe Button Text
                </label>
                <input
                  type="text"
                  disabled={!canEditSiteSettings}
                  value={settings.subscribeText}
                  onChange={(e) => setSettings({ ...settings, subscribeText: e.target.value })}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Subscribe Link URL
                </label>
                <input
                  type="text"
                  disabled={!canEditSiteSettings}
                  value={settings.subscribeUrl}
                  onChange={(e) => setSettings({ ...settings, subscribeUrl: e.target.value })}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Default Language
                </label>
                <select
                  disabled={!canEditSiteSettings}
                  value={settings.defaultLanguage}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultLanguage: e.target.value === "hi" ? "hi" : "en",
                    })
                  }
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
                >
                  <option value="en">English (EN)</option>
                  <option value="hi">Hindi (HI)</option>
                </select>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-xs">
              <div>
                <p className="font-semibold text-text">Show English-only articles in Hindi mode</p>
                <p className="text-[11px] text-muted">
                  When on, articles without a manual Hindi version remain visible with an
                  &ldquo;English&rdquo; badge instead of hiding them.
                </p>
              </div>
              <input
                type="checkbox"
                disabled={!canEditSiteSettings}
                checked={settings.showEnglishInHindiMode !== false}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    showEnglishInHindiMode: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-brand-blue"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Default Weather City
                </label>
                <input
                  type="text"
                  disabled={!canEditSiteSettings}
                  value={settings.defaultWeatherCity}
                  onChange={(e) => setSettings({ ...settings, defaultWeatherCity: e.target.value })}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  disabled={!canEditSiteSettings}
                  value={settings.defaultWeatherLat}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultWeatherLat: Number.parseFloat(e.target.value || "30.7046"),
                    })
                  }
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  disabled={!canEditSiteSettings}
                  value={settings.defaultWeatherLon}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      defaultWeatherLon: Number.parseFloat(e.target.value || "76.7179"),
                    })
                  }
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted">
                  Google Analytics ID (GA4 G-...)
                </label>
                <input
                  type="text"
                  disabled={!canEditSiteSettings}
                  value={settings.analyticsId}
                  onChange={(e) => setSettings({ ...settings, analyticsId: e.target.value })}
                  placeholder="G-XXXXXXXXXX"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 font-mono text-xs text-text disabled:opacity-60"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-brand-red">
                  <input
                    type="checkbox"
                    disabled={!canEditSiteSettings}
                    checked={settings.maintenanceMode}
                    onChange={(e) =>
                      setSettings({ ...settings, maintenanceMode: e.target.checked })
                    }
                    className="h-4 w-4 rounded accent-brand-red"
                  />
                  <span>Enable Maintenance Mode (public site gated)</span>
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                Announcement Banner
              </h3>
              <label className="flex items-center gap-2 text-xs font-semibold text-text">
                <input
                  type="checkbox"
                  disabled={!canEditSiteSettings}
                  checked={settings.announcementBanner.enabled}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      announcementBanner: {
                        ...settings.announcementBanner,
                        enabled: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 rounded accent-brand-blue"
                />
                <span>Visible</span>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                disabled={!canEditSiteSettings}
                value={settings.announcementBanner.text}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcementBanner: { ...settings.announcementBanner, text: e.target.value },
                  })
                }
                placeholder="Banner text shown above header..."
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
              />
              <input
                type="text"
                disabled={!canEditSiteSettings}
                value={settings.announcementBanner.href}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    announcementBanner: { ...settings.announcementBanner, href: e.target.value },
                  })
                }
                placeholder="Optional link (/about, /contact, etc.)"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-text disabled:opacity-60"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                Custom Header Nav Override (Leave empty for Categories)
              </h3>
              {canEditSiteSettings && (
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      navItems: [
                        ...settings.navItems,
                        {
                          label: "",
                          href: "/",
                          order: settings.navItems.length + 1,
                          visible: true,
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-brand-blue"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Nav Item
                </button>
              )}
            </div>
            {settings.navItems.map((item, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-2">
                <input
                  disabled={!canEditSiteSettings}
                  value={item.label}
                  onChange={(e) => {
                    const next = [...settings.navItems];
                    next[idx] = { ...item, label: e.target.value };
                    setSettings({ ...settings, navItems: next });
                  }}
                  placeholder="Label"
                  className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-text"
                />
                <input
                  disabled={!canEditSiteSettings}
                  value={item.href}
                  onChange={(e) => {
                    const next = [...settings.navItems];
                    next[idx] = { ...item, href: e.target.value };
                    setSettings({ ...settings, navItems: next });
                  }}
                  placeholder="/politiq"
                  className="rounded-xl border border-border bg-surface px-3 py-1.5 font-mono text-xs text-text"
                />
                <label className="flex items-center gap-1 text-xs text-muted">
                  <input
                    type="checkbox"
                    disabled={!canEditSiteSettings}
                    checked={item.visible}
                    onChange={(e) => {
                      const next = [...settings.navItems];
                      next[idx] = { ...item, visible: e.target.checked };
                      setSettings({ ...settings, navItems: next });
                    }}
                  />
                  Show
                </label>
                <button
                  type="button"
                  disabled={!canEditSiteSettings}
                  onClick={() =>
                    setSettings({
                      ...settings,
                      navItems: settings.navItems.filter((_, i) => i !== idx),
                    })
                  }
                  className="rounded-lg p-1.5 text-muted hover:text-brand-red"
                  aria-label="Remove nav item"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                Custom Footer Legal Links (Leave empty for defaults)
              </h3>
              {canEditSiteSettings && (
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      footerLinks: [...settings.footerLinks, { label: "", href: "/about" }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-brand-blue"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Footer Link
                </button>
              )}
            </div>
            {settings.footerLinks.map((link, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2">
                <input
                  disabled={!canEditSiteSettings}
                  value={link.label}
                  onChange={(e) => {
                    const next = [...settings.footerLinks];
                    next[idx] = { ...link, label: e.target.value };
                    setSettings({ ...settings, footerLinks: next });
                  }}
                  placeholder="Link label"
                  className="rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-text"
                />
                <input
                  disabled={!canEditSiteSettings}
                  value={link.href}
                  onChange={(e) => {
                    const next = [...settings.footerLinks];
                    next[idx] = { ...link, href: e.target.value };
                    setSettings({ ...settings, footerLinks: next });
                  }}
                  placeholder="/privacy"
                  className="rounded-xl border border-border bg-surface px-3 py-1.5 font-mono text-xs text-text"
                />
                <button
                  type="button"
                  disabled={!canEditSiteSettings}
                  onClick={() =>
                    setSettings({
                      ...settings,
                      footerLinks: settings.footerLinks.filter((_, i) => i !== idx),
                    })
                  }
                  className="rounded-lg p-1.5 text-muted hover:text-brand-red"
                  aria-label="Remove footer link"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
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
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-primary-hover disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingSettings ? "Saving..." : "Save Site Settings"}
              </button>
            </div>
          )}
        </form>

        <div className="space-y-6">
          <form
            id="profile"
            onSubmit={(e) => void saveMyProfile(e)}
            className="h-fit space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card"
          >
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <UserCircle2 className="h-5 w-5 text-primary" />
              <h2 className="font-heading text-lg font-bold text-text">My Author Profile</h2>
            </div>

            <ProfilePhotoUploader
              value={profileAvatar}
              name={userProfile?.name || userEmail}
              onChange={setProfileAvatar}
              onError={(msg) => notify(msg, "error")}
              onSuccess={(msg) => notify(msg, "success")}
            />

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">Byline Role</label>
              <input
                value={profileTitle}
                onChange={(e) => setProfileTitle(e.target.value)}
                maxLength={80}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Short Author Bio
              </label>
              <textarea
                rows={2}
                value={profileBio}
                onChange={(e) => setProfileBio(e.target.value)}
                maxLength={500}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full rounded-xl bg-brand-blue px-4 py-2.5 text-sm font-semibold text-on-brand hover:opacity-95 disabled:opacity-60"
            >
              {savingProfile ? "Saving Profile..." : "Save Profile Photo & Bio"}
            </button>
          </form>

          <form
            id="password"
            onSubmit={(e) => void changePassword(e)}
            className="h-fit space-y-4 rounded-2xl border border-border bg-[var(--admin-card)] p-5 shadow-card"
          >
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <KeyRound className="h-5 w-5 text-primary" />
              <h2 className="font-heading text-lg font-bold text-text">Change Password</h2>
            </div>

            <p className="text-xs text-muted">
              Signed in as <span className="font-semibold text-text">{userEmail}</span>
            </p>

            <div>
              <label className="mb-1 block text-xs font-semibold text-muted">
                Current Password
              </label>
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
              className="w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-brand hover:bg-primary-hover disabled:opacity-60"
            >
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
