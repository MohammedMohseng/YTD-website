import { randomUUID } from "node:crypto";
import {
  DOWNLOAD_INTERRUPTED_ERROR,
  type DownloadRequest,
  type DownloadTask,
} from "../../shared/types";
import type { DownloadTaskPersistence } from "./database-service.js";

export type DownloadTaskUpdate = Partial<
  Pick<
    DownloadTask,
    | "status"
    | "progressPercent"
    | "totalBytes"
    | "speedBytesPerSecond"
    | "etaSeconds"
    | "error"
    | "startedAt"
    | "finishedAt"
  >
>;

export type DownloadTasksListener = (tasks: DownloadTask[]) => void;

function cloneTask(task: DownloadTask): DownloadTask {
  return {
    ...task,
    formatIds: [...task.formatIds],
    ...(task.formatBytes ? { formatBytes: [...task.formatBytes] } : {}),
  };
}

export class TaskManager {
  private readonly tasks = new Map<string, DownloadTask>();
  private readonly outputDirectories = new Map<string, string>();
  private readonly listeners = new Set<DownloadTasksListener>();
  private readonly persistence?: DownloadTaskPersistence;

  constructor(persistence?: DownloadTaskPersistence) {
    this.persistence = persistence;
    if (persistence) {
      for (const record of persistence.loadTasks()) {
        let task = cloneTask(record.task);
        if (task.status === "queued" || task.status === "downloading") {
          task = {
            ...task,
            status: "failed",
            speedBytesPerSecond: null,
            etaSeconds: null,
            error: DOWNLOAD_INTERRUPTED_ERROR,
            finishedAt: Date.now(),
          };
          persistence.saveTask(task, record.outputDirectory);
        }

        this.tasks.set(task.id, task);
        this.outputDirectories.set(task.id, record.outputDirectory);
      }
    }
  }

  list(): DownloadTask[] {
    return [...this.tasks.values()]
      .sort((left, right) => left.createdAt - right.createdAt)
      .map(cloneTask);
  }

  get(taskId: string): DownloadTask | undefined {
    const task = this.tasks.get(taskId);
    return task ? cloneTask(task) : undefined;
  }

  create(request: DownloadRequest, outputDirectory: string): DownloadTask {
    const { taskId, ownerId, ...downloadRequest } = request;
    const task: DownloadTask = {
      ...downloadRequest,
      formatIds: [...request.formatIds],
      ...(request.formatBytes ? { formatBytes: [...request.formatBytes] } : {}),
      id: taskId ?? randomUUID(),
      ownerId: ownerId ?? null,
      status: "queued",
      progressPercent: 0,
      totalBytes: null,
      speedBytesPerSecond: null,
      etaSeconds: null,
      error: null,
      createdAt: Date.now(),
      startedAt: null,
      finishedAt: null,
    };
    this.persistence?.saveTask(task, outputDirectory);
    this.tasks.set(task.id, task);
    this.outputDirectories.set(task.id, outputDirectory);
    this.notify();
    return cloneTask(task);
  }

  update(taskId: string, update: DownloadTaskUpdate): DownloadTask {
    const task = this.tasks.get(taskId);
    if (!task) throw new Error(`Download task not found: ${taskId}`);

    const updatedTask = { ...task, ...update };
    const outputDirectory = this.outputDirectories.get(taskId);
    if (!outputDirectory)
      throw new Error(`Download task has no output directory: ${taskId}`);
    this.persistence?.saveTask(updatedTask, outputDirectory);
    this.tasks.set(taskId, updatedTask);
    this.notify();
    return cloneTask(updatedTask);
  }

  getOutputDirectory(taskId: string): string | undefined {
    return this.outputDirectories.get(taskId);
  }

  subscribe(listener: DownloadTasksListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    const tasks = this.list();
    for (const listener of this.listeners) listener(tasks);
  }
}
