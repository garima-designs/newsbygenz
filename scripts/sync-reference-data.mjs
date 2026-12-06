import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "public", "mock", "cards", "manifest.json");
const ARTICLES_PATH = path.join(ROOT, "src", "data", "mock", "articles.json");
const SHOWS_PATH = path.join(ROOT, "src", "data", "mock", "shows.json");

const ARTICLE_UPDATES = {
  // PoliticQ (top 6 by publishedAt)
  "art-05": {
    title: "PM Calls for United Global Action on Climate at G20 Summit",
    titleHi: "जी20 शिखर सम्मेलन में पीएम ने जलवायु पर साझा वैश्विक कदम की अपील की",
    readTimeMinutes: 8,
    publishedAt: "2026-12-06T12:00:00+05:30",
    latestOrder: 1,
  },
  "art-01": {
    title: "Key Bill on Digital Privacy Tabled in Lok Sabha",
    titleHi: "लोकसभा में डिजिटल प्राइवेसी पर अहम बिल पेश",
    titleHighlight: "Privacy",
    titleHighlightHi: "प्राइवेसी",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T11:30:00+05:30",
    latestOrder: 7,
  },
  "art-06": {
    title: "India\u2013US Ties Get a New Push with Strategic Tech Pact",
    titleHi: "रणनीतिक टेक समझौते से भारत-अमेरिका रिश्तों को मिली नई रफ़्तार",
    readTimeMinutes: 7,
    publishedAt: "2026-12-06T11:00:00+05:30",
  },
  "art-07": {
    title: "Five States Gear Up for Crucial Assembly Elections",
    titleHi: "पांच राज्यों में अहम विधानसभा चुनावों की तैयारियां तेज़",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T10:30:00+05:30",
  },
  "art-08": {
    title: "Supreme Court Seeks Centre's Response on Electoral Reforms",
    titleHi: "चुनावी सुधारों पर सुप्रीम कोर्ट ने केंद्र से मांगा जवाब",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T10:00:00+05:30",
  },
  "art-09": {
    title: "Youth Demand Greater Role in Policy-Making",
    titleHi: "नीति निर्माण में बड़ी भागीदारी की मांग कर रहे हैं युवा",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T09:30:00+05:30",
  },

  // Social Circuit / GenZ (top 6 by publishedAt)
  "art-10": {
    title: "GenZ Drives Green Change with Campus Sustainability Movement",
    titleHi: "कैंपस सस्टेनेबिलिटी मुहिम से जेन-ज़ी ला रही हरित बदलाव",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T11:50:00+05:30",
    latestOrder: 6,
  },
  "art-27": {
    title: "Indian GenZ Gamers Put Country on Global Esports Map",
    titleHi: "भारतीय जेन-ज़ी गेमर्स ने देश को ग्लोबल ई-स्पोर्ट्स मानचित्र पर पहुंचाया",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T10:50:00+05:30",
  },
  "art-11": {
    title: "From Memes to Movements: How GenZ Uses Social Media for Change",
    titleHi: "मीम्स से मुहिम तक: बदलाव के लिए सोशल मीडिया का इस्तेमाल कैसे कर रही जेन-ज़ी",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T10:20:00+05:30",
  },
  "art-12": {
    title: "Study, Work, Create: The Rise of the Productive GenZ",
    titleHi: "पढ़ाई, काम और क्रिएशन: प्रोडक्टिव जेन-ज़ी का उभार",
    readTimeMinutes: 7,
    publishedAt: "2026-12-06T09:50:00+05:30",
  },
  "art-25": {
    title: "What GenZ Really Thinks About India's Future",
    titleHi: "भारत के भविष्य को लेकर सच में क्या सोचती है जेन-ज़ी",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T09:20:00+05:30",
  },
  "art-28": {
    title: "Beyond the 9\u20135: GenZ Is Redefining Success on Its Own Terms",
    titleHi: "9 से 5 से आगे: अपनी शर्तों पर सफलता को फिर से गढ़ रही जेन-ज़ी",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T08:50:00+05:30",
  },

  // Samaj Central / Samajik Vibe (top 6 showcase + art-13 older for Latest #3)
  "art-14": {
    title: "Inside the Changing Campus Culture in India",
    titleHi: "भारत के बदलते कैंपस कल्चर के भीतर की कहानी",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T10:40:00+05:30",
  },
  "art-29": {
    title: "Meet the Young Changemakers Solving Real Problems",
    titleHi: "मिलिए उन युवा बदलावकारों से जो जमीनी समस्याएं सुलझा रहे हैं",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T10:10:00+05:30",
  },
  "art-15": {
    title: "Why More Young People Are Talking About Mental Health",
    titleHi: "क्यों अधिक युवा अब मानसिक स्वास्थ्य पर खुलकर बात कर रहे हैं",
    readTimeMinutes: 7,
    publishedAt: "2026-12-06T09:40:00+05:30",
  },
  "art-30": {
    title: "How GenZ Is Bringing New Life to India's Culture",
    titleHi: "भारत की संस्कृति में नई जान कैसे फूंक रही है जेन-ज़ी",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T09:10:00+05:30",
  },
  "art-31": {
    title: "Small-Town Vibes, Big Experiences: GenZ Discovers India Differently",
    titleHi: "छोटे शहरों के रंग, बड़े अनुभव: जेन-ज़ी नए अंदाज में देख रही भारत",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T08:40:00+05:30",
  },
  "art-13": {
    title: "Heavy Rains Hit Northern States, Rescue Operations Underway",
    titleHi: "उत्तर भारत में भारी बारिश से संकट, राहत और बचाव अभियान जारी",
    readTimeMinutes: 7,
    publishedAt: "2026-12-02T12:00:00+05:30",
    latestOrder: 3,
  },

  // Hisaab Kitaab (top 6)
  "art-18": {
    title: "Stock Market for GenZ: Hype, Risk and Real Opportunities",
    titleHi: "जेन-ज़ी के लिए शेयर बाजार: चर्चा, जोखिम और असली मौके",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T11:40:00+05:30",
    latestOrder: 8,
  },
  "art-16": {
    title: "Union Budget Explained: What It Means for You",
    titleHi: "आम बजट आसान भाषा में: आपके लिए इसके क्या मायने हैं",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T10:35:00+05:30",
  },
  "art-17": {
    title: "The UPI Generation: How GenZ Is Changing the Way India Pays",
    titleHi: "यूपीआई पीढ़ी: भारत के भुगतान का तरीका कैसे बदल रही जेन-ज़ी",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T10:05:00+05:30",
  },
  "art-32": {
    title: "Green Growth: Can India's Economy Be Both Big and Sustainable?",
    titleHi: "हरित विकास: क्या भारत की अर्थव्यवस्था बड़ी और टिकाऊ दोनों हो सकती है?",
    readTimeMinutes: 7,
    publishedAt: "2026-12-06T09:35:00+05:30",
  },
  "art-33": {
    title: "How Government Policies Affect Your Daily Life",
    titleHi: "सरकारी नीतियां आपकी रोज़मर्रा की ज़िंदगी को कैसे प्रभावित करती हैं",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T09:05:00+05:30",
  },
  "art-34": {
    title: "The New Job Market: Skills That Matter for GenZ",
    titleHi: "नया जॉब मार्केट: वे कौशल जो जेन-ज़ी के लिए सच में मायने रखते हैं",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T08:35:00+05:30",
  },

  // Hustle (top 6 showcase + art-02 older for Latest #2 and Hero #2)
  "art-35": {
    title: "From Reels to Real Business: The Creator Hustle",
    titleHi: "रील्स से रियल बिज़नेस तक: क्रिएटर हसल की कहानी",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T10:25:00+05:30",
  },
  "art-20": {
    title: "5 Side-Hustles GenZ Is Actually Earning From",
    titleHi: "5 साइड-हसल जिनसे जेन-ज़ी सच में कमाई कर रही है",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T09:55:00+05:30",
  },
  "art-36": {
    title: "The New-Age Hustle: Inside India's Gig Work Boom",
    titleHi: "नए दौर की मेहनत: भारत के गिग इकोनॉमी उछाल की पड़ताल",
    readTimeMinutes: 7,
    publishedAt: "2026-12-06T09:25:00+05:30",
  },
  "art-37": {
    title: "High-Income Skills Every GenZ Should Learn",
    titleHi: "हाई-इनकम स्किल्स जो हर जेन-ज़ी को सीखनी चाहिए",
    readTimeMinutes: 6,
    publishedAt: "2026-12-06T08:55:00+05:30",
  },
  "art-19": {
    title: "Inside GenZ Workspaces: Flexible, Creative and People-First",
    titleHi: "जेन-ज़ी वर्कस्पेस के भीतर: लचीला, क्रिएटिव और पीपल-फर्स्ट माहौल",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T08:25:00+05:30",
  },
  "art-02": {
    title: "Indian Startups Raise Record $3.2B in 2026, AI Leads the Surge",
    titleHi: "2026 में भारतीय स्टार्टअप्स ने जुटाए रिकॉर्ड $3.2 बिलियन, AI रहा सबसे आगे",
    titleHighlight: "$3.2B",
    titleHighlightHi: "$3.2 बिलियन",
    readTimeMinutes: 6,
    publishedAt: "2026-12-02T11:30:00+05:30",
    latestOrder: 2,
  },

  // Virasaat & Sports Zila highlights
  "art-04": {
    title: "Konark Temple Enters UNESCO's Enhanced Heritage Protection List",
    titleHi: "यूनेस्को की संवर्धित विरासत संरक्षण सूची में शामिल हुआ कोणार्क मंदिर",
    titleHighlight: "UNESCO's",
    titleHighlightHi: "यूनेस्को",
    readTimeMinutes: 7,
    publishedAt: "2026-12-02T11:00:00+05:30",
    latestOrder: 4,
  },
  "art-03": {
    title: "India Clinch Series with Thrilling Win in Final T20",
    titleHi: "आखिरी टी20 में रोमांचक जीत के साथ भारत ने सीरीज अपने नाम की",
    titleHighlight: "Thrilling",
    titleHighlightHi: "रोमांचक",
    readTimeMinutes: 6,
    publishedAt: "2026-12-02T10:30:00+05:30",
    latestOrder: 5,
  },
  "art-26": {
    publishedAt: "2026-12-01T09:00:00+05:30",
  },
};

