import { NextResponse } from "next/server";
import { assertSameOrigin } from "@/server/auth/security";
import { buildSessionCookieOptions, SESSION_COOKIE_NAME } from "@/server/auth/session";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Forbidden" },
      { status: 403 }
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set({
    ...buildSessionCookieOptions(0, request),
    name: SESSION_COOKIE_NAME,
    value: "",
    maxAge: 0,
  });
  return response;
}
