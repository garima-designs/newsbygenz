"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { SiteSettingsDto } from "@/types/settings";
import type { CategoryConfig } from "@/types";

const FALLBACK_PUBLIC_SETTINGS: SiteSettingsDto = {
  siteName: "Khabar By GenZ",
  tagline: "Fresh facts. Real voices. Youth-first journalism.",
  contactEmail: "contact@khabarbygenz.in",
  featuredCount: 4,
  logoLightUrl: "/brand/logo-horizontal.png?v=3",
  logoDarkUrl: "/brand/logo-horizontal.png?v=3",
  faviconUrl: "/brand/logo-app-icon.png",
  subscribeText: "Subscribe now",
  subscribeUrl: "/contact",
  defaultWeatherCity: "Mohali",
  defaultWeatherLat: 30.7046,
  defaultWeatherLon: 76.7179,
  defaultLanguage: "en",
  analyticsId: "",
  maintenanceMode: false,
  announcementBanner: { enabled: false, text: "", href: "" },
  navItems: [],
  footerLinks: [],
  defaultSeo: {
    title: "Khabar By GenZ — Youth-First Indian News & Culture",
    description:
      "Independent youth journalism covering Indian politics, startups, social change, personal finance, heritage, and sports.",
    ogImage: "",
  },
  socialLinks: {
    youtube: "https://www.youtube.com/@khabarbygenz",
    instagram: "",
    facebook: "",
    x: "",
    linkedin: "",
  },
};

interface SiteSettingsContextValue {
  settings: SiteSettingsDto;
  navCategories: CategoryConfig[] | null;
  activeCategories: CategoryConfig[] | null;
  activeArticleCategory: string | null;
  setActiveArticleCategory: (slug: string | null) => void;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue>({
  settings: FALLBACK_PUBLIC_SETTINGS,
  navCategories: null,
  activeCategories: null,
  activeArticleCategory: null,
  setActiveArticleCategory: () => {},
});

export function SiteSettingsProvider({
  settings,
  navCategories,
  activeCategories,
  children,
}: {
  settings: SiteSettingsDto;
  navCategories?: CategoryConfig[];
  activeCategories?: CategoryConfig[];
  children: ReactNode;
}) {
  const [activeArticleCategory, setActiveArticleCategory] = useState<string | null>(null);
  return (
    <SiteSettingsContext.Provider
      value={{
        settings,
        navCategories: navCategories ?? null,
        activeCategories: activeCategories ?? navCategories ?? null,
        activeArticleCategory,
        setActiveArticleCategory,
      }}
    >
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings(): SiteSettingsContextValue {
  return useContext(SiteSettingsContext);
}
