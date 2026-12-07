import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import {
  createOrUpdateVideo,
  deleteAdminVideo,
} from "@/server/repositories/adminMediaShows.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    return NextResponse.json(await createOrUpdateVideo(user, body, id));
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const { id } = await context.params;
    return NextResponse.json(await deleteAdminVideo(user, id));
  } catch (error) {
    return authErrorResponse(error);
  }
}
