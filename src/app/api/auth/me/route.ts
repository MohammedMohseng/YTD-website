import { NextResponse } from "next/server";
import { getCurrentUser } from "@/src/lib/auth";
import { authErrorResponse, jsonBodyError } from "@/src/lib/auth-http";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return jsonBodyError("Sign in to continue.", 401, "UNAUTHENTICATED");
    return NextResponse.json({ user });
  } catch (error) {
    return authErrorResponse(error);
  }
}
