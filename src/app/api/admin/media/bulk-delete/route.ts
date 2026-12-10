import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { bulkDeleteUnusedMedia } from "@/server/repositories/adminOperations.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor"], request);
    const body = (await request.json().catch(() => ({}))) as { ids?: unknown };
    const ids = Array.isArray(body.ids)
      ? body.ids.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
      : undefined;
    const result = await bulkDeleteUnusedMedia(user, ids);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[media:bulk-delete]", error);
    return authErrorResponse(error);
  }
}
