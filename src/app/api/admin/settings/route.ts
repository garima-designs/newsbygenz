import { NextResponse } from "next/server";
import { authErrorResponse, requireRole, requireSession } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { getSiteSettings, updateSiteSettings } from "@/server/repositories/adminOperations.service";

export async function GET(request: Request) {
  try {
    await requireSession(request);
    const settings = await getSiteSettings();
    return NextResponse.json(settings);
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin"], request);
    const body = await request.json().catch(() => null);
    const updated = await updateSiteSettings(user, body);
    return NextResponse.json(updated);
  } catch (error) {
    return authErrorResponse(error);
  }
}
