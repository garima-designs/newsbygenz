import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/server/db/connect";
import { UserModel } from "@/server/models";
import {
  SESSION_COOKIE_NAME,
  toUserDto,
  verifySessionToken,
  type SessionRole,
  type UserDto,
} from "./session";

export class ApiAuthError extends Error {
  readonly status: 401 | 403;

  constructor(message: string, status: 401 | 403 = 401) {
    super(message);
    this.status = status;
  }
}

/** Reads the signed session cookie (or optional Request cookie header in tests/API routes) and verifies the active user in MongoDB. */
export async function getAuthenticatedUser(request?: Request): Promise<UserDto | null> {
  let token: string | undefined;
  if (request) {
    const cookieHeader = request.headers.get("cookie") || "";
    const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`));
    token = match ? decodeURIComponent(match[1]) : undefined;
  } else {
    const store = await cookies();
    token = store.get(SESSION_COOKIE_NAME)?.value;
  }

  if (!token) return null;

  const claims = await verifySessionToken(token);
  if (!claims) return null;

  await connectToDatabase();
  const user = await UserModel.findById(claims.sub).lean();
  if (!user || user.status !== "active") {
    return null;
  }
  const currentVersion =
    typeof (user as { tokenVersion?: number }).tokenVersion === "number"
      ? (user as { tokenVersion?: number }).tokenVersion
      : 0;
  if (typeof claims.tv === "number" && claims.tv !== currentVersion) {
    return null;
  }

  return toUserDto(user);
}

/** Enforces authenticated active user for server actions and API Route Handlers. */
export async function requireSession(request?: Request): Promise<UserDto> {
  const user = await getAuthenticatedUser(request);
  if (!user) {
    throw new ApiAuthError("Authentication required.", 401);
  }
  return user;
}

/** Enforces role-based authorization server-side. */
export async function requireRole(
  allowedRoles: readonly SessionRole[],
  request?: Request
): Promise<UserDto> {
  const user = await requireSession(request);
  if (!allowedRoles.includes(user.role)) {
    throw new ApiAuthError("Insufficient permissions for this action.", 403);
  }
  return user;
}

export function canAccessArticle(user: UserDto, articleAuthorId: string): boolean {
  if (user.role === "super_admin" || user.role === "editor") {
    return true;
  }
  return articleAuthorId === user.id;
}

export function authErrorResponse(error: unknown): NextResponse {
  if (error instanceof ApiAuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (
    error &&
    typeof error === "object" &&
    "name" in error &&
    error.name === "StorageConfigurationError"
  ) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Image storage is not configured on this server. Set the Cloudinary variables.",
      },
      { status: 503 }
    );
  }
  const rawMessage = error instanceof Error ? error.message : "Request failed.";
  if (/Cross-origin request rejected/i.test(rawMessage)) {
    return NextResponse.json({ error: rawMessage }, { status: 403 });
  }
  const safeMessage = /ENOENT|EACCES|EPERM|EROSFS|mkdir\s+'?\//i.test(rawMessage)
    ? "Image storage write failed. Check server storage configuration or folder permissions."
    : rawMessage;
  return NextResponse.json({ error: safeMessage }, { status: 400 });
}
