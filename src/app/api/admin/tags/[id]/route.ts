import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { createOrUpdateTag, deleteAdminTag } from "@/server/repositories/adminTaxonomy.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const res = await createOrUpdateTag(user, body, id);
    return NextResponse.json(res);
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const { id } = await context.params;
    const res = await deleteAdminTag(user, id);
    return NextResponse.json(res);
  } catch (error) {
    return authErrorResponse(error);
  }
}
