export interface ApprovedTeamSocials {
  x?: string;
  instagram?: string;
  linkedin?: string;
  facebook?: string;
}

export interface ApprovedTeamSeedProfile {
  /** Author URL slug (matches existing DB record). */
  slug: string;
  /** Exact existing login email in MongoDB to match safely without creating duplicates. */
  matchEmail: string;
  name: string;
  nameHi?: string;
  bio: string;
  /** Verified public contact email ONLY (never falls back to login email). */
  publicEmail: string;
  socials: ApprovedTeamSocials;
}

/**
 * Source-of-truth roster of the seven genuine Khabar By GenZ editorial journalists.
 * Only verified, user-supplied details live here; never invent degrees, titles, or handles.
 */
export const APPROVED_TEAM_ROSTER: readonly ApprovedTeamSeedProfile[] = [
  {
    slug: "prabhat-dwivedi",
    matchEmail: "prabhatdwivedi1001@outlook.com",
    name: "Prabhat Dwivedi",
    bio: "Prabhat Dwivedi is a journalist with a background in English Journalism from the Indian Institute of Mass Communication (IIMC). His academic foundation also includes Military Science and Strategic Studies from Model Science College, Jabalpur. Having interned with Hindustan Times and Sansad TV, he has further worked in business and corporate affairs at Metalogic Research. His journalistic interests span politics, governance, public policy and business.",
    publicEmail: "",
    socials: {
      x: "https://x.com/DwivediPr66630",
      instagram: "https://www.instagram.com/prabhatdwivedi25/",
      linkedin: "https://www.linkedin.com/in/prabhat-dwivedi-0496262b7",
      facebook: "https://www.facebook.com/share/1J4SqpFDBP/",
    },
  },
  {
    slug: "anushka-roy-choudhary",
    matchEmail: "anushkaroychoudhary182001@gmail.com",
    name: "Anushka Roy Choudhary",
    bio: "Anushka Roy Choudhary is a journalist and media professional with a keen interest in politics, society, culture, entertainment and digital storytelling. An alumna of Banaras Hindu University (BHU) and the Indian Institute of Mass Communication (IIMC), Aizawl, she has a background in journalism and mass communication. She has worked with media organisations including The Indian Express, exchange4media (e4m), Media India Group and India & You Magazine. Her experience spans reporting, feature writing, copy editing, interviewing industry leaders, news research and digital content creation.",
    publicEmail: "anushkaroychoudhary182001@gmail.com",
    socials: {
      linkedin: "https://www.linkedin.com/in/nushbox/",
      instagram: "https://www.instagram.com/nushboxeditorials/",
      x: "",
      facebook: "",
    },
  },
  {
    slug: "sweta-mishra",
    matchEmail: "suman.sweta2002@gmail.com",
    name: "Sweta Mishra",
    bio: "Sweta Mishra is a journalist and digital media professional who completed a Postgraduate Diploma (PGD) from the Indian Institute of Mass Communication (IIMC). Covering primarily political and social beats while occasionally working on geopolitics, she blends newsroom reporting with visual storytelling. She built her reporting foundation through an editorial internship with Jansatta (The Indian Express Group) and her work with India 24 Times. Alongside journalism, she brings hands-on experience in social media management and graphic design from Vistaar Social, crafting engaging visual narratives and digital campaigns.",
    publicEmail: "suman.sweta2002@gmail.com",
    socials: {
      linkedin: "https://www.linkedin.com/in/sweta-mishra-24b5b634b",
      x: "https://x.com/Sweta_iimc",
      instagram: "https://www.instagram.com/swett.syahi/",
      facebook: "",
    },
  },
  {
    slug: "vanshika-khobey",
    matchEmail: "khobeyvanshika@gmail.com",
    name: "Vanshika Khobey",
    bio: "Vanshika Khobey is a Journalism and Mass Communication graduate from Himcom College, with experience in digital news, news anchoring and content writing. She specializes in creating engaging news content, presenting stories and digital media communication. She is passionate about journalism, storytelling and delivering credible information through digital platforms.",
    // Supplied public email "khobeyvanshika@gmailcom" had an invalid domain suffix; keep hidden publicly until confirmed.
    publicEmail: "",
    socials: {
      instagram: "https://www.instagram.com/vanshikakhobey932005/",
      x: "",
      linkedin: "",
      facebook: "",
    },
  },
  {
    slug: "rishita-pandey",
    matchEmail: "rishitapandey2407@gmail.com",
    name: "Rishita Pandey",
    bio: "Rishita Pandey is a media professional with an academic background in History and Political Science from Deshbandhu College, University of Delhi. She also has an academic background in Journalism and Mass Communication (MJMC) from HIMCOM. She has professional experience with HCN News Digital, where she worked on news content, anchoring and digital journalism. Her areas of interest and work include news, political and social affairs, entertainment journalism and digital media. She brings a keen interest in presenting informative, engaging and audience-oriented content across diverse media formats.",
    publicEmail: "",
    socials: {
      instagram: "https://www.instagram.com/rishitapandey2004/",
      x: "",
      linkedin: "",
      facebook: "",
    },
  },
  {
    slug: "shivam-tripathi",
    matchEmail: "tripathishivam9086@gmail.com",
    name: "Shivam Tripathi",
    bio: "Shivam Tripathi is a journalist with an undergraduate academic background from Allahabad University and a background in mass communication from the Indian Institute of Mass Communication (IIMC).",
    publicEmail: "",
    socials: {
      instagram: "https://www.instagram.com/shivamtr78/",
      x: "https://x.com/ShivamTrip52473",
      linkedin: "https://www.linkedin.com/in/shivam-tripathi-05b674382",
      facebook: "",
    },
  },
  {
    slug: "ankit-rawat",
    matchEmail: "anku62227@gmail.com",
    name: "Ankit Rawat",
    bio: "Ankit Rawat is a writer, creator and digital strategist with over two years of experience in digital marketing and SEO. Beyond covering youth politics and ground-level stories, he hosts shows exploring the intersection of artificial intelligence and cinema. Combining sharp research with digital-first storytelling, he breaks down culture, tech and politics for the modern audience.",
    publicEmail: "anku62227@gmail.com",
    socials: {
      x: "",
      instagram: "",
      linkedin: "",
      facebook: "",
    },
  },
] as const;

export const APPROVED_TEAM_SLUGS: readonly string[] = APPROVED_TEAM_ROSTER.map((m) => m.slug);

export const APPROVED_TEAM_ORDER_MAP: Readonly<Record<string, number>> = Object.fromEntries(
  APPROVED_TEAM_ROSTER.map((member, idx) => [member.slug, idx])
);
