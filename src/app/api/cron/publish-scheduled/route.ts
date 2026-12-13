import { NextResponse } from "next/server";
import { publishDueScheduledArticles } from "@/server/repositories/mongoArticles.repository";
import {
  retryPendingOrFailedTranslations,
  scheduleBackgroundTranslation,
} from "@/server/services/translation";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const authHeader = request.headers.get("authorization") || "";
  const headerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const customHeader = request.headers.get("x-cron-secret")?.trim() || "";
  return headerToken === secret || customHeader === secret;
}

export async function POST(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized cron trigger." }, { status: 401 });
  }
  const published = await publishDueScheduledArticles();
  scheduleBackgroundTranslation(() => retryPendingOrFailedTranslations(10));
  return NextResponse.json({ ok: true, published });
}

export async function GET(request: Request) {
  return POST(request);
}
