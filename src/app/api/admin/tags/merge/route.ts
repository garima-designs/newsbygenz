import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { mergeAdminTags } from "@/server/repositories/adminTaxonomy.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const body = await request.json().catch(() => null);
    const res = await mergeAdminTags(user, body);
    return NextResponse.json(res);
  } catch (error) {
    return authErrorResponse(error);
  }
}
