import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { reorderCategories } from "@/server/repositories/adminTaxonomy.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const body = await request.json().catch(() => null);
    const result = await reorderCategories(user, body);
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
