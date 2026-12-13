import { Anton, Bebas_Neue, DM_Sans, League_Spartan, Noto_Sans_Devanagari } from "next/font/google";

export const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  adjustFontFallback: true,
});

export const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display-alt",
  display: "swap",
  preload: false,
  adjustFontFallback: true,
});

export const leagueSpartan = League_Spartan({
  weight: ["600", "700"],
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
  adjustFontFallback: true,
});

export const dmSans = DM_Sans({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  style: ["normal"],
  variable: "--font-sans",
  display: "swap",
  adjustFontFallback: true,
});

export const notoSansDevanagari = Noto_Sans_Devanagari({
  weight: ["400", "700", "800"],
  subsets: ["devanagari"],
  variable: "--font-devanagari",
  display: "swap",
  preload: false,
  adjustFontFallback: true,
});

export const fontVariablesClassName = `${anton.variable} ${bebasNeue.variable} ${leagueSpartan.variable} ${dmSans.variable} ${notoSansDevanagari.variable}`;
