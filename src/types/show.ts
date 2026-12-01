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
  gradient: ShowGradientToken;
  order: number;
}
