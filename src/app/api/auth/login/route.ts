import { NextResponse } from "next/server";
import {
  enforceAuthRateLimit,
  getClientAddress,
  loginUser,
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
    const identifier =
      typeof body === "object" &&
      body !== null &&
      "email" in body &&
      typeof body.email === "string"
        ? body.email
        : "invalid";
    await enforceAuthRateLimit(
      "login",
      identifier,
      getClientAddress(request.headers),
    );
    const result = await loginUser(body);
    const response = NextResponse.json({ user: result.user });
    setSessionCookie(response, result.sessionToken);
    return response;
  } catch (error) {
    return authErrorResponse(error);
  }
}
