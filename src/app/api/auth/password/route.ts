import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  changeUserPassword,
  requireUser,
  SESSION_COOKIE,
} from "@/src/lib/auth";
import {
  authErrorResponse,
  jsonBodyError,
  readJsonBody,
} from "@/src/lib/auth-http";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const token = (await cookies()).get(SESSION_COOKIE)?.value;
    if (!token) return jsonBodyError("Sign in to continue.", 401, "UNAUTHENTICATED");
    await changeUserPassword(user.id, token, await readJsonBody(request));
    return NextResponse.json({ success: true });
  } catch (error) {
    return authErrorResponse(error);
  }
}
