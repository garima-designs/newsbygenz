import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import {
  createOrUpdateVideo,
  listAdminVideos,
} from "@/server/repositories/adminMediaShows.service";

export async function GET(request: Request) {
  try {
    await requireRole(["super_admin", "editor"], request);
    return NextResponse.json(await listAdminVideos());
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const body = await request.json().catch(() => null);
    return NextResponse.json(await createOrUpdateVideo(user, body), { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
