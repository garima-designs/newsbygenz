import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { extractClientIp, rateLimiter } from "@/server/auth/rateLimit";
import { assertSameOrigin } from "@/server/auth/security";
import { buildSessionCookieOptions, signSessionToken, toUserDto } from "@/server/auth/session";
import { connectToDatabase } from "@/server/db/connect";
import { UserModel } from "@/server/models";
import { loginSchema } from "@/server/validation/cms.schemas";

const GENERIC_AUTH_ERROR = "Invalid email or password.";
const LOGIN_LOCKOUT_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;

function isDatabaseUnavailableError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const name = error.name || "";
  const msg = error.message || "";
  return (
    name.includes("Mongo") ||
    name.includes("Mongoose") ||
    /MONGODB_URI|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Server selection timed out/i.test(msg)
  );
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 400 });
    }

    const ip = extractClientIp(request.headers);
    const normalizedEmail = parsed.data.email;
    const rateKey = `login:${ip}:${normalizedEmail}`;
    const rate = await rateLimiter.consume(rateKey, LOGIN_MAX_ATTEMPTS, LOGIN_LOCKOUT_WINDOW_MS);
    if (!rate.allowed) {
      const waitMinutes = Math.max(1, Math.ceil(rate.retryAfterSeconds / 60));
      console.warn(
        `[auth:login] Rate-limit lockout for "${normalizedEmail}" from ${ip} (${waitMinutes}m remaining).`
      );
      return NextResponse.json(
        {
          error: `Too many attempts, try again in ${waitMinutes} ${waitMinutes === 1 ? "minute" : "minutes"}.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    try {
      await connectToDatabase();
    } catch (dbError) {
      console.error(
        "[auth:login] Service unavailable (database connection failure):",
        dbError instanceof Error ? dbError.message : "unknown"
      );
      return NextResponse.json(
        { error: "Service unavailable: unable to reach database right now. Try again shortly." },
        { status: 503 }
      );
    }

    const user = await UserModel.findOne({ email: normalizedEmail }).select("+passwordHash").lean();

    if (!user || !user.passwordHash || user.status !== "active") {
      console.warn(
        `[auth:login] Rejected sign-in for "${normalizedEmail}" from ${ip} (reason: ${
          !user ? "user_not_found" : user.status !== "active" ? `status_${user.status}` : "no_hash"
        }).`
      );
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    const matches = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!matches) {
      console.warn(
        `[auth:login] Rejected sign-in for "${normalizedEmail}" from ${ip} (reason: invalid_password).`
      );
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    let token = "";
    try {
      token = await signSessionToken({
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
        name: user.name,
        tv:
          typeof (user as { tokenVersion?: number }).tokenVersion === "number"
            ? (user as { tokenVersion?: number }).tokenVersion
            : 0,
      });
    } catch (secretError) {
      console.error(
        "[auth:login] Authentication configuration failure:",
        secretError instanceof Error ? secretError.message : "SESSION_SECRET invalid"
      );
      return NextResponse.json(
        { error: "Service unavailable: server authentication configuration error." },
        { status: 503 }
      );
    }

    const response = NextResponse.json({ user: toUserDto(user) });
    response.cookies.set({
      ...buildSessionCookieOptions(undefined, request),
      value: token,
    });
    return response;
  } catch (error) {
    if (error instanceof Error && error.message.includes("Cross-origin")) {
      console.warn(`[auth:login] Blocked cross-origin sign-in attempt: ${error.message}`);
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (isDatabaseUnavailableError(error)) {
      console.error(
        "[auth:login] Service unavailable (database error):",
        error instanceof Error ? error.message : "unknown"
      );
      return NextResponse.json(
        { error: "Service unavailable: unable to process sign-in right now." },
        { status: 503 }
      );
    }
    console.error(
      "[auth:login] Unexpected sign-in error:",
      error instanceof Error ? error.message : "unknown"
    );
    return NextResponse.json(
      { error: "Service unavailable: unable to process sign-in." },
      { status: 503 }
    );
  }
}
