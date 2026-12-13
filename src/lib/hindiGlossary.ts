import type { Locale } from "@/i18n/config";

export const OFFICIAL_CATEGORY_HINDI_NAMES: Record<string, string> = {
  politiq: "पॉलिटिक्यू",
  "social-samaaj": "सोशल समाज",
  "private-patrachaar": "प्राइवेट पत्राचार",
  "desi-archive": "देसी आर्काइव",
  "entertainment-zila": "एंटरटेनमेंट ज़िला",
  "genz-awaaz": "जेनज़ी आवाज़",
  "geo-tea": "जियो चाय",
};

export const TAG_HINDI_GLOSSARY: Record<string, string> = {
  governance: "शासन",
  parliament: "संसद",
  diplomacy: "कूटनीति",
  elections: "चुनाव",
  legal: "कानून",
  policy: "नीति",
  education: "शिक्षा",
  health: "स्वास्थ्य",
  cinema: "सिनेमा",
  cricket: "क्रिकेट",
  heritage: "विरासत",
  food: "भोजन",
  "civic life": "नागरिक जीवन",
  competition: "प्रतियोगिता",
  people: "जनमानस",
  "mental health": "मानसिक स्वास्थ्य",
  culture: "संस्कृति",
  society: "समाज",
  letters: "पत्र",
  opinions: "विचार",
  essays: "निबंध",
  perspectives: "दृष्टिकोण",
  debate: "बहस",
  history: "इतिहास",
  architecture: "वास्तुकला",
  traditions: "परंपराएं",
  archive: "अभिलेखागार",
  music: "संगीत",
  ott: "ओटीटी",
  "pop culture": "पॉप कल्चर",
  creators: "क्रिएटर्स",
  campus: "कैंपस",
  voices: "आवाज़ें",
  trends: "ट्रेंड्स",
  lifestyle: "लाइफस्टाइल",
  career: "करियर",
  gaming: "गेमिंग",
  world: "दुनिया",
  geopolitics: "भू-राजनीति",
  "global youth": "वैश्विक युवा",
  explainers: "एक्सप्लेनर",
  economy: "अर्थव्यवस्था",
  finance: "वित्त",
  technology: "तकनीक",
  sports: "खेल",
  originals: "ओरिजिनल्स",
  politics: "राजनीति",
  athletics: "एथलेटिक्स",
  ipl: "आईपीएल",
  tournaments: "टूर्नामेंट",
  influencer: "इन्फ्लुएंसर",
  "regional cinema": "क्षेत्रीय सिनेमा",
  celebrities: "सेलिब्रिटीज़",
  markets: "बाज़ार",
  budget: "बजट",
  jobs: "नौकरियाँ",
  "people movement": "जन आंदोलन",
  company: "कंपनी",
  ooh: "आउटडोर मीडिया",
  acquisition: "अधिग्रहण",
  cuisine: "खानपान",
  cusine: "खानपान",
  diaspora: "प्रवासी भारतीय",
  religion: "धर्म व आस्था",
  travel: "यात्रा",
};

export const ROLE_HINDI_GLOSSARY: Record<string, string> = {
  correspondent: "संवाददाता",
  "editorial correspondent": "संपादकीय संवाददाता",
  "senior correspondent": "वरिष्ठ संवाददाता",
  "guest correspondent": "अतिथि संवाददाता",
  "editor-in-chief": "प्रधान संपादक",
  reporter: "रिपोर्टर",
  editor: "संपादक",
  "staff writer": "स्टाफ लेखक",
  columnist: "स्तंभकार",
  contributor: "योगदानकर्ता",
  "editorial staff": "संपादकीय टीम",
  "super admin": "सुपर एडमिन",
  "startup & economy editor": "स्टार्टअप एवं अर्थव्यवस्था संपादक",
  "civic & culture writer": "नागरिक एवं संस्कृति लेखक",
  "legal & markets columnist": "विधि एवं बाज़ार स्तंभकार",
};

