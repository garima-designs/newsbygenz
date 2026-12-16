import { NextResponse } from "next/server";
import { z } from "zod";
import { authErrorResponse, requireSession } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { toUserDto } from "@/server/auth/session";
import { connectToDatabase } from "@/server/db/connect";
import { UserModel } from "@/server/models";
import { recordAuditLog } from "@/server/services/audit.service";
import { invalidateContentTags } from "@/server/services/revalidate";

const updateSelfProfileSchema = z.object({
  avatar: z.string().trim().max(500).optional(),
  authorTitle: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(500).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireSession(request);
    return NextResponse.json({ user });
  } catch (error) {
    return authErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    assertSameOrigin(request);
    const actor = await requireSession(request);
    const body = await request.json().catch(() => null);
    const parsed = updateSelfProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile update." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const doc = await UserModel.findById(actor.id);
    if (!doc) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }

    if (parsed.data.avatar !== undefined) doc.avatar = parsed.data.avatar;
    if (parsed.data.authorTitle !== undefined) {
      doc.authorTitle = parsed.data.authorTitle.trim() || "Correspondent";
    }
    if (parsed.data.bio !== undefined) doc.bio = parsed.data.bio;
    await doc.save();

    await recordAuditLog({
      actor,
      action: "update",
      targetType: "author",
      targetId: doc._id.toString(),
      summary: `Updated self profile for "${doc.name}"`,
    });

    invalidateContentTags({ authorSlug: doc.slug, tags: ["articles"] });
    return NextResponse.json({ user: toUserDto(doc) });
  } catch (error) {
    return authErrorResponse(error);
  }
}
