import { NextResponse } from "next/server";
import { authErrorResponse, requireRole, requireSession } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { createAdminAuthor, listAdminAuthors } from "@/server/repositories/adminTaxonomy.service";

export async function GET(request: Request) {
  try {
    await requireSession(request);
    const { searchParams } = new URL(request.url);
    const data = await listAdminAuthors({
      search: searchParams.get("search") || undefined,
      status: (searchParams.get("status") as "all" | "active" | "pending" | "inactive") || "all",
    });
    return NextResponse.json(data);
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin"], request);
    const body = await request.json().catch(() => null);
    const created = await createAdminAuthor(user, body);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
