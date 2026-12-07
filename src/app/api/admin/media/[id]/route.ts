import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import {
  deleteMediaSafely,
  updateMediaAltText,
} from "@/server/repositories/adminOperations.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const updated = await updateMediaAltText(user, id, body);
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
    const result = await deleteMediaSafely(user, id);
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
