import { AuthError } from "@/src/lib/auth";
import { authErrorResponse } from "@/src/lib/auth-http";
import { applicationErrorResponse } from "@/src/lib/applications";

export function applicationRouteErrorResponse(error: unknown): Response {
  return error instanceof AuthError
    ? authErrorResponse(error)
    : applicationErrorResponse(error);
}
