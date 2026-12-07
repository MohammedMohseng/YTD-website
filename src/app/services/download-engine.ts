import ytDlpExec from "yt-dlp-exec";
import type { exec as YtDlpExecMethod } from "yt-dlp-exec";
import { join } from "node:path";
import type { DownloadRequest, DownloadTask } from "../../shared/types";
import { parseYtDlpProgressLine } from "./progress-service";

const ytDlpExecWithSubprocess = ytDlpExec as typeof ytDlpExec & {
  exec: typeof YtDlpExecMethod;
};

export interface DownloadExecution {
  promise: Promise<void>;
  cancel: () => boolean;
}

export type DownloadProgressHandler = (
  progress: ReturnType<typeof parseYtDlpProgressLine>,
) => void;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function addOutput(
  output: string,
  onProgress: DownloadProgressHandler,
  onOtherLine?: (line: string) => void,
): string {
  const lines = output.split(/\r\n|\n|\r/);
  const remainder = lines.pop() ?? "";

  for (const line of lines) {
    const progress = parseYtDlpProgressLine(line);
    if (progress) onProgress(progress);
    else onOtherLine?.(line);
  }

  return remainder;
}

export class DownloadEngine {
  start(
    request: DownloadRequest & Partial<Pick<DownloadTask, "id">>,
    outputDirectory: string,
    onProgress: DownloadProgressHandler,
  ): DownloadExecution {
    const videoUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(request.videoId)}`;
    const taskId = request.taskId ?? request.id;
    const taskSuffix =
      taskId && /^[A-Za-z0-9_-]{1,128}$/.test(taskId) ? ` [${taskId}]` : "";
    const outputTemplate = join(
      outputDirectory,
      `%(title).200B [%(id)s]${taskSuffix}.%(ext)s`,
    );
    const options = {
      format: request.formatIds.join("+"),
      output: outputTemplate,
      continue: true,
      noPlaylist: true,
      newline: true,
      noWarnings: true,
      ...(request.quality === "besteaudio"
        ? {
            extractAudio: true,
            audioFormat: "mp3" as const,
            audioQuality: 0,
          }
        : {}),
    };
    const child = ytDlpExecWithSubprocess.exec(
      videoUrl,
      options,
      { buffer: false },
    );

    let stdoutRemainder = "";
    let stderrRemainder = "";
    let stderrTail = "";

    child.stdout?.on("data", (chunk: Buffer | string) => {
      stdoutRemainder = addOutput(
        stdoutRemainder + chunk.toString(),
        onProgress,
      );
    });
    child.stderr?.on("data", (chunk: Buffer | string) => {
      const text = chunk.toString();
      stderrRemainder = addOutput(
        stderrRemainder + text,
        onProgress,
        (line) => {
          if (line.trim()) stderrTail = `${stderrTail}${line}\n`.slice(-8192);
        },
      );
    });

    const promise = child.then(
      () => undefined,
      (error: unknown) => {
        const detail = `${stderrTail}${stderrRemainder}`
          .split(/\r\n|\n|\r/)
          .map((line) => line.trim())
          .filter(Boolean)
          .pop();
        throw new Error(detail || errorMessage(error), { cause: error });
      },
    );

    return {
      promise,
      cancel: () => {
        if (child.exitCode !== null) return false;
        return child.kill("SIGTERM");
      },
    };
  }
}
