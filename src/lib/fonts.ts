import { Anton, Bebas_Neue, DM_Sans, League_Spartan } from "next/font/google";

export const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

export const bebasNeue = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display-alt",
  display: "swap",
});

export const leagueSpartan = League_Spartan({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
});

export const dmSans = DM_Sans({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-sans",
  display: "swap",
});

export const fontVariablesClassName = `${anton.variable} ${bebasNeue.variable} ${leagueSpartan.variable} ${dmSans.variable}`;
