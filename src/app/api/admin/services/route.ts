import {
  adminErrorResponse,
  adminJsonResponse,
} from "@/src/app/services/admin-errors";
import { saveAdminService, listAdminServices } from "@/src/app/services/admin-service-catalog";
import { getClientAddress, requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAdminUser();
    return adminJsonResponse({ services: await listAdminServices() });
  } catch (error) {
    return adminErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireAdminUser();
    const service = await saveAdminService(
      await readJsonBody(request, 100_000),
      undefined,
      { id: actor.id, ipAddress: getClientAddress(request.headers) },
    );
    return adminJsonResponse({ service }, { status: 201 });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
