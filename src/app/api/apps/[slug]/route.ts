import { getPublishedApplication } from "@/src/lib/applications";
import { applicationRouteErrorResponse } from "@/src/lib/applications-http";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const application = await getPublishedApplication(slug);
    if (!application) {
      return Response.json(
        { error: { code: "NOT_FOUND", message: "Application not found." } },
        { status: 404 },
      );
    }
    return Response.json({ application });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}
