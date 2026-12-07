import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync, type SQLOutputValue } from "node:sqlite";
import {
  QUALITY_OPTIONS,
  type DownloadTask,
  type DownloadTaskStatus,
  type GlobalQuality,
} from "../../shared/types";

export interface PersistedDownloadTask {
  task: DownloadTask;
  outputDirectory: string;
}

export interface DownloadTaskPersistence {
  loadTasks(): PersistedDownloadTask[];
  saveTask(task: DownloadTask, outputDirectory: string): void;
}

const TASK_STATUSES: DownloadTaskStatus[] = [
  "queued",
  "downloading",
  "paused",
  "completed",
  "failed",
  "cancelled",
];

function isGlobalQuality(value: unknown): value is GlobalQuality {
  return QUALITY_OPTIONS.some((option) => option.value === value);
}

function isDownloadTaskStatus(value: string): value is DownloadTaskStatus {
  return TASK_STATUSES.some((status) => status === value);
}

function isFormatIdArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (format: unknown) =>
        typeof format === "string" && /^[A-Za-z0-9._-]{1,64}$/.test(format),
    )
  );
}

function requiredString(
  row: Record<string, SQLOutputValue>,
  column: string,
): string {
  const value = row[column];
  if (typeof value !== "string") {
    throw new Error(`Download history contains an invalid ${column} value.`);
  }
  return value;
}

function requiredNumber(
  row: Record<string, SQLOutputValue>,
  column: string,
): number {
  const value = row[column];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Download history contains an invalid ${column} value.`);
  }
  return value;
}

function nullableNumber(
  row: Record<string, SQLOutputValue>,
  column: string,
): number | null {
  const value = row[column];
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Download history contains an invalid ${column} value.`);
  }
  return value;
}

function nullableString(
  row: Record<string, SQLOutputValue>,
  column: string,
): string | null {
  const value = row[column];
  if (value === null) return null;
  if (typeof value !== "string") {
    throw new Error(`Download history contains an invalid ${column} value.`);
  }
  return value;
}

function decodeTask(
  row: Record<string, SQLOutputValue>,
): PersistedDownloadTask {
  const serializedFormats = requiredString(row, "format_ids");
  let formats: unknown;
  try {
    formats = JSON.parse(serializedFormats);
  } catch (error) {
    throw new Error("Download history contains invalid format data.", {
      cause: error,
    });
  }
  if (!isFormatIdArray(formats))
    throw new Error("Download history contains invalid format data.");

  const serializedQuality = requiredString(row, "quality");
  let quality: unknown;
  try {
    quality = JSON.parse(serializedQuality);
  } catch (error) {
    throw new Error("Download history contains invalid quality data.", {
      cause: error,
    });
  }
  if (!isGlobalQuality(quality)) {
    throw new Error("Download history contains an unsupported quality value.");
  }

  const status = requiredString(row, "status");
  if (!isDownloadTaskStatus(status)) {
    throw new Error("Download history contains an unsupported task status.");
  }

  const task: DownloadTask = {
    id: requiredString(row, "id"),
    ownerId: nullableString(row, "owner_id"),
    videoId: requiredString(row, "video_id"),
    title: requiredString(row, "title"),
    formatIds: formats,
    quality,
    status,
    progressPercent: requiredNumber(row, "progress_percent"),
    totalBytes: nullableNumber(row, "total_bytes"),
    speedBytesPerSecond: nullableNumber(row, "speed_bytes_per_second"),
    etaSeconds: nullableNumber(row, "eta_seconds"),
    error: nullableString(row, "error"),
    createdAt: requiredNumber(row, "created_at"),
    startedAt: nullableNumber(row, "started_at"),
    finishedAt: nullableNumber(row, "finished_at"),
  };

  return { task, outputDirectory: requiredString(row, "output_directory") };
}

export class DatabaseService implements DownloadTaskPersistence {
  private readonly database: DatabaseSync;
  private closed = false;

  constructor(databasePath: string) {
    const resolvedPath = resolve(databasePath);
    mkdirSync(dirname(resolvedPath), { recursive: true });
    this.database = new DatabaseSync(resolvedPath);
    this.database.exec(`
      CREATE TABLE IF NOT EXISTS download_tasks (
        id TEXT PRIMARY KEY NOT NULL,
        owner_id TEXT,
        video_id TEXT NOT NULL,
        title TEXT NOT NULL,
        format_ids TEXT NOT NULL,
        quality TEXT NOT NULL,
        status TEXT NOT NULL,
        progress_percent REAL NOT NULL,
        total_bytes INTEGER,
        speed_bytes_per_second REAL,
        eta_seconds REAL,
        error TEXT,
        created_at INTEGER NOT NULL,
        started_at INTEGER,
        finished_at INTEGER,
        output_directory TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS download_tasks_created_at
        ON download_tasks(created_at DESC);
    `);
    const columns = this.database
      .prepare("PRAGMA table_info(download_tasks)")
      .all() as Array<Record<string, SQLOutputValue>>;
    if (!columns.some((column) => column.name === "owner_id")) {
      this.database.exec("ALTER TABLE download_tasks ADD COLUMN owner_id TEXT");
    }
  }

  loadTasks(): PersistedDownloadTask[] {
    this.assertOpen();
    const rows = this.database
      .prepare(
        `
        SELECT id, owner_id, video_id, title, format_ids, quality, status, progress_percent,
          total_bytes, speed_bytes_per_second, eta_seconds, error, created_at,
          started_at, finished_at, output_directory
        FROM download_tasks
        ORDER BY created_at ASC, rowid ASC
      `,
      )
      .all();
    return rows.map(decodeTask);
  }

  saveTask(task: DownloadTask, outputDirectory: string): void {
    this.assertOpen();
    if (!outputDirectory.trim()) {
      throw new TypeError(
        "A download output directory is required to persist a task.",
      );
    }

    this.database
      .prepare(
        `
        INSERT INTO download_tasks (
          id, owner_id, video_id, title, format_ids, quality, status, progress_percent,
          total_bytes, speed_bytes_per_second, eta_seconds, error, created_at,
          started_at, finished_at, output_directory
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          owner_id = excluded.owner_id,
          video_id = excluded.video_id,
          title = excluded.title,
          format_ids = excluded.format_ids,
          quality = excluded.quality,
          status = excluded.status,
          progress_percent = excluded.progress_percent,
          total_bytes = excluded.total_bytes,
          speed_bytes_per_second = excluded.speed_bytes_per_second,
          eta_seconds = excluded.eta_seconds,
          error = excluded.error,
          created_at = excluded.created_at,
          started_at = excluded.started_at,
          finished_at = excluded.finished_at,
          output_directory = excluded.output_directory
      `,
      )
      .run(
        task.id,
        task.ownerId ?? null,
        task.videoId,
        task.title,
        JSON.stringify(task.formatIds),
        JSON.stringify(task.quality),
        task.status,
        task.progressPercent,
        task.totalBytes,
        task.speedBytesPerSecond,
        task.etaSeconds,
        task.error,
        task.createdAt,
        task.startedAt,
        task.finishedAt,
        outputDirectory,
      );
  }

  close(): void {
    if (this.closed) return;
    this.database.close();
    this.closed = true;
  }

  private assertOpen(): void {
    if (this.closed) throw new Error("The application database is closed.");
  }
}
