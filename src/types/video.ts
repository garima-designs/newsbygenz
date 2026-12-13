export interface Video {
  id: string;
  slug: string;
  title: string;
  titleHi?: string;
  tag: string;
  tagHi?: string;
  thumbnail: string;
  blurDataURL?: string;
  youtubeUrl: string;
  durationLabel?: string;
  published?: boolean;
  showOnHomepage?: boolean;
  isSample?: boolean;
}
