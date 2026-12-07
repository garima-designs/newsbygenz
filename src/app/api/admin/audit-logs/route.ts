import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { listAdminAuditLogs } from "@/server/repositories/adminMediaShows.service";

export async function GET(request: Request) {
  try {
    await requireRole(["super_admin", "editor"], request);
    const { searchParams } = new URL(request.url);
    const data = await listAdminAuditLogs({
      action: searchParams.get("action") || undefined,
      targetType: searchParams.get("targetType") || undefined,
      search: searchParams.get("search") || undefined,
      page: Number.parseInt(searchParams.get("page") || "1", 10) || 1,
      limit: Number.parseInt(searchParams.get("limit") || "20", 10) || 20,
    });
    return NextResponse.json(data);
  } catch (error) {
    return authErrorResponse(error);
  }
}
