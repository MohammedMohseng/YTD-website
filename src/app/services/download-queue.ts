import type {
  DownloadQueueSettings,
  DownloadRequest,
  DownloadTask,
} from "../../shared/types";
import type { DownloadEngine, DownloadExecution } from "./download-engine";
import { DownloadProgressTracker } from "./progress-service";
import { TaskManager } from "./task-manager";

interface QueuedJob {
  request: DownloadRequest;
  outputDirectory: string;
}

function concurrencyFor(settings: DownloadQueueSettings): number {
  if (
    (settings.mode !== "sequential" && settings.mode !== "parallel") ||
    !Number.isSafeInteger(settings.maxConcurrent) ||
    settings.maxConcurrent < 1 ||
    settings.maxConcurrent > 8
  ) {
    throw new TypeError("Invalid download queue settings.");
  }

  return settings.mode === "sequential" ? 1 : settings.maxConcurrent;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class DownloadQueueManager {
  private readonly engine: Pick<DownloadEngine, "start">;
  private readonly taskManager: TaskManager;
  private readonly jobs = new Map<string, QueuedJob>();
  private readonly queuedTaskIds: string[] = [];
  private readonly activeExecutions = new Map<string, DownloadExecution>();
  private concurrencyLimit = 1;
  private isPaused = false;

  constructor(engine: Pick<DownloadEngine, "start">, taskManager: TaskManager) {
    this.engine = engine;
    this.taskManager = taskManager;
    for (const task of taskManager.list()) {
      const outputDirectory = taskManager.getOutputDirectory(task.id);
      if (!outputDirectory) {
        throw new Error(`Download task has no output directory: ${task.id}`);
      }
      this.jobs.set(task.id, {
        request: {
          ...task,
          formatIds: [...task.formatIds],
          ...(task.formatBytes ? { formatBytes: [...task.formatBytes] } : {}),
        },
        outputDirectory,
      });
    }
  }

  enqueue(
    requests: DownloadRequest[],
    settings: DownloadQueueSettings,
    outputDirectory: string,
  ): DownloadTask[] {
    if (requests.length === 0)
      throw new TypeError("Select at least one available video.");
    this.configure(settings);

    for (const request of requests) {
      const duplicate = this.taskManager.list().some((task) => {
        if (task.videoId !== request.videoId) return false;
        if ((task.ownerId ?? null) !== (request.ownerId ?? null)) return false;
        if (
          task.status === "completed" ||
          task.status === "failed" ||
          task.status === "cancelled"
        ) {
          return false;
        }
        return (
          task.formatIds.length === request.formatIds.length &&
          task.formatIds.every(
            (formatId, index) => formatId === request.formatIds[index],
          )
        );
      });
      if (duplicate) continue;

      const task = this.taskManager.create(request, outputDirectory);
      this.jobs.set(task.id, {
        request: {
          ...request,
          formatIds: [...request.formatIds],
          ...(request.formatBytes
            ? { formatBytes: [...request.formatBytes] }
            : {}),
        },
        outputDirectory,
      });
      if (this.isPaused) {
        this.taskManager.update(task.id, { status: "paused" });
      } else {
        this.queuedTaskIds.push(task.id);
      }
    }

    this.pump();
    return this.taskManager.list();
  }

  configure(settings: DownloadQueueSettings): void {
    this.concurrencyLimit = concurrencyFor(settings);
    this.pump();
  }

  getActiveCount(): number {
    return this.activeExecutions.size;
  }

  list(): DownloadTask[] {
    return this.taskManager.list();
  }

  cancel(taskId: string): void {
    const task = this.requireTask(taskId);
    if (
      task.status !== "queued" &&
      task.status !== "downloading" &&
      task.status !== "paused"
    )
      return;

    if (task.status === "queued" || task.status === "paused") {
      this.removeFromQueue(taskId);
      this.markCancelled(taskId);
      return;
    }

    const execution = this.activeExecutions.get(taskId);
    if (!execution || !execution.cancel()) {
      throw new Error("The download process could not be cancelled.");
    }
    this.markCancelled(taskId);
  }

  pauseAll(): void {
    this.isPaused = true;
    for (const task of this.taskManager.list()) {
      if (task.status === "queued") {
        this.removeFromQueue(task.id);
        this.taskManager.update(task.id, { status: "paused" });
      } else if (task.status === "downloading") {
        const execution = this.activeExecutions.get(task.id);
        if (execution?.cancel()) {
          this.taskManager.update(task.id, {
            status: "paused",
            speedBytesPerSecond: null,
            etaSeconds: null,
            finishedAt: null,
          });
        }
      }
    }
  }

  resumeAll(): void {
    this.isPaused = false;
    for (const task of this.taskManager.list()) {
      if (task.status === "paused" && !this.activeExecutions.has(task.id)) {
        this.taskManager.update(task.id, {
          status: "queued",
          finishedAt: null,
        });
        this.queuedTaskIds.push(task.id);
      }
    }
    this.pump();
  }

  retry(taskId: string): void {
    const task = this.requireTask(taskId);
    if (task.status !== "failed" && task.status !== "cancelled") {
      throw new Error("Only failed or cancelled downloads can be retried.");
    }

    const job = this.jobs.get(taskId);
    if (!job) throw new Error("The download request is no longer available.");

    this.taskManager.update(taskId, {
      status: this.isPaused ? "paused" : "queued",
      progressPercent: 0,
      totalBytes: null,
      speedBytesPerSecond: null,
      etaSeconds: null,
      error: null,
      startedAt: null,
      finishedAt: null,
    });
    if (!this.isPaused) this.queuedTaskIds.push(taskId);
    this.pump();
  }

  reorder(taskIds: string[]): void {
    if (taskIds.length !== this.queuedTaskIds.length) {
      throw new TypeError(
        "A queue reorder must include every queued task exactly once.",
      );
    }
    if (new Set(taskIds).size !== taskIds.length) {
      throw new TypeError("A queue reorder cannot contain duplicate task IDs.");
    }
    if (taskIds.some((taskId) => !this.queuedTaskIds.includes(taskId))) {
      throw new TypeError("Only queued task IDs can be reordered.");
    }
    this.queuedTaskIds.splice(0, this.queuedTaskIds.length, ...taskIds);
  }

  cancelAll(): void {
    this.isPaused = false;
    const failures: unknown[] = [];
    for (const task of this.taskManager.list()) {
      if (
        task.status === "queued" ||
        task.status === "downloading" ||
        task.status === "paused"
      ) {
        try {
          this.cancel(task.id);
        } catch (error) {
          failures.push(error);
        }
      }
    }
    if (failures.length > 0) {
      throw new Error(`Could not cancel ${failures.length} download task(s).`, {
        cause: failures[0],
      });
    }
  }

  private markCancelled(taskId: string): void {
    this.taskManager.update(taskId, {
      status: "cancelled",
      speedBytesPerSecond: null,
      etaSeconds: null,
      finishedAt: Date.now(),
    });
  }

  private pump(): void {
    if (this.isPaused) return;

    while (
      this.activeExecutions.size < this.concurrencyLimit &&
      this.queuedTaskIds.length > 0
    ) {
      const nextRunnableIndex = this.queuedTaskIds.findIndex(
        (taskId) => !this.activeExecutions.has(taskId),
      );
      if (nextRunnableIndex < 0) return;
      const [taskId] = this.queuedTaskIds.splice(nextRunnableIndex, 1);
      if (!taskId) continue;

      const task = this.taskManager.get(taskId);
      const job = this.jobs.get(taskId);
      if (!task || !job || task.status !== "queued") continue;

      this.taskManager.update(taskId, {
        status: "downloading",
        startedAt: Date.now(),
      });
      const progressTracker = new DownloadProgressTracker(
        task.formatIds.length,
        job.request.formatBytes,
      );
      try {
        const execution = this.engine.start(
          task,
          job.outputDirectory,
          (progress) => {
            const currentTask = this.taskManager.get(taskId);
            if (!progress || currentTask?.status !== "downloading") return;
            const progressPercent = progressTracker.update(progress);
            this.taskManager.update(taskId, {
              progressPercent: Math.max(
                progressPercent ?? 0,
                currentTask.progressPercent,
              ),
              totalBytes: progress.totalBytes ?? currentTask.totalBytes,
              speedBytesPerSecond: progress.speedBytesPerSecond,
              etaSeconds: progress.etaSeconds,
            });
          },
        );
        this.activeExecutions.set(taskId, execution);
        void this.observeExecution(taskId, execution);
      } catch (error) {
        this.taskManager.update(taskId, {
          status: "failed",
          error: errorMessage(error),
          finishedAt: Date.now(),
        });
      }
    }
  }

  private async observeExecution(
    taskId: string,
    execution: DownloadExecution,
  ): Promise<void> {
    try {
      await execution.promise;
      if (this.taskManager.get(taskId)?.status === "downloading") {
        this.taskManager.update(taskId, {
          status: "completed",
          progressPercent: 100,
          speedBytesPerSecond: null,
          etaSeconds: null,
          finishedAt: Date.now(),
        });
      }
    } catch (error) {
      if (this.taskManager.get(taskId)?.status === "downloading") {
        this.taskManager.update(taskId, {
          status: "failed",
          error: errorMessage(error),
          speedBytesPerSecond: null,
          etaSeconds: null,
          finishedAt: Date.now(),
        });
      }
    } finally {
      this.activeExecutions.delete(taskId);
      const currentTask = this.taskManager.get(taskId);
      if (currentTask?.status === "paused" && !this.isPaused) {
        this.taskManager.update(taskId, { status: "queued", finishedAt: null });
        this.queuedTaskIds.unshift(taskId);
      }
      this.pump();
    }
  }

  private requireTask(taskId: string): DownloadTask {
    const task = this.taskManager.get(taskId);
    if (!task) throw new Error(`Download task not found: ${taskId}`);
    return task;
  }

  private removeFromQueue(taskId: string): void {
    const index = this.queuedTaskIds.indexOf(taskId);
    if (index >= 0) this.queuedTaskIds.splice(index, 1);
  }
}
