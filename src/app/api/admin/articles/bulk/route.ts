import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { bulkAdminArticles } from "@/server/repositories/adminArticles.service";
import {
  runArticleTranslationById,
  scheduleBackgroundTranslation,
} from "@/server/services/translation";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const body = await request.json().catch(() => null);
    const result = await bulkAdminArticles(user, body);
    if (Array.isArray(result.queuedTranslationIds) && result.queuedTranslationIds.length > 0) {
      for (const artId of result.queuedTranslationIds) {
        scheduleBackgroundTranslation(() =>
          runArticleTranslationById(artId, { actor: user, trigger: "publish" })
        );
      }
    }
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
