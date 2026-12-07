import type { Metadata } from "next";
import { requireSession } from "@/server/auth/guards";
import { getSiteSettings } from "@/server/repositories/adminOperations.service";
import { SettingsManagerClient } from "@/features/admin/settings/SettingsManagerClient";

export const metadata: Metadata = {
  title: "Settings | Khabar By GenZ CMS",
  robots: { index: false, follow: false },
};

export default async function AdminSettingsPage() {
  const user = await requireSession();
  const settings = (await getSiteSettings()) as {
    siteName: string;
    tagline: string;
    contactEmail: string;
    featuredCount: number;
    defaultSeo: { title: string; description: string };
    socialLinks: {
      youtube?: string;
      instagram?: string;
      facebook?: string;
      x?: string;
      linkedin?: string;
    };
  };

  return (
    <SettingsManagerClient
      initialSettings={settings}
      canEditSiteSettings={user.role === "super_admin"}
      userEmail={user.email}
    />
  );
}
