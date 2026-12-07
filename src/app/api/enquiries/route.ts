import { NextResponse } from "next/server";
import { extractClientIp, rateLimiter } from "@/server/auth/rateLimit";
import { assertSameOrigin } from "@/server/auth/security";
import { createPublicEnquiry } from "@/server/repositories/adminOperations.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ip = extractClientIp(request.headers);
    const rate = await rateLimiter.consume(`enquiry:${ip}`, 8, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many enquiries submitted. Please wait a minute and try again." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json().catch(() => null);
    const result = await createPublicEnquiry(body);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to submit enquiry." },
      { status: 400 }
    );
  }
}
