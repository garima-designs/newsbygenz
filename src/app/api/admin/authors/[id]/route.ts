import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { updateAdminAuthor } from "@/server/repositories/adminTaxonomy.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin"], request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const result = await updateAdminAuthor(user, id, body);
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
