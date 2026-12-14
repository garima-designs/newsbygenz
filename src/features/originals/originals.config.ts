import type { Video } from "@/types";

/**
 * Temporary preview slate for Khabar By GenZ Originals before official YouTube uploads are supplied.
 * Strictly avoids fabricating YouTube IDs, video durations, view counts, or publish dates.
 */
export const PREVIEW_ORIGINALS: readonly Video[] = [
  {
    id: "preview-is-college-still-worth-it",
    slug: "is-college-still-worth-it",
    title: "Is College Still Worth It?",
    titleHi: "क्या कॉलेज की डिग्री आज भी उतनी ही ज़रूरी है?",
    tag: "GenZ Awaaz",
    tagHi: "जेनज़ी आवाज़",
    thumbnail: "",
    youtubeUrl: "",
    isPreview: true,
    published: true,
    showOnHomepage: true,
  },
  {
    id: "preview-inside-du-elections",
    slug: "inside-du-elections",
    title: "Inside DU Elections",
    titleHi: "डीयू छात्रसंघ चुनावों की अंदरूनी कहानी",
    tag: "Campus Report",
    tagHi: "कैंपस रिपोर्ट",
    thumbnail: "",
    youtubeUrl: "",
    isPreview: true,
    published: true,
    showOnHomepage: true,
  },
  {
    id: "preview-reality-behind-going-viral",
    slug: "the-reality-behind-going-viral",
    title: "The Reality Behind Going Viral",
    titleHi: "वायरल होने के पीछे की असली हकीकत",
    tag: "Originals",
    tagHi: "ओरिजिनल्स",
    thumbnail: "",
    youtubeUrl: "",
    isPreview: true,
    published: true,
    showOnHomepage: true,
  },
] as const;
