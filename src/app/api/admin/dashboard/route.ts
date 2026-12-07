import { NextResponse } from "next/server";
import { authErrorResponse, requireSession } from "@/server/auth/guards";
import { getAdminDashboardData } from "@/server/repositories/adminDashboard.service";

export async function GET(request: Request) {
  try {
    await requireSession(request);
    const { searchParams } = new URL(request.url);
    const range = searchParams.get("days") === "30" ? 30 : 7;
    const data = await getAdminDashboardData(range);
    return NextResponse.json(data);
  } catch (error) {
    return authErrorResponse(error);
  }
}
