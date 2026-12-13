import { NextResponse } from "next/server";
import { authErrorResponse, requireSession } from "@/server/auth/guards";
import { getTranslationServiceStatus } from "@/server/services/translation";

export async function GET(request: Request) {
  try {
    await requireSession(request);
    const status = await getTranslationServiceStatus();
    return NextResponse.json(status);
  } catch (error) {
    return authErrorResponse(error);
  }
}
