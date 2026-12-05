import { requireAdminUser } from "@/src/lib/auth";
import {
  ApplicationError,
  deleteApplicationScreenshot,
  validApplicationId,
} from "@/src/lib/applications";
import { applicationRouteErrorResponse } from "@/src/lib/applications-http";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; screenshotId: string }> },
) {
  try {
    await requireAdminUser();
    const { id, screenshotId } = await params;
    if (!validApplicationId(id) || !validApplicationId(screenshotId)) {
      throw new ApplicationError(404, "Screenshot not found.");
    }
    await deleteApplicationScreenshot(id, screenshotId);
    return Response.json({ success: true });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}
