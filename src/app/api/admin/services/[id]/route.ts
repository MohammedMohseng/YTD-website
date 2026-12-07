import {
  adminErrorResponse,
  adminJsonResponse,
} from "@/src/app/services/admin-errors";
import { updateAdminService } from "@/src/app/services/admin-service-catalog";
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
    const service = await updateAdminService(
      id,
      await readJsonBody(request, 100_000),
      { id: actor.id, ipAddress: getClientAddress(request.headers) },
    );
    return adminJsonResponse({ service });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
