import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { basename, join } from "node:path";
import { requireUser } from "@/src/lib/auth";
import { VideoDownloadError } from "@/src/app/services/video-download-errors";
import { videoDownloadErrorResponse } from "@/src/app/services/video-download-http";
import { getVideoDownloadRuntime } from "@/src/app/services/video-download-runtime";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  try {
    const user = await requireUser();
    const { taskId } = await params;
    const runtimeState = getVideoDownloadRuntime();
    const task = runtimeState.taskManager.get(taskId);
    if (!task || task.ownerId !== user.id || task.status !== "completed") {
      throw new VideoDownloadError(404, "Completed download not found.", "NOT_FOUND");
    }

    const outputDirectory = runtimeState.taskManager.getOutputDirectory(task.id);
    if (!outputDirectory) {
      throw new VideoDownloadError(404, "The completed file is no longer available.", "FILE_NOT_FOUND");
    }

    const files = await readdir(outputDirectory, { withFileTypes: true });
    const pattern = new RegExp(
      `\\[${task.videoId}\\] \\[${task.id}\\]\\.[A-Za-z0-9]{1,10}$`,
    );
    const entry = files.find((candidate) => candidate.isFile() && pattern.test(candidate.name));
    if (!entry) {
      throw new VideoDownloadError(404, "The completed file is no longer available.", "FILE_NOT_FOUND");
    }

    const filePath = join(outputDirectory, entry.name);
    const fileInfo = await stat(filePath);
    const safeName = basename(entry.name).replace(/[\u0000-\u001f\u007f"]/g, "_");
    const fallbackName = safeName.replace(/[^\x20-\x7e]/g, "_");
    const stream = Readable.toWeb(createReadStream(filePath)) as ReadableStream<Uint8Array>;
    return new Response(stream, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Length": String(fileInfo.size),
        "Content-Disposition": `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return videoDownloadErrorResponse(error);
  }
}
