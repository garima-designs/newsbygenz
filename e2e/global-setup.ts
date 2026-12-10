import fs from "node:fs";
import path from "node:path";
import { spawn, type ChildProcess } from "node:child_process";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

const PORT = 3016;
const BASE_URL = `http://localhost:${PORT}`;
const ROOT = process.cwd();

async function waitForServer(url: string, timeoutMs = 45_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // Wait for boot
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for E2E test server on ${url}`);
}

export default async function globalSetup() {
  const mongod = await MongoMemoryServer.create({
    instance: { dbName: "khabar_genz_test" },
  });
  const uri = mongod.getUri("khabar_genz_test");

  const testEnv: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "production",
    MONGODB_URI: uri,
    MONGODB_DB: "khabar_genz_test",
    SESSION_SECRET: "e2e_session_secret_at_least_32_characters_long_safe",
    REVALIDATION_SECRET: "e2e_reval_secret",
    CRON_SECRET: "e2e_cron_secret",
    ADMIN_SEED_EMAIL: "e2e-admin@khabarbygenz.in",
    ADMIN_SEED_PASSWORD: "E2eAdminPass!2026",
    STORAGE_PROVIDER: "local",
    STORAGE_DRIVER: "local",
  };

  if (!fs.existsSync(path.join(ROOT, ".next", "BUILD_ID"))) {
    await new Promise<void>((resolve, reject) => {
      const buildProc = spawn("npx", ["next", "build", "--webpack"], {
        cwd: ROOT,
        env: testEnv,
        stdio: "inherit",
        shell: true,
      });
      buildProc.on("exit", (code) =>
        code === 0 ? resolve() : reject(new Error(`next build failed with ${code}`))
      );
    });
  }

  await new Promise<void>((resolve, reject) => {
    const seedProc = spawn("node", ["scripts/seed.mjs"], {
      cwd: ROOT,
      env: testEnv,
      stdio: "inherit",
    });
    seedProc.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`seed failed with ${code}`))
    );
  });

  await mongoose.connect(uri, { dbName: "khabar_genz_test" });
  const db = mongoose.connection.db!;
  const adminUser = await db.collection("users").findOne({ email: "e2e-admin@khabarbygenz.in" });

  if (adminUser) {
    await db.collection("articles").insertOne({
      title: "Hasina says she is ready to risk death to return to Bangladesh",
      titleHighlight: "Bangladesh",
      slug: "hasina-says-she-is-ready-to-risk-death-to-return-to-bangladesh",
      excerpt:
        "In a striking interview, the former leader signals potential political confrontation as regional capitals monitor next steps.",
      body: "<p>Baseline E2E bilingual test story.</p>",
      language: "en",
      displayMode: "toggle",
      translations: {
        hi: {
          title: "हसीना का बड़ा बयान: बांग्लादेश वापसी पर चर्चा तेज",
          standfirst: "क्षेत्रीय कूटनीति पर नई बहस।",
          body: "<p>यह एक द्विभाषी परीक्षण रिपोर्ट है।</p>",
          heroHighlight: "बांग्लादेश",
          keyPoints: [],
          pullQuote: "",
          coverAlt: "",
          coverCaption: "",
          seoTitle: "",
          seoDescription: "",
          readTimeMinutes: 1,
        },
      },
      category: "politiq",
      tag: "Parliament",
      tags: ["Diplomacy"],
      author: adminUser._id,
      coAuthors: [],
      heroImage: {
        src: "/brand/logo-app-icon.png",
        alt: "Regional analysis graphic",
        focalPoint: { x: 50, y: 45 },
      },
      thumbnail: { src: "/brand/logo-app-icon.png", alt: "Thumb" },
      status: "published",
      showInHero: true,
      allowComments: true,
      publishedAt: new Date(Date.now() - 300_000),
      scheduledAt: null,
      isFeatured: true,
      featuredOrder: 1,
      readTimeMinutes: 2,
      views: 18,
      likes: 2,
      shares: 0,
      seo: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await db.collection("enquiries").insertOne({
      name: "Aarav Reporter",
      email: "aarav@example.com",
      subject: "Campus ground report pitch",
      message: "Sharing student union elections briefing notes.",
      category: "contribution",
      status: "new",
      receivedAt: new Date(),
      notes: "",
    });
  }
  await mongoose.disconnect();

  const serverProc: ChildProcess = spawn("npx", ["next", "start", "-p", String(PORT)], {
    cwd: ROOT,
    env: testEnv,
    stdio: "pipe",
    shell: true,
  });

  await waitForServer(`${BASE_URL}/`);

  return async () => {
    try {
      if (process.platform === "win32" && serverProc.pid) {
        spawn("taskkill", ["/pid", String(serverProc.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        serverProc.kill("SIGTERM");
      }
    } catch {
      // Ignore cleanup errors
    }
    await mongod.stop().catch(() => {});
  };
}
