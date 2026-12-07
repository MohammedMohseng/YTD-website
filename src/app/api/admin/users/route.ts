import { UserStatus } from "@prisma/client";
import { z } from "zod";
import {
  adminErrorResponse,
  adminJsonResponse,
  AdminError,
} from "@/src/app/services/admin-errors";
import { listAdminUsers } from "@/src/app/services/admin-user-service";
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
    const search = (params.get("q") ?? "").trim();
    if (search.length > 120) {
      throw new AdminError(400, "Search text is too long.", "BAD_REQUEST");
    }
    const statusValue = params.get("status");
    const status = statusValue
      ? z.nativeEnum(UserStatus).safeParse(statusValue)
      : undefined;
    if (status && !status.success) {
      throw new AdminError(400, "Invalid account status.", "BAD_REQUEST");
    }
    return adminJsonResponse({
      result: await listAdminUsers({
        search,
        status: status?.success ? status.data : undefined,
        page: Number(pageValue),
      }),
    });
  } catch (error) {
    return adminErrorResponse(error);
  }
}
