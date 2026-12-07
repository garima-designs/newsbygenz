import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import {
  createOrUpdateCategory,
  deleteCategorySafely,
} from "@/server/repositories/adminTaxonomy.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const updated = await createOrUpdateCategory(user, body, id);
    return NextResponse.json(updated);
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const reassign = searchParams.get("reassignTo") || undefined;
    const result = await deleteCategorySafely(user, id, reassign);
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
