import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { bulkAdminArticles } from "@/server/repositories/adminArticles.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const body = await request.json().catch(() => null);
    const result = await bulkAdminArticles(user, body);
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
