import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { DownloadEngine } from "./download-engine";
import { DownloadQueueManager } from "./download-queue";
import { DatabaseService } from "./database-service";
import { FFmpegService } from "./ffmpeg-service";
import { TaskManager } from "./task-manager";
import { updateVideoDownloadUsage } from "./video-download-wallet";
import type { DownloadTask } from "../../shared/types";

export interface VideoDownloadRuntime {
  database: DatabaseService;
  taskManager: TaskManager;
  queue: DownloadQueueManager;
  ffmpeg: FFmpegService;
  outputDirectory: string;
  reconcileTask: (task: DownloadTask) => Promise<void>;
}

function createRuntime(): VideoDownloadRuntime {
  const dataDirectory = resolve(
    /*turbopackIgnore: true*/ process.env.DIGITALHUB_DATA_DIR ||
      join(tmpdir(), "digital-hub"),
  );
  const outputDirectory = resolve(
    /*turbopackIgnore: true*/ process.env.YOUTUBE_DOWNLOAD_DIRECTORY ||
      join(dataDirectory, "youtube-downloads"),
  );
  mkdirSync(outputDirectory, { recursive: true });

  const database = new DatabaseService(join(dataDirectory, "video-downloads.sqlite"));
  const taskManager = new TaskManager(database);
  const queue = new DownloadQueueManager(new DownloadEngine(), taskManager);
  const pendingUpdates = new Map<string, Promise<void>>();
  const reconciledStatuses = new Map<string, string>();

  async function reconcileTask(task: DownloadTask): Promise<void> {
    if (reconciledStatuses.get(task.id) === task.status) return;
    let update: () => Promise<void>;
    if (task.status === "downloading") {
      update = () => updateVideoDownloadUsage(task.id, "processing");
    } else if (task.status === "completed") {
      update = () => updateVideoDownloadUsage(task.id, "completed");
    } else if (task.status === "failed") {
      update = () => updateVideoDownloadUsage(task.id, "failed", task.error);
    } else if (task.status === "cancelled") {
      update = () => updateVideoDownloadUsage(task.id, "cancelled");
    } else {
      return;
    }

    const previous = pendingUpdates.get(task.id) ?? Promise.resolve();
    const current = previous.then(update);
    pendingUpdates.set(task.id, current);
    reconciledStatuses.set(task.id, task.status);
    try {
      await current;
    } catch (error) {
      reconciledStatuses.delete(task.id);
      throw error;
    } finally {
      if (pendingUpdates.get(task.id) === current) {
        pendingUpdates.delete(task.id);
      }
    }
  }

  taskManager.subscribe((tasks) => {
    for (const task of tasks) {
      if (
        task.status === "downloading" ||
        task.status === "completed" ||
        task.status === "failed" ||
        task.status === "cancelled"
      ) {
        void reconcileTask(task).catch((error: unknown) => {
          console.error("Could not reconcile video download credits.", error);
        });
      }
    }
  });
  for (const task of taskManager.list()) {
    if (
      task.status === "completed" ||
      task.status === "failed" ||
      task.status === "cancelled"
    ) {
      void reconcileTask(task).catch((error: unknown) => {
        console.error("Could not reconcile recovered video download credits.", error);
      });
    }
  }

  return {
    database,
    taskManager,
    queue,
    ffmpeg: new FFmpegService(),
    outputDirectory,
    reconcileTask,
  };
}

type VideoRuntimeGlobal = typeof globalThis & {
  digitalHubVideoDownloadRuntime?: VideoDownloadRuntime;
};

export function getVideoDownloadRuntime(): VideoDownloadRuntime {
  const runtimeGlobal = globalThis as VideoRuntimeGlobal;
  runtimeGlobal.digitalHubVideoDownloadRuntime ??= createRuntime();
  return runtimeGlobal.digitalHubVideoDownloadRuntime;
}
