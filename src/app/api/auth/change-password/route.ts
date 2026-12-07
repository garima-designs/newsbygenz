import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { authErrorResponse, requireSession } from "@/server/auth/guards";
import { assertSameOrigin } from "@/server/auth/security";
import { connectToDatabase } from "@/server/db/connect";
import { UserModel } from "@/server/models";
import { changePasswordSchema } from "@/server/validation/cms.schemas";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const sessionUser = await requireSession(request);
    const body = await request.json().catch(() => null);
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid password payload." },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const user = await UserModel.findById(sessionUser.id).select("+passwordHash");
    if (!user) {
      return NextResponse.json({ error: "Account not found." }, { status: 404 });
    }

    const validCurrent = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!validCurrent) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }

    user.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    user.mustChangePassword = false;
    await user.save();

    return NextResponse.json({ ok: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
