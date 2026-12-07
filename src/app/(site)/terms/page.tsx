import type { Metadata } from "next";
import { EditorialInfoPage } from "@/features/static/EditorialInfoPage";
import { getMessages } from "@/i18n/messages";

const enCopy = getMessages("en").staticPages.terms;

export const metadata: Metadata = {
  title: enCopy.metaTitle,
  description: enCopy.metaDescription,
};

export default function TermsPage() {
  return <EditorialInfoPage pageKey="terms" />;
}
