import { z } from "zod";
import {
  adminErrorResponse,
  adminJsonResponse,
  AdminError,
} from "@/src/app/services/admin-errors";
import { flagAdminReferralForReview } from "@/src/app/services/admin-referral-service";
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
      throw new AdminError(404, "Referral not found.", "NOT_FOUND");
    }
    const referral = await flagAdminReferralForReview(
      id,
      { id: actor.id, ipAddress: getClientAddress(request.headers) },
      await readJsonBody(request),
    );
    return adminJsonResponse({ referral });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
