import {
  adminErrorResponse,
  adminJsonResponse,
} from "@/src/app/services/admin-errors";
import {
  listAdminPlatformSettings,
  updateAdminPlatformSetting,
} from "@/src/app/services/admin-settings-service";
import { getClientAddress, requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAdminUser();
    return adminJsonResponse({ settings: await listAdminPlatformSettings() });
  } catch (error) {
    return adminErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await requireAdminUser();
    const setting = await updateAdminPlatformSetting(
      await readJsonBody(request),
      { id: actor.id, ipAddress: getClientAddress(request.headers) },
    );
    return adminJsonResponse({ setting });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
