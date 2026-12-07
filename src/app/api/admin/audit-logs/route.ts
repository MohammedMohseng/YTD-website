import {
  adminErrorResponse,
  adminJsonResponse,
  AdminError,
} from "@/src/app/services/admin-errors";
import { listAdminAuditLogs } from "@/src/app/services/admin-audit-service";
import { requireAdminUser } from "@/src/lib/auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireAdminUser();
    const params = new URL(request.url).searchParams;
    const pageValue = params.get("page") ?? "1";
    if (!/^[1-9]\d{0,4}$/.test(pageValue)) {
      throw new AdminError(400, "Invalid page number.", "BAD_REQUEST");
    }
    const entityType = (params.get("entityType") ?? "").trim();
    const action = (params.get("action") ?? "").trim();
    if (entityType.length > 100 || action.length > 100) {
      throw new AdminError(400, "Audit filter is too long.", "BAD_REQUEST");
    }
    return adminJsonResponse({
      result: await listAdminAuditLogs({
        page: Number(pageValue),
        entityType,
        action,
      }),
    });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
