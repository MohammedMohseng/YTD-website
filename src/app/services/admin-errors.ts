import { Prisma } from "@prisma/client";
import { AuthError } from "@/src/lib/auth";
import { authErrorResponse } from "@/src/lib/auth-http";
import type { ApiErrorCode } from "@/src/shared/api-error";

export class AdminError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code: ApiErrorCode = "BAD_REQUEST",
  ) {
    super(message);
    this.name = "AdminError";
  }
}

export function adminJsonResponse(body: unknown, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store");
  return Response.json(body, { ...init, headers });
}

export function adminErrorResponse(error: unknown): Response {
  if (error instanceof AuthError) {
    const response = authErrorResponse(error);
    response.headers.set("Cache-Control", "private, no-store");
    return response;
  }
  if (error instanceof AdminError) {
    return adminJsonResponse(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return adminJsonResponse(
        { error: { code: "CONFLICT", message: "That value is already in use." } },
        { status: 409 },
      );
    }
    if (error.code === "P2025") {
      return adminJsonResponse(
        { error: { code: "NOT_FOUND", message: "The requested record was not found." } },
        { status: 404 },
      );
    }
  }

  console.error("Administrative request failed.", error);
  return adminJsonResponse(
    { error: { code: "INTERNAL_ERROR", message: "The request could not be completed." } },
    { status: 500 },
  );
}
