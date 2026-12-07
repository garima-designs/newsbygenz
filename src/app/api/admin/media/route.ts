import { NextResponse } from "next/server";
import { authErrorResponse, requireRole, requireSession } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { listMediaLibrary, uploadMediaAsset } from "@/server/repositories/adminOperations.service";

export async function GET(request: Request) {
  try {
    await requireSession(request);
    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get("page") || "1", 10) || 1;
    const search = searchParams.get("search") || undefined;
    const data = await listMediaLibrary(page, 24, search);
    return NextResponse.json(data);
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const formData = await request.formData();
    const file = formData.get("file");
    const alt = typeof formData.get("alt") === "string" ? String(formData.get("alt")) : "";
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const asset = await uploadMediaAsset(user, buffer, file.name, file.type, alt);
    return NextResponse.json(asset, { status: 201 });
  } catch (error) {
    return authErrorResponse(error);
  }
}
