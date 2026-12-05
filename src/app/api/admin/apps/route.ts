import { requireAdminUser } from "@/src/lib/auth";
import { authErrorResponse, readJsonBody } from "@/src/lib/auth-http";
import {
  createApplication,
  listAdminApplications,
} from "@/src/lib/applications";
import { applicationRouteErrorResponse } from "@/src/lib/applications-http";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAdminUser();
    const applications = await listAdminApplications();
    return Response.json({ applications });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    await requireAdminUser();
    await createApplication(await readJsonBody(request, 128 * 1024));
    return Response.json({ success: true }, { status: 201 });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}
