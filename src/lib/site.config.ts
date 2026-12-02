export const SITE_CONFIG = {
  name: "Khabar By GenZ",
  tagline: "Bold. Honest. Unapologetically GenZ.",
  description:
    "Khabar By GenZ delivers bold, relevant news, culture, policy, and original shows for the next generation.",
  url: "https://khabarbygenz.com",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@khabarbygenz.com",
  youtubeChannelUrl:
    process.env.NEXT_PUBLIC_YOUTUBE_CHANNEL_URL || "https://www.youtube.com/@khabarbygenz",
  defaultLocale: "en",
  supportedLocales: ["en", "hi"] as const,
  brandAssets: {
    logoPrimary: "/brand/logo-primary.png?v=3",
    logoHorizontal: "/brand/logo-horizontal.png?v=3",
    logoAppIcon: "/brand/logo-app-icon.png",
    markMic: "/brand/mark-mic.png?v=3",
    markKhabar: "/brand/mark-khabar.png?v=3",
    wordmarkGenz: "/brand/wordmark-genz.png?v=3",
  },
} as const;
