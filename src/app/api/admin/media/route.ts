import { NextResponse } from "next/server";
import { authErrorResponse, requireRole, requireSession } from "@/server/auth/guards";
import { consumeEditorialRateLimit } from "@/server/auth/rateLimit";
import { assertSameOrigin } from "@/server/auth/security";
import { listMediaLibrary, uploadMediaAsset } from "@/server/repositories/adminOperations.service";
import type { ImageAssetKind } from "@/server/services/storage";

function parseImageKind(raw: FormDataEntryValue | null): ImageAssetKind {
  if (raw === "cover" || raw === "body" || raw === "avatar") return raw;
  return "general";
}

export async function GET(request: Request) {
  try {
    await requireSession(request);
    const { searchParams } = new URL(request.url);
    const page = Number.parseInt(searchParams.get("page") || "1", 10) || 1;
    const limit = Number.parseInt(searchParams.get("limit") || "24", 10) || 24;
    const search = searchParams.get("search") || undefined;
    const filter = searchParams.get("filter") === "unused" ? "unused" : "all";
    const data = await listMediaLibrary(page, limit, search, filter);
    return NextResponse.json(data);
  } catch (error) {
    console.error("[media:list]", error);
    return authErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const user = await requireRole(["super_admin", "editor", "author"], request);
    const rate = await consumeEditorialRateLimit("media-upload", user.id);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Too many media uploads right now. Please try again in ${rate.retryAfterSeconds} seconds.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const alt = typeof formData.get("alt") === "string" ? String(formData.get("alt")) : "";
    const caption =
      typeof formData.get("caption") === "string" ? String(formData.get("caption")) : "";
    const credit = typeof formData.get("credit") === "string" ? String(formData.get("credit")) : "";
    const kind = parseImageKind(formData.get("kind"));

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const asset = await uploadMediaAsset(user, buffer, file.name, file.type, alt, {
      kind,
      caption,
      credit,
    });
    return NextResponse.json(asset, { status: 201 });
  } catch (error) {
    console.error("[media:upload]", error);
    return authErrorResponse(error, "admin:media:upload");
  }
}
