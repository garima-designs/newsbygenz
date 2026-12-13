export interface SiteSettingsDto {
  siteName: string;
  tagline: string;
  contactEmail: string;
  featuredCount: number;
  logoLightUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  subscribeText: string;
  subscribeUrl: string;
  defaultWeatherCity: string;
  defaultWeatherLat: number;
  defaultWeatherLon: number;
  defaultLanguage: "en" | "hi";
  analyticsId: string;
  maintenanceMode: boolean;
  announcementBanner: { enabled: boolean; text: string; href: string };
  navItems: Array<{ label: string; href: string; order: number; visible: boolean }>;
  footerLinks: Array<{ label: string; href: string }>;
  defaultSeo: {
    title: string;
    description: string;
    ogImage: string;
  };
  socialLinks: {
    youtube: string;
    instagram: string;
    facebook: string;
    x: string;
    linkedin: string;
  };
  translation?: {
    enabled: boolean;
    monthlyCharBudget: number;
    indexAutoTranslated: boolean;
    glossary: string[];
  };
}
