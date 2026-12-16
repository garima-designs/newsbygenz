/**
 * Safe, idempotent sync for the 7 approved genuine Khabar By GenZ journalists
 * and updated site contact/logo settings.
 *
 * Dry-run by default; pass `--confirm` to persist updates in MongoDB.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import mongoose from "mongoose";

function loadEnvIfPresent() {
  for (const file of [".env.local", ".env"]) {
    const full = path.join(process.cwd(), file);
    if (fs.existsSync(full) && typeof process.loadEnvFile === "function") {
      process.loadEnvFile(full);
      break;
    }
  }
}

const APPROVED_JOURNALISTS = [
  {
    matchEmail: "prabhatdwivedi1001@outlook.com",
    slug: "prabhat-dwivedi",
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
    matchEmail: "anushkaroychoudhary182001@gmail.com",
    slug: "anushka-roy-choudhary",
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
    matchEmail: "suman.sweta2002@gmail.com",
    slug: "sweta-mishra",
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
    matchEmail: "khobeyvanshika@gmail.com",
    slug: "vanshika-khobey",
    name: "Vanshika Khobey",
    bio: "Vanshika Khobey is a Journalism and Mass Communication graduate from Himcom College, with experience in digital news, news anchoring and content writing. She specializes in creating engaging news content, presenting stories and digital media communication. She is passionate about journalism, storytelling and delivering credible information through digital platforms.",
    publicEmail: "",
    socials: {
      instagram: "https://www.instagram.com/vanshikakhobey932005/",
      x: "",
      linkedin: "",
      facebook: "",
    },
  },
  {
    matchEmail: "rishitapandey2407@gmail.com",
    slug: "rishita-pandey",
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
    matchEmail: "tripathishivam9086@gmail.com",
    slug: "shivam-tripathi",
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
    matchEmail: "anku62227@gmail.com",
    slug: "ankit-rawat",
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
];

async function translateEnToHiFree(text) {
  const clean = text.trim();
  if (!clean) return "";
  try {
    const body = new URLSearchParams({ client: "gtx", sl: "en", tl: "hi", dt: "t", q: clean });
    const res = await fetch("https://translate.googleapis.com/translate_a/single", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent": "Mozilla/5.0",
      },
      body: body.toString(),
    });
    if (!res.ok) return "";
    const json = await res.json();
    if (!Array.isArray(json) || !Array.isArray(json[0])) return "";
    return json[0]
      .map((row) => (Array.isArray(row) && typeof row[0] === "string" ? row[0] : ""))
      .join("")
      .trim();
  } catch {
    return "";
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const confirm = args.has("--confirm");
  loadEnvIfPresent();

  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new Error("MONGODB_URI is required.");

  await mongoose.connect(uri, {
    dbName: process.env.MONGODB_DB?.trim() || undefined,
    family: 4,
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 10000,
  });

  try {
    const db = mongoose.connection.db;
    const usersCol = db.collection("users");
    const settingsCol = db.collection("settings");
    const results = [];

    for (const entry of APPROVED_JOURNALISTS) {
      const existing = await usersCol.findOne({
        $or: [{ email: entry.matchEmail }, { slug: entry.slug }],
      });
      if (!existing) {
        results.push({ slug: entry.slug, email: entry.matchEmail, status: "NOT_FOUND" });
        continue;
      }

      const bioHi =
        existing.bio === entry.bio && existing.bioHi?.trim()
          ? existing.bioHi.trim()
          : confirm
            ? await translateEnToHiFree(entry.bio)
            : existing.bioHi || "(will translate on --confirm)";

      if (confirm) {
        await usersCol.updateOne(
          { _id: existing._id },
          {
            $set: {
              name: entry.name,
              slug: existing.slug || entry.slug,
              bio: entry.bio,
              ...(bioHi ? { bioHi } : {}),
              publicEmail: entry.publicEmail,
              socials: entry.socials,
            },
          }
        );
      }

      results.push({
        id: existing._id.toString(),
        email: existing.email,
        slug: existing.slug,
        prevName: existing.name,
        nextName: entry.name,
        hasRealAvatar: Boolean(existing.avatar && existing.avatar !== "/brand/logo-app-icon.png"),
        publicEmail: entry.publicEmail || "(hidden)",
        socialCount: Object.values(entry.socials).filter(Boolean).length,
        hasBioHi: Boolean(bioHi && !bioHi.startsWith("(will")),
        status: confirm ? "UPDATED" : "DRY_RUN",
      });
    }

    const siteDoc = await settingsCol.findOne({ key: "site" });
    const siteChanges = {
      prevContactEmail: siteDoc?.value?.contactEmail ?? "(unset)",
      nextContactEmail: "hello@khabarbygenz.com",
      prevLogoLightUrl: siteDoc?.value?.logoLightUrl ?? "(unset)",
      nextLogoLightUrl: "/brand/khabar-by-genz-logo.png",
    };

    if (confirm && siteDoc) {
      await settingsCol.updateOne(
        { _id: siteDoc._id },
        {
          $set: {
            "value.contactEmail": "hello@khabarbygenz.com",
            "value.logoLightUrl": "/brand/khabar-by-genz-logo.png",
            "value.logoDarkUrl": "/brand/khabar-by-genz-logo.png",
            "value.faviconUrl": "/brand/logo-app-icon.png",
          },
        }
      );
    }

    console.log(
      JSON.stringify(
        {
          mode: confirm ? "applied" : "dry-run",
          database: mongoose.connection.name,
          siteChanges,
          journalists: results,
        },
        null,
        2
      )
    );
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("sync-editorial-team failed:", err.message);
  process.exit(1);
});
