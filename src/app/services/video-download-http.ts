import { AuthError } from "@/src/lib/auth";
import { authErrorResponse } from "@/src/lib/auth-http";
import { VideoDownloadError } from "./video-download-errors";

export function videoDownloadErrorResponse(error: unknown): Response {
  if (error instanceof AuthError) return authErrorResponse(error);
  if (error instanceof VideoDownloadError) {
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }
  if (error instanceof TypeError) {
    return Response.json(
      { error: { code: "BAD_REQUEST", message: error.message } },
      { status: 400 },
    );
  }

  console.error("Video download request failed.", error);
  return Response.json(
    { error: { code: "INTERNAL_ERROR", message: "The request could not be completed." } },
    { status: 500 },
  );
}

export function videoAnalysisErrorResponse(error: unknown): Response {
  if (error instanceof AuthError || error instanceof VideoDownloadError) {
    return videoDownloadErrorResponse(error);
  }
  if (error instanceof TypeError) {
    return videoDownloadErrorResponse(error);
  }

  console.error("YouTube analysis failed.", error);
  return Response.json(
    {
      error: {
        code: "ANALYSIS_FAILED",
        message: "Could not analyze this YouTube URL. It may be private or temporarily unavailable.",
      },
    },
    { status: 502 },
  );
}
