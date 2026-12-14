export type ShowGradientToken =
  | "show-gradient-purple"
  | "show-gradient-crimson"
  | "show-gradient-amber"
  | "show-gradient-sunset"
  | "show-gradient-violet";

export type ShowThemeVariant =
  | "bro-simple-bol"
  | "netaji-just-listen"
  | "virasat-flashback"
  | "aaj-ka-main-character"
  | "lowkey-awaaz"
  | "default";

export interface Show {
  id: string;
  slug: string;
  title: string;
  titleHi?: string;
  description?: string;
  descriptionHi?: string;
  coverImage: string;
  hasEmbeddedTitle?: boolean;
  themeVariant?: ShowThemeVariant;
  blurDataURL?: string;
  gradient: ShowGradientToken;
  order: number;
  link?: string;
  published?: boolean;
  showOnHomepage?: boolean;
  isSample?: boolean;
}