export function resolveTagDisplayName(
  rawTag?: string | null,
  locale: Locale = "en",
  customHiMap?: Readonly<Record<string, string>>
): string {
  const clean = (rawTag || "").trim();
  if (!clean) return "";
  if (locale !== "hi") return clean;

  if (/[\u0900-\u097F]/.test(clean)) return clean;

  const lower = clean.toLowerCase();
  const hyphenToSpace = lower.replace(/-/g, " ");
  const customMatch = customHiMap?.[lower]?.trim() || customHiMap?.[clean]?.trim();
  if (customMatch) return customMatch;

  return TAG_HINDI_GLOSSARY[lower] || TAG_HINDI_GLOSSARY[hyphenToSpace] || clean;
}

export function resolveRoleHindiName(rawRole?: string | null): string {
  const clean = (rawRole || "").trim();
  if (!clean) return "";
  if (/[\u0900-\u097F]/.test(clean)) return clean;
  return ROLE_HINDI_GLOSSARY[clean.toLowerCase()] || "";
}

const KNOWN_INDIAN_NAME_WORDS: Record<string, string> = {
  aanya: "आन्या",
  aarav: "आरव",
  aditya: "आदित्य",
  admin: "एडमिन",
  amandeep: "अमनदीप",
  ananya: "अनन्या",
  ankit: "अंकित",
  anushka: "अनुष्का",
  arjun: "अर्जुन",
  aryan: "आर्यन",
  banerjee: "बनर्जी",
  choudhary: "चौधरी",
  chaudhary: "चौधरी",
  chopra: "चोपड़ा",
  das: "दास",
  desk: "डेस्क",
  deshmukh: "देशमुख",
  devansh: "देवांश",
  dubey: "दुबे",
  dwivedi: "द्विवेदी",
  garg: "गर्ग",
  ghosh: "घोष",
  gill: "गिल",
  gupta: "गुप्ता",
  iyer: "अय्यर",
  jain: "जैन",
  jha: "झा",
  joshi: "जोशी",
  kabir: "कबीर",
  kapoor: "कपूर",
  kaur: "कौर",
  khabar: "खबर",
  khan: "खान",
  khobey: "खोबे",
  kohli: "कोहली",
  kulkarni: "कुलकर्णी",
  kumar: "कुमार",
  malhotra: "मल्होत्रा",
  meera: "मीरा",
  mehta: "मेहता",
  mishra: "मिश्रा",
  mukherjee: "मुखर्जी",
  nair: "नायर",
  neha: "नेहा",
  pandey: "पांडेय",
  patel: "पटेल",
  prabhat: "प्रभात",
  priya: "प्रिया",
  qureshi: "कुरैशी",
  rahul: "राहुल",
  rao: "राव",
  rathore: "राठौर",
  rawat: "रावत",
  rishita: "ऋषिता",
  riya: "रिया",
  rohan: "रोहन",
  roy: "रॉय",
  saini: "सैनी",
  sakshi: "साक्षी",
  sana: "सना",
  sanjana: "संजना",
  saxena: "सक्सेना",
  sen: "सेन",
  sharma: "शर्मा",
  shivam: "शिवम",
  shreya: "श्रेया",
  shukla: "शुक्ला",
  singh: "सिंह",
  sinha: "सिन्हा",
  srivastava: "श्रीवास्तव",
  staff: "स्टाफ",
  super: "सुपर",
  sweta: "श्वेता",
  shweta: "श्वेता",
  tanya: "तान्या",
  thakur: "ठाकुर",
  tiwari: "तिवारी",
  tripathi: "त्रिपाठी",
  vanshika: "वंशिका",
  varsha: "वर्षा",
  verma: "वर्मा",
  writer: "लेखक",
  yadav: "यादव",
};

