import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { deleteAllSampleContent } from "@/server/repositories/adminMediaShows.service";

export async function DELETE(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    return NextResponse.json(await deleteAllSampleContent(user));
  } catch (error) {
    return authErrorResponse(error);
  }
}
