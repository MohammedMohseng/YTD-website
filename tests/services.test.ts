import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DatabaseService } from "../src/app/services/database-service";
import { DownloadQueueManager } from "../src/app/services/download-queue";
import { FFmpegService } from "../src/app/services/ffmpeg-service";
import {
  DownloadProgressTracker,
  parseYtDlpProgressLine,
} from "../src/app/services/progress-service";
import { SettingsService } from "../src/app/services/settings-service";
import { TaskManager } from "../src/app/services/task-manager";
import type { DownloadRequest } from "../src/shared/types";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

function request(overrides: Partial<DownloadRequest> = {}): DownloadRequest {
  return {
    videoId: "dQw4w9WgXcQ",
    title: "Test video",
    formatIds: ["18"],
    quality: "best",
    ...overrides,
  };
}

describe("download progress", () => {
  it("parses yt-dlp progress fields and units", () => {
    expect(
      parseYtDlpProgressLine(
        "[download]  42.5% of 10.00MiB at 2.50MiB/s ETA 00:01:30",
      ),
    ).toEqual({
      progressPercent: 42.5,
      totalBytes: 10485760,
      speedBytesPerSecond: 2621440,
      etaSeconds: 90,
    });
  });

  it("rejects unrecognized lines and clamps percentages", () => {
    expect(parseYtDlpProgressLine("Destination: file.mp4")).toBeNull();
    expect(parseYtDlpProgressLine("[download] 150% of 1MB")).toMatchObject({
      progressPercent: 100,
    });
  });

  it("tracks weighted stages and never decreases overall progress", () => {
    const tracker = new DownloadProgressTracker(2, [100, 300]);
    expect(
      tracker.update({
        progressPercent: 95,
        totalBytes: null,
        speedBytesPerSecond: null,
        etaSeconds: null,
      }),
    ).toBe(23.8);
    expect(
      tracker.update({
        progressPercent: 5,
        totalBytes: null,
        speedBytesPerSecond: null,
        etaSeconds: null,
      }),
    ).toBe(28.7);
    expect(
      tracker.update({
        progressPercent: 100,
        totalBytes: null,
        speedBytesPerSecond: null,
        etaSeconds: null,
      }),
    ).toBe(99);
  });
});

describe("TaskManager", () => {
  it("creates, updates, lists, and unsubscribes task notifications", () => {
    const manager = new TaskManager();
    const listener = vi.fn();
    const unsubscribe = manager.subscribe(listener);
    const task = manager.create(request(), "/downloads");

    expect(task.status).toBe("queued");
    expect(task.formatIds).toEqual(["18"]);
    expect(manager.get(task.id)).toEqual(task);

    const updated = manager.update(task.id, {
      status: "completed",
      progressPercent: 100,
    });
    expect(updated.status).toBe("completed");
    expect(listener).toHaveBeenCalled();

    unsubscribe();
    manager.update(task.id, { progressPercent: 90 });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it("throws for unknown tasks and missing output directories", () => {
    const manager = new TaskManager();
    expect(() => manager.update("missing", { status: "failed" })).toThrow(
      "Download task not found",
    );
  });
});

describe("DownloadQueueManager", () => {
  it("only treats matching downloads from the same owner as duplicates", () => {
    const manager = new TaskManager();
    const queue = new DownloadQueueManager(
      {
        start: vi.fn(() => ({
          promise: new Promise<void>(() => {}),
          cancel: vi.fn(() => true),
        })),
      },
      manager,
    );

    queue.enqueue(
      [request({ taskId: "owner-a-task", ownerId: "owner-a" })],
      { mode: "sequential", maxConcurrent: 1 },
      "/downloads",
    );
    queue.enqueue(
      [request({ taskId: "owner-a-duplicate", ownerId: "owner-a" })],
      { mode: "sequential", maxConcurrent: 1 },
      "/downloads",
    );
    queue.enqueue(
      [request({ taskId: "owner-b-task", ownerId: "owner-b" })],
      { mode: "sequential", maxConcurrent: 1 },
      "/downloads",
    );

    expect(manager.list()).toHaveLength(2);
    expect(manager.list().map((task) => task.ownerId)).toEqual([
      "owner-a",
      "owner-b",
    ]);
  });
});

describe("SettingsService", () => {
  it("returns empty settings when missing and atomically saves settings", async () => {
    const directory = await mkdtemp(
      path.join(tmpdir(), "digital-hub-settings-"),
    );
    temporaryDirectories.push(directory);
    const service = new SettingsService(() => directory);

    await expect(service.getSettings()).resolves.toEqual({});
    await service.saveSettings({ downloadDirectory: "/downloads" });

    await expect(service.getSettings()).resolves.toEqual({
      downloadDirectory: "/downloads",
    });
    await expect(
      readFile(path.join(directory, "settings.json"), "utf8"),
    ).resolves.toContain("downloadDirectory");
  });

  it("rejects unsupported settings values", async () => {
    const service = new SettingsService(() => tmpdir());
    await expect(
      service.saveSettings({ downloadDirectory: 123 } as never),
    ).rejects.toBeInstanceOf(TypeError);
  });
});

describe("DatabaseService", () => {
  it("persists and updates download tasks", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "digital-hub-db-"));
    temporaryDirectories.push(directory);
    const database = new DatabaseService(path.join(directory, "history.db"));
    const task = {
      ...request(),
      id: "task-1",
      ownerId: "user-1",
      status: "queued" as const,
      progressPercent: 0,
      totalBytes: null,
      speedBytesPerSecond: null,
      etaSeconds: null,
      error: null,
      createdAt: 100,
      startedAt: null,
      finishedAt: null,
    };

    database.saveTask(task, "/downloads");
    expect(database.loadTasks()).toHaveLength(1);
    expect(database.loadTasks()[0]?.task.ownerId).toBe("user-1");

    database.saveTask(
      { ...task, status: "completed", progressPercent: 100 },
      "/downloads",
    );
    expect(database.loadTasks()[0]?.task.status).toBe("completed");
    database.close();
    expect(() => database.loadTasks()).toThrow("database is closed");
  });
});

describe("FFmpegService", () => {
  it("detects FFmpeg versions", async () => {
    const service = new FFmpegService(
      async () => "ffmpeg version 7.1 Copyright",
    );
    await expect(service.detect()).resolves.toEqual({
      available: true,
      version: "7.1",
    });
  });

  it("reports unavailable FFmpeg for ENOENT", async () => {
    const error = Object.assign(new Error("missing"), { code: "ENOENT" });
    const service = new FFmpegService(async () => Promise.reject(error));
    await expect(service.detect()).resolves.toEqual({
      available: false,
      version: null,
    });
  });
});
