import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { updateAdminEnquiry } from "@/server/repositories/adminOperations.service";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const { id } = await context.params;
    const body = await request.json().catch(() => null);
    const res = await updateAdminEnquiry(user, id, body);
    return NextResponse.json(res);
  } catch (error) {
    return authErrorResponse(error);
  }
}
