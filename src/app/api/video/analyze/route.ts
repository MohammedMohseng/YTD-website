import { requireUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import {
  analyzeAuthorizedYouTubeUrl,
  getVideoDownloadOptions,
} from "@/src/app/services/video-download-service";
import { videoAnalysisErrorResponse } from "@/src/app/services/video-download-http";
import { getVideoDownloadRuntime } from "@/src/app/services/video-download-runtime";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    await requireUser();
    const body = await readJsonBody(request);
    const analysis = await analyzeAuthorizedYouTubeUrl(
      typeof body === "object" && body !== null && "url" in body
        ? body.url
        : undefined,
    );
    const ffmpeg = await getVideoDownloadRuntime().ffmpeg.detect();
    return Response.json({
      analysis: {
        ...analysis,
        videos: analysis.videos.map((video) => ({
          ...video,
          downloadOptions: getVideoDownloadOptions(video, ffmpeg.available),
        })),
      },
      ffmpegAvailable: ffmpeg.available,
    });
  } catch (error) {
    return videoAnalysisErrorResponse(error);
  }
}
