import { NextResponse } from "next/server";
import { requireUser, updateUserProfile } from "@/src/lib/auth";
import { authErrorResponse, readJsonBody } from "@/src/lib/auth-http";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const updatedUser = await updateUserProfile(
      user.id,
      await readJsonBody(request),
    );
    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    return authErrorResponse(error);
  }
}
