import { requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import {
  ApplicationError,
  archiveApplication,
  updateApplication,
  validApplicationId,
} from "@/src/lib/applications";
import { applicationRouteErrorResponse } from "@/src/lib/applications-http";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminUser();
    const { id } = await params;
    if (!validApplicationId(id)) throw new ApplicationError(404, "Application not found.");
    await updateApplication(id, await readJsonBody(request, 128 * 1024));
    return Response.json({ success: true });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminUser();
    const { id } = await params;
    if (!validApplicationId(id)) throw new ApplicationError(404, "Application not found.");
    await archiveApplication(id);
    return Response.json({ success: true });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}
