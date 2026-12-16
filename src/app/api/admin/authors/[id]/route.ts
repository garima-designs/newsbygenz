import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import {
  deleteAdminAccountSafely,
  getAdminUserDeletionImpact,
  updateAdminAuthor,
} from "@/server/repositories/adminTaxonomy.service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireRole(["super_admin"], request);
    const { id } = await context.params;
    const impact = await getAdminUserDeletionImpact(id);
    return NextResponse.json(impact);
  } catch (error) {
    return authErrorResponse(error);
  }
}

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

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin"], request);
    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as {
      reassignToAuthorId?: string;
    } | null;
    const result = await deleteAdminAccountSafely(user, id, {
      reassignToAuthorId: body?.reassignToAuthorId,
      resourceType: "author",
    });
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
