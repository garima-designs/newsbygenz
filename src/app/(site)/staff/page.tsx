import type { Metadata } from "next";
import { EditorialInfoPage } from "@/features/static/EditorialInfoPage";
import { getMessages } from "@/i18n/messages";

const enCopy = getMessages("en").staticPages.staff;

export const metadata: Metadata = {
  title: enCopy.metaTitle,
  description: enCopy.metaDescription,
};

export default function StaffPage() {
  return <EditorialInfoPage pageKey="staff" />;
}