const NEW_ARTICLES = [
  {
    id: "art-38",
    slug: "genz-pushing-cleaner-greener-cities",
    title: "How GenZ Is Pushing for Cleaner and Greener Cities",
    titleHi: "साफ़ और हरे शहरों के लिए कैसे आवाज़ उठा रही है जेन-ज़ी",
    excerpt:
      "Youth-led clean-air collectives and weekend lake-restoration drives are turning municipal petitions into measurable urban action across Indian cities.",
    excerptHi:
      "युवा नेतृत्व वाले क्लीन-एयर समूह और झील संरक्षण अभियान भारतीय शहरों में ठोस शहरी बदलाव ला रहे हैं।",
    body: [
      "From Bengaluru lakefronts to Delhi ridge trails, college students and young professionals are organizing weekly cleanups and hyper-local air-quality audits.",
      "Using public RTI filings and open sensor dashboards, youth groups present ward-level waste and tree-cover data straight to municipal commissioners.",
      "Urban planners say sustained civic pressure from under-25 residents has accelerated shaded footpath and segregated-waste pilots in nine cities.",
    ],
    category: "samajik-vibe",
    tag: "Civic Life",
    author: {
      name: "Meera Nair",
      avatar: "/mock/authors/meera-nair-192.webp",
    },
    authorHi: "मीरा नायर",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T11:10:00+05:30",
    heroImage: {
      src: "/mock/articles/northern-states-flood-rescue-response-hero.webp",
      alt: "Young civic volunteers leading a cleaner green city rally",
      focalPoint: { x: 50, y: 40 },
    },
    thumbnail: {
      src: "/mock/cards/genz-pushing-cleaner-greener-cities-card.webp",
      alt: "Young citizens holding clean cities green future placards with a megaphone",
    },
    isFeatured: false,
    featuredOrder: 0,
    status: "published",
  },
  {
    id: "art-39",
    slug: "genz-founders-building-big-india",
    title: "GenZ Founders Building Big in India",
    titleHi: "भारत में बड़े बदलाव की नींव रख रहे हैं जेन-ज़ी फाउंडर्स",
    excerpt:
      "College builders and first-time 22-year-old founders are shipping AI tools, D2C brands, and climate software from campus incubators.",
    excerptHi:
      "कैंपस से निकलकर युवा संस्थापक AI टूल्स, D2C ब्रांड्स और क्लाइमेट सॉफ्टवेयर के जरिए बड़ी कंपनियां खड़ी कर रहे हैं।",
    body: [
      "A fresh wave of founders in their early twenties is skipping corporate waiting rooms and shipping revenue-first software and consumer products straight from campus incubators.",
      "With low cloud bills, open-source models, and UPI-native distribution, small three-person teams validate demand in weeks rather than quarters.",
      "Early investors say these young builders combine internet culture fluency with surprising discipline on customer retention and unit economics.",
    ],
    category: "hustle",
    tag: "Startups",
    author: {
      name: "Rohan Kulkarni",
      avatar: "/mock/authors/rohan-kulkarni-192.webp",
    },
    authorHi: "रोहन कुलकर्णी",
    readTimeMinutes: 5,
    publishedAt: "2026-12-06T10:55:00+05:30",
    heroImage: {
      src: "/mock/articles/indian-startups-ai-funding-surge-hero.webp",
      alt: "Young Indian startup founder smiling over laptop",
      focalPoint: { x: 50, y: 42 },
    },
    thumbnail: {
      src: "/mock/cards/genz-founders-building-big-india-card.webp",
      alt: "Young startup founder smiling while working on a laptop",
    },
    isFeatured: false,
    featuredOrder: 0,
    status: "published",
  },
];

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
const articles = JSON.parse(fs.readFileSync(ARTICLES_PATH, "utf8"));
const shows = JSON.parse(fs.readFileSync(SHOWS_PATH, "utf8"));

