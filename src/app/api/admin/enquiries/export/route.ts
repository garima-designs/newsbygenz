import { NextResponse } from "next/server";
import { authErrorResponse, requireRole } from "@/server/auth/guards";
import { exportEnquiriesCsv } from "@/server/repositories/adminOperations.service";

export async function GET(request: Request) {
  try {
    await requireRole(["super_admin", "editor"], request);
    const csv = await exportEnquiriesCsv();
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="khabar-enquiries.csv"',
      },
    });
  } catch (error) {
    return authErrorResponse(error);
  }
}
