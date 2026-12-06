import type { Metadata } from "next";
import { EditorialInfoPage } from "@/features/static/EditorialInfoPage";
import { getMessages } from "@/i18n/messages";

const enCopy = getMessages("en").staticPages.careers;

export const metadata: Metadata = {
  title: enCopy.metaTitle,
  description: enCopy.metaDescription,
};

export default function CareersPage() {
  return <EditorialInfoPage pageKey="careers" />;
}
