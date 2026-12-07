import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { resetAdminUserPassword } from "@/server/repositories/adminTaxonomy.service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await requireRole(["super_admin"], request);
    const { id } = await context.params;
    const body = (await request.json().catch(() => ({}))) as { password?: string } | null;
    const result = await resetAdminUserPassword(actor, id, body?.password);
    return NextResponse.json(result);
  } catch (error) {
    return authErrorResponse(error);
  }
}
