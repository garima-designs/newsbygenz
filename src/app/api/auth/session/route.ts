import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/server/auth/guards";
import { buildSessionCookieOptions, signSessionToken } from "@/server/auth/session";

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser(request);
    if (!user) {
      return NextResponse.json({ user: null }, { status: 401 });
    }

    const token = await signSessionToken({
      sub: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
    });

    const response = NextResponse.json({ user });
    response.cookies.set({
      ...buildSessionCookieOptions(),
      value: token,
    });
    return response;
  } catch {
    return NextResponse.json({ user: null }, { status: 401 });
  }
}
