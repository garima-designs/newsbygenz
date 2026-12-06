import type { Metadata } from "next";
import { EditorialInfoPage } from "@/features/static/EditorialInfoPage";
import { getMessages } from "@/i18n/messages";

const enCopy = getMessages("en").staticPages.tips;

export const metadata: Metadata = {
  title: enCopy.metaTitle,
  description: enCopy.metaDescription,
};

export default function TipsPage() {
  return <EditorialInfoPage pageKey="tips" />;
}
