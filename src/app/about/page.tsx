import type { Metadata } from "next";
import { AboutBanner } from "@/features/about/AboutBanner";
import { AboutPageView } from "@/features/about/AboutPageView";
import { getMessages } from "@/i18n/messages";

const enMessages = getMessages("en");

export const metadata: Metadata = {
  title: enMessages.about.metaTitle,
  description: enMessages.about.metaDescription,
};

export default function AboutPage() {
  return (
    <>
      <AboutBanner />
      <AboutPageView />
    </>
  );
}
