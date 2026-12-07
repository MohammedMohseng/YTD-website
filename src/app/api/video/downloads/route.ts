import { randomUUID } from "node:crypto";
import { requireUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import {
  getVideoDownloadOptions,
  findAuthorizedVideo,
  startVideoDownloadSchema,
} from "@/src/app/services/video-download-service";
import {
  getVideoDownloadService,
  reserveVideoDownloadCredits,
  updateVideoDownloadUsage,
} from "@/src/app/services/video-download-wallet";
import { videoDownloadErrorResponse } from "@/src/app/services/video-download-http";
import { getVideoDownloadRuntime } from "@/src/app/services/video-download-runtime";
import type { DownloadTask } from "@/src/shared/types";

export const runtime = "nodejs";

function publicTask(task: DownloadTask) {
  const { ownerId: _ownerId, ...publicFields } = task;
  return publicFields;
}

export async function GET() {
  try {
    const user = await requireUser();
    const runtimeState = getVideoDownloadRuntime();
    const tasks = runtimeState.taskManager
      .list()
      .filter((task) => task.ownerId === user.id);
    await Promise.all(tasks.map((task) => runtimeState.reconcileTask(task)));
    const service = await getVideoDownloadService(user.id);
    return Response.json({
      tasks: tasks.map(publicTask),
      ...service,
    });
  } catch (error) {
    return videoDownloadErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await readJsonBody(request);
    const parsed = startVideoDownloadSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: { code: "BAD_REQUEST", message: "Choose an authorized video and format." } },
        { status: 400 },
      );
    }

    const [video, ffmpeg] = await Promise.all([
      findAuthorizedVideo(parsed.data.videoId),
      getVideoDownloadRuntime().ffmpeg.detect(),
    ]);
    const options = getVideoDownloadOptions(video, ffmpeg.available);
    const selectedOption = options.find(
      (option) => option.id === parsed.data.optionId,
    );
    if (!selectedOption) {
      return Response.json(
        { error: { code: "INVALID_FORMAT", message: "The selected format is no longer available." } },
        { status: 400 },
      );
    }

    const runtimeState = getVideoDownloadRuntime();
    const duplicate = runtimeState.taskManager.list().find(
      (task) =>
        task.ownerId === user.id &&
        task.videoId === video.id &&
        ["queued", "downloading", "paused"].includes(task.status) &&
        task.formatIds.length === selectedOption.formatIds.length &&
        task.formatIds.every(
          (formatId, index) => formatId === selectedOption.formatIds[index],
        ),
    );
    if (duplicate) {
      return Response.json({ task: publicTask(duplicate), duplicate: true });
    }

    const taskId = randomUUID();
    await reserveVideoDownloadCredits({
      userId: user.id,
      taskId,
      videoId: video.id,
      channelId: video.channelId,
      title: video.title ?? video.id!,
    });

    try {
      runtimeState.queue.enqueue(
        [
          {
            taskId,
            ownerId: user.id,
            videoId: video.id,
            title: video.title ?? video.id,
            formatIds: selectedOption.formatIds,
            formatBytes: selectedOption.formatIds.map((formatId) => {
              const format = video.formats.find(
                (candidate) => candidate.formatId === formatId,
              );
              return format?.filesize ?? format?.filesizeApprox ?? null;
            }),
            quality: selectedOption.quality,
          },
        ],
        { mode: "sequential", maxConcurrent: 1 },
        runtimeState.outputDirectory,
      );
    } catch (error) {
      await updateVideoDownloadUsage(
        taskId,
        "failed",
        error instanceof Error ? error.message : "The download could not be queued.",
      );
      throw error;
    }

    const task = runtimeState.taskManager.get(taskId);
    if (!task) {
      await updateVideoDownloadUsage(taskId, "cancelled");
      const existing = runtimeState.taskManager.list().find(
        (candidate) =>
          candidate.ownerId === user.id &&
          candidate.videoId === video.id &&
          ["queued", "downloading", "paused"].includes(candidate.status) &&
          candidate.formatIds.length === selectedOption.formatIds.length &&
          candidate.formatIds.every(
            (formatId, index) => formatId === selectedOption.formatIds[index],
          ),
      );
      if (existing) {
        return Response.json({ task: publicTask(existing), duplicate: true });
      }
      throw new Error("The video download task could not be created.");
    }

    return Response.json(
      { task: publicTask(task) },
      { status: 201 },
    );
  } catch (error) {
    return videoDownloadErrorResponse(error);
  }
}
