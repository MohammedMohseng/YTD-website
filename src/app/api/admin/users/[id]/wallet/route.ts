import { z } from "zod";
import {
  adminErrorResponse,
  adminJsonResponse,
  AdminError,
} from "@/src/app/services/admin-errors";
import { adjustAdminUserWallet } from "@/src/app/services/admin-user-service";
import { getClientAddress, requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdminUser();
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new AdminError(404, "User not found.", "NOT_FOUND");
    }
    const adjustment = await adjustAdminUserWallet(
      id,
      { id: actor.id, ipAddress: getClientAddress(request.headers) },
      await readJsonBody(request),
    );
    return adminJsonResponse({ adjustment }, { status: 201 });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
