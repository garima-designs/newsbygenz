import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import {
  listArticleRevisions,
  restoreArticleRevision,
} from "@/server/repositories/adminArticles.service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const { id } = await context.params;
    const data = await listArticleRevisions(user, id);
    return NextResponse.json(data);
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { revisionId?: string };
    if (!body.revisionId) {
      return NextResponse.json({ error: "revisionId is required." }, { status: 400 });
    }
    const restored = await restoreArticleRevision(user, id, body.revisionId);
    return NextResponse.json(restored);
  } catch (error) {
    return authErrorResponse(error);
  }
}
