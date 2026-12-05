import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { revokeSession, SESSION_COOKIE } from "@/src/lib/auth";
import { authErrorResponse, clearSessionCookie } from "@/src/lib/auth-http";

export const runtime = "nodejs";

export async function POST() {
  try {
    const response = NextResponse.json({ success: true });
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (token) await revokeSession(token);
    clearSessionCookie(response);
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}
