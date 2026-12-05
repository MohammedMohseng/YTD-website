import { NextResponse } from "next/server";
import {
  enforceAuthRateLimit,
  getClientAddress,
  registerUser,
} from "@/src/lib/auth";
import {
  authErrorResponse,
  readJsonBody,
  setSessionCookie,
} from "@/src/lib/auth-http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await readJsonBody(request);
    await enforceAuthRateLimit(
      "register",
      "registration",
      getClientAddress(request.headers),
    );
    const result = await registerUser(body);
    const response = NextResponse.json({ user: result.user }, { status: 201 });
    setSessionCookie(response, result.sessionToken);
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}
