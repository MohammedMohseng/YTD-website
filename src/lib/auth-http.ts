import { NextResponse } from "next/server";
import {
  AuthError,
  SESSION_COOKIE,
  SESSION_LIFETIME_SECONDS,
} from "@/src/lib/auth";
import type { ApiErrorCode } from "@/src/shared/api-error";

export function jsonBodyError(
  message: string,
  status = 400,
  code: ApiErrorCode = "BAD_REQUEST",
): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function readJsonBody(request: Request): Promise<unknown> {
  const maxBytes = 16_384;
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    throw new AuthError(413, "Request body is too large.", "BODY_TOO_LARGE");
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  const reader = request.body?.getReader();
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        throw new AuthError(413, "Request body is too large.", "BODY_TOO_LARGE");
      }
      chunks.push(Buffer.from(value));
    }
  }

  const text = Buffer.concat(chunks).toString("utf8");
  try {
    return JSON.parse(text) as unknown;
  } catch (error) {
    if (error instanceof SyntaxError)
      throw new AuthError(400, "Request body must be valid JSON.", "INVALID_JSON");
    throw error;
  }
}

export function authErrorResponse(error: unknown): NextResponse {
  if (error instanceof AuthError) {
    return NextResponse.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }

  console.error("Authentication request failed.", error);
  return NextResponse.json(
    { error: { code: "INTERNAL_ERROR", message: "The request could not be completed." } },
    { status: 500 },
  );
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_LIFETIME_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