const byId = new Map(articles.map((a) => [a.id, a]));

for (const [id, patch] of Object.entries(ARTICLE_UPDATES)) {
  const art = byId.get(id);
  if (!art) throw new Error(`Missing article ${id}`);
  Object.assign(art, patch);
}

for (const na of NEW_ARTICLES) {
  if (!byId.has(na.id)) {
    articles.push(na);
    byId.set(na.id, na);
  }
}

for (const art of articles) {
  const card = manifest.cards[art.slug];
  if (card) {
    art.thumbnail.src = card.cardSrc;
    art.thumbnail.blurDataURL = card.blurDataURL;
    if (!art.heroImage.blurDataURL) {
      art.heroImage.blurDataURL = card.blurDataURL;
    }
  }
}

for (const show of shows) {
  const s = manifest.shows[show.slug];
  if (s) {
    show.coverImage = s.coverImage;
    show.blurDataURL = s.blurDataURL;
  }
}

fs.writeFileSync(ARTICLES_PATH, `${JSON.stringify(articles, null, 2)}\n`);
fs.writeFileSync(SHOWS_PATH, `${JSON.stringify(shows, null, 2)}\n`);

console.log(
  `Synced ${articles.length} articles and ${shows.length} shows with public/mock/cards/manifest.json.`
);
