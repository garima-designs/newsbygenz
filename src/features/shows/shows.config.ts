import type { Show, ShowThemeVariant } from "@/types";

export interface CuratedShowDefinition {
  id: string;
  slug: ShowThemeVariant & string;
  title: string;
  titleHi: string;
  tagline: string;
  taglineHi: string;
  description: string;
  descriptionHi: string;
  gradient: Show["gradient"];
  order: number;
  categoryFocusSlug?: string;
}

export const CURATED_SHOWS: readonly CuratedShowDefinition[] = [
  {
    id: "show-bro-simple-bol",
    slug: "bro-simple-bol",
    title: "Bro, Simple Bol",
    titleHi: "ब्रो, सिंपल बोल",
    tagline: "Zero jargon. Pure clarity.",
    taglineHi: "बिना घुमाए, सीधी और आसान समझ।",
    description:
      "Fast-paced explainers cutting through policy noise, tech shifts, and viral claims in plain everyday language.",
    descriptionHi:
      "सरकारी नीतियों, टेक बदलावों और वायरल दावों को रोज़मर्रा की आसान भाषा में समझाने वाली एक्सप्लेनर सीरीज़।",
    gradient: "show-gradient-purple",
    order: 1,
    categoryFocusSlug: "politiq",
  },
  {
    id: "show-netaji-just-listen",
    slug: "netaji-just-listen",
    title: "Netaji, Just Listen",
    titleHi: "नेताजी, जस्ट लिसन",
    tagline: "Public questions, on the record.",
    taglineHi: "युवाओं के सीधे सवाल, बिना किसी फ़िल्टर के।",
    description:
      "Direct civic accountability dialogues putting campus, job, and governance questions straight to decision-makers.",
    descriptionHi:
      "कैंपस, रोज़गार और शासन से जुड़े ज़रूरी सवाल सीधे जनप्रतिनिधियों और नीति निर्माताओं के सामने रखने वाला शो।",
    gradient: "show-gradient-crimson",
    order: 2,
    categoryFocusSlug: "politiq",
  },
  {
    id: "show-virasat-flashback",
    slug: "virasat-flashback",
    title: "Virasat Flashback",
    titleHi: "विरासत फ़्लैशबैक",
    tagline: "Stories our textbooks skipped.",
    taglineHi: "भारत की जड़ों, इतिहास और संस्कृति की अनकही कहानियां।",
    description:
      "Visual journeys through Indian craft, forgotten movements, regional memory, and living heritage.",
    descriptionHi: "भारतीय शिल्प, अनसुने जन-आंदोलनों, स्थानीय यादों और जीवंत विरासत की दृश्यात्मक यात्रा।",
    gradient: "show-gradient-amber",
    order: 3,
    categoryFocusSlug: "desi-archive",
  },
  {
    id: "show-aaj-ka-main-character",
    slug: "aaj-ka-main-character",
    title: "Aaj Ka Main Character",
    titleHi: "आज का मेन कैरेक्टर",
    tagline: "People shaping today's India.",
    taglineHi: "वे युवा चेहरे जो आज के दौर की दिशा बदल रहे हैं।",
    description:
      "Close-up portraits of student organizers, indie artists, athletes, and everyday builders driving change.",
    descriptionHi: "कैंपस के युवाओं, स्वतंत्र कलाकारों, खिलाड़ियों और बदलाव लाने वाले आम नायकों के नज़दीकी पोर्ट्रेट।",
    gradient: "show-gradient-sunset",
    order: 4,
    categoryFocusSlug: "genz-awaaz",
  },
  {
    id: "show-lowkey-awaaz",
    slug: "lowkey-awaaz",
    title: "Lowkey Awaaz",
    titleHi: "लो-की आवाज़",
    tagline: "Real voices beyond the algorithm.",
    taglineHi: "मुख्यधारा के शोर से दूर सच्ची ज़मीनी आवाज़ें।",
    description:
      "Unhurried conversations and candid ground dispatches spotlighting stories mainstream feeds leave behind.",
    descriptionHi: "सुर्खियों और एल्गोरिद्म की भीड़ से छूट जाने वाली जमीनी कहानियों और लोगों की बेबाक बातचीत।",
    gradient: "show-gradient-violet",
    order: 5,
    categoryFocusSlug: "social-samaaj",
  },
] as const;
