import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { extractClientIp, rateLimiter } from "@/server/auth/rateLimit";
import { assertSameOrigin } from "@/server/auth/security";
import { buildSessionCookieOptions, signSessionToken, toUserDto } from "@/server/auth/session";
import { connectToDatabase } from "@/server/db/connect";
import { UserModel } from "@/server/models";
import { loginSchema } from "@/server/validation/cms.schemas";

const GENERIC_AUTH_ERROR = "Invalid email or password.";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 400 });
    }

    const ip = extractClientIp(request.headers);
    const rateKey = `login:${ip}:${parsed.data.email}`;
    const rate = await rateLimiter.consume(rateKey, 5, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please wait a minute and try again." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    await connectToDatabase();
    const user = await UserModel.findOne({ email: parsed.data.email })
      .select("+passwordHash")
      .lean();

    if (!user || !user.passwordHash || user.status !== "active") {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    const matches = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!matches) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    const token = await signSessionToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    });

    const response = NextResponse.json({ user: toUserDto(user) });
    response.cookies.set({
      ...buildSessionCookieOptions(),
      value: token,
    });
    return response;
  } catch (error) {
    const message =
      error instanceof Error && error.message.includes("Cross-origin")
        ? error.message
        : "Unable to process sign-in request.";
    const status = message.includes("Cross-origin") ? 403 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