const CONSONANT_DIGRAPHS: Array<[string, string]> = [
  ["ksh", "क्ष"],
  ["chh", "छ"],
  ["sh", "श"],
  ["ch", "च"],
  ["kh", "ख"],
  ["gh", "घ"],
  ["jh", "झ"],
  ["th", "थ"],
  ["dh", "ध"],
  ["ph", "फ"],
  ["bh", "भ"],
  ["ng", "ंग"],
  ["k", "क"],
  ["g", "ग"],
  ["c", "क"],
  ["j", "ज"],
  ["t", "त"],
  ["d", "द"],
  ["n", "न"],
  ["p", "प"],
  ["f", "फ़"],
  ["b", "ब"],
  ["m", "म"],
  ["y", "य"],
  ["r", "र"],
  ["l", "ल"],
  ["v", "व"],
  ["w", "व"],
  ["s", "स"],
  ["h", "ह"],
  ["z", "ज़"],
  ["q", "क"],
  ["x", "क्स"],
];

const VOWEL_INDEPENDENT: Array<[string, string]> = [
  ["aa", "आ"],
  ["ai", "ऐ"],
  ["au", "औ"],
  ["ee", "ई"],
  ["oo", "ऊ"],
  ["a", "अ"],
  ["i", "इ"],
  ["u", "उ"],
  ["e", "ए"],
  ["o", "ओ"],
];

const VOWEL_MATRAS: Array<[string, string]> = [
  ["aa", "ा"],
  ["ai", "ै"],
  ["au", "ौ"],
  ["ey", "े"],
  ["ay", "े"],
  ["ee", "ी"],
  ["oo", "ू"],
  ["a", "ा"],
  ["i", "ि"],
  ["u", "ु"],
  ["e", "े"],
  ["o", "ो"],
];

function transliterateWord(rawWord: string): string {
  const lower = rawWord.toLowerCase().replace(/[^a-z]/g, "");
  if (!lower) return rawWord;
  if (KNOWN_INDIAN_NAME_WORDS[lower]) return KNOWN_INDIAN_NAME_WORDS[lower];

  let out = "";
  let i = 0;

  while (i < lower.length) {
    // Handle initial or independent vowel cluster
    const rest = lower.slice(i);
    if (i === 0) {
      const initV = VOWEL_INDEPENDENT.find(([v]) => rest.startsWith(v));
      if (initV) {
        out += initV[1];
        i += initV[0].length;
        continue;
      }
    }

    const cons = CONSONANT_DIGRAPHS.find(([c]) => rest.startsWith(c));
    if (cons) {
      out += cons[1];
      i += cons[0].length;
      const afterCons = lower.slice(i);
      if (afterCons.length > 0) {
        const matra = VOWEL_MATRAS.find(([v]) => afterCons.startsWith(v));
        if (matra) {
          // Inherent short "a" mid-word if followed by another consonant unless end of word ("a" -> "ा" at end for Indian names like Sweta/Sharma)
          if (matra[0] === "a" && afterCons.length > 1) {
            i += 1;
          } else {
            out += matra[1];
            i += matra[0].length;
          }
        } else if (afterCons.startsWith("y") && afterCons.length === 1) {
          out += "ी";
          i += 1;
        } else if (/^[bcdfghjklmnpqrstvwxz]/.test(afterCons)) {
          // Join consonant cluster gently without ugly over-halant at ends
          const nextIsSame = afterCons.startsWith(cons[0]);
          if (nextIsSame || cons[0] === "n" || cons[0] === "r") {
            if (cons[0] === "n" && !nextIsSame) {
              out = out.slice(0, -1) + "ं";
            } else {
              out += "्";
            }
          }
        }
      }
      continue;
    }

    const midV = VOWEL_INDEPENDENT.find(([v]) => rest.startsWith(v));
    if (midV) {
      out += midV[1];
      i += midV[0].length;
      continue;
    }

    i += 1;
  }

  return out || rawWord;
}

/**
 * Phonetic Latin -> Devanagari transliterator for author names when `nameHi` is blank.
 * Preserves existing Devanagari strings untouched.
 */
export function transliterateNameToDevanagari(englishName?: string | null): string {
  const clean = (englishName || "").trim();
  if (!clean) return "";
  if (/[\u0900-\u097F]/.test(clean)) return clean;

  return clean
    .split(/(\s+|-)/)
    .map((part) => {
      if (!part || /^\s+$/.test(part) || part === "-") return part;
      return transliterateWord(part);
    })
    .join("");
}
