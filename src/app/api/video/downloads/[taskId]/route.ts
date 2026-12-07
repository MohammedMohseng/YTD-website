import { z } from "zod";
import { requireUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import { VideoDownloadError } from "@/src/app/services/video-download-errors";
import { videoDownloadErrorResponse } from "@/src/app/services/video-download-http";
import { getVideoDownloadRuntime } from "@/src/app/services/video-download-runtime";
import type { DownloadTask } from "@/src/shared/types";

export const runtime = "nodejs";

const taskActionSchema = z.object({ action: z.literal("cancel") });

function publicTask(task: DownloadTask) {
  const { ownerId: _ownerId, ...publicFields } = task;
  return publicFields;
}

async function findOwnedTask(taskId: string, userId: string): Promise<DownloadTask> {
  const task = getVideoDownloadRuntime().taskManager.get(taskId);
  if (!task || task.ownerId !== userId) {
    throw new VideoDownloadError(404, "Download task not found.", "NOT_FOUND");
  }
  return task;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  try {
    const user = await requireUser();
    const { taskId } = await params;
    const runtimeState = getVideoDownloadRuntime();
    const task = await findOwnedTask(taskId, user.id);
    await runtimeState.reconcileTask(task);
    const updatedTask = runtimeState.taskManager.get(taskId);
    if (!updatedTask || updatedTask.ownerId !== user.id) {
      throw new VideoDownloadError(404, "Download task not found.", "NOT_FOUND");
    }
    return Response.json({ task: publicTask(updatedTask) });
  } catch (error) {
    return videoDownloadErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ taskId: string }> },
) {
  try {
    const user = await requireUser();
    const { taskId } = await params;
    const parsed = taskActionSchema.safeParse(await readJsonBody(request));
    if (!parsed.success) {
      throw new VideoDownloadError(400, "Choose a valid task action.", "BAD_REQUEST");
    }
    const task = await findOwnedTask(taskId, user.id);
    if (
      task.status !== "queued" &&
      task.status !== "downloading" &&
      task.status !== "paused"
    ) {
      throw new VideoDownloadError(409, "This download can no longer be cancelled.", "INVALID_STATE");
    }

    try {
      getVideoDownloadRuntime().queue.cancel(taskId);
    } catch {
      throw new VideoDownloadError(409, "The download could not be cancelled.", "CANCEL_FAILED");
    }
    const cancelledTask = getVideoDownloadRuntime().taskManager.get(taskId);
    if (!cancelledTask) {
      throw new VideoDownloadError(404, "Download task not found.", "NOT_FOUND");
    }
    return Response.json({ task: publicTask(cancelledTask) });
  } catch (error) {
    return videoDownloadErrorResponse(error);
  }
}
