import { requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import {
  ApplicationError,
  disableApplicationRelease,
  updateApplicationRelease,
  validApplicationId,
} from "@/src/lib/applications";
import { applicationRouteErrorResponse } from "@/src/lib/applications-http";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; releaseId: string }> },
) {
  try {
    await requireAdminUser();
    const { id, releaseId } = await params;
    if (!validApplicationId(id) || !validApplicationId(releaseId)) {
      throw new ApplicationError(404, "Release not found.");
    }
    await updateApplicationRelease(id, releaseId, await readJsonBody(request));
    return Response.json({ success: true });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; releaseId: string }> },
) {
  try {
    await requireAdminUser();
    const { id, releaseId } = await params;
    if (!validApplicationId(id) || !validApplicationId(releaseId)) {
      throw new ApplicationError(404, "Release not found.");
    }
    await disableApplicationRelease(id, releaseId);
    return Response.json({ success: true });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}
