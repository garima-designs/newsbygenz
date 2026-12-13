export type ShowGradientToken =
  | "show-gradient-purple"
  | "show-gradient-crimson"
  | "show-gradient-amber"
  | "show-gradient-sunset"
  | "show-gradient-violet";

export interface Show {
  id: string;
  slug: string;
  title: string;
  titleHi?: string;
  coverImage: string;
  blurDataURL?: string;
  gradient: ShowGradientToken;
  order: number;
  link?: string;
  published?: boolean;
  showOnHomepage?: boolean;
  isSample?: boolean;
}
