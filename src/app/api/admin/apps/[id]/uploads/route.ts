import { requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import {
  ApplicationError,
  createApplicationUpload,
  validApplicationId,
} from "@/src/lib/applications";
import { applicationRouteErrorResponse } from "@/src/lib/applications-http";
import { prisma } from "@/src/lib/prisma";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminUser();
    const { id } = await params;
    if (!validApplicationId(id)) throw new ApplicationError(404, "Application not found.");
    const exists = await prisma.application.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw new ApplicationError(404, "Application not found.");
    const upload = await createApplicationUpload(id, await readJsonBody(request));
    return Response.json({ upload }, { status: 201 });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}
