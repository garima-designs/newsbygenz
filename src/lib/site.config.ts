export const SITE_CONFIG = {
  name: "Khabar By GenZ",
  tagline: "Bold. Honest. Unapologetically GenZ.",
  description:
    "Khabar By GenZ delivers bold, relevant news, culture, policy, and original shows for the next generation.",
  url: (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://khabarbygenz.com").replace(/\/+$/, ""),
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "hello@khabarbygenz.com",
  youtubeChannelUrl: process.env.NEXT_PUBLIC_YOUTUBE_CHANNEL_URL || "",
  instagramUrl: process.env.NEXT_PUBLIC_INSTAGRAM_URL || "https://www.instagram.com/khabarbygenz",
  facebookUrl: process.env.NEXT_PUBLIC_FACEBOOK_URL || "https://www.facebook.com/khabarbygenz",
  xUrl: process.env.NEXT_PUBLIC_X_URL || "https://x.com/khabarbygenz",
  linkedinUrl:
    process.env.NEXT_PUBLIC_LINKEDIN_URL || "https://www.linkedin.com/company/khabarbygenz",
  defaultLocale: "en",
  supportedLocales: ["en", "hi"] as const,
  brandAssets: {
    logoPrimary: "/brand/khabar-by-genz-logo.png",
    logoHorizontal: "/brand/khabar-by-genz-logo.png",
    logoAppIcon: "/brand/logo-app-icon.png",
    markMic: "/brand/mark-mic.png?v=3",
    markKhabar: "/brand/mark-khabar.png?v=3",
    wordmarkGenz: "/brand/wordmark-genz.png?v=3",
  },
} as const;
