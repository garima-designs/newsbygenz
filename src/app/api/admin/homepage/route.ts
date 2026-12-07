import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import {
  getHomepageConfig,
  listPublishedArticleOptions,
  updateHomepageConfig,
} from "@/server/repositories/homepage.service";

export async function GET(request: Request) {
  try {
    await requireRole(["super_admin", "editor"], request);
    const [config, publishedArticles] = await Promise.all([
      getHomepageConfig(),
      listPublishedArticleOptions(),
    ]);
    return NextResponse.json({ config, publishedArticles });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const body = await request.json().catch(() => null);
    const updated = await updateHomepageConfig(user, body);
    return NextResponse.json({ config: updated });
  } catch (error) {
    return authErrorResponse(error);
  }
}
