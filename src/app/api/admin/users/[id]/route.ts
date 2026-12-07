import { z } from "zod";
import {
  adminErrorResponse,
  adminJsonResponse,
  AdminError,
} from "@/src/app/services/admin-errors";
import { updateAdminUserStatus } from "@/src/app/services/admin-user-service";
import { getClientAddress, requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdminUser();
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new AdminError(404, "User not found.", "NOT_FOUND");
    }
    const result = await updateAdminUserStatus(
      id,
      { id: actor.id, ipAddress: getClientAddress(request.headers) },
      await readJsonBody(request),
    );
    return adminJsonResponse({ user: result });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
