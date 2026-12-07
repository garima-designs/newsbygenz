import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { listAdminEnquiries } from "@/server/repositories/adminOperations.service";

export async function GET(request: Request) {
  try {
    await requireRole(["super_admin", "editor"], request);
    const { searchParams } = new URL(request.url);
    const data = await listAdminEnquiries({
      status: (searchParams.get("status") as "all" | "new" | "in_progress" | "resolved") || "all",
      search: searchParams.get("search") || undefined,
      page: Number.parseInt(searchParams.get("page") || "1", 10) || 1,
      limit: Number.parseInt(searchParams.get("limit") || "10", 10) || 10,
    });
    return NextResponse.json(data);
  } catch (error) {
    return authErrorResponse(error);
  }
}
