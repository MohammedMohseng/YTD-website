import { getPublicReleaseDownloadUrl } from "@/src/lib/applications";
import { applicationRouteErrorResponse } from "@/src/lib/applications-http";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; releaseId: string }> },
) {
  try {
    const { slug, releaseId } = await params;
    const downloadUrl = await getPublicReleaseDownloadUrl(slug, releaseId);
    return Response.redirect(downloadUrl, 302);
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}
