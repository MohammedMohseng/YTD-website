import { execFile } from "node:child_process";
import type { FFmpegStatus } from "../../shared/types";

type VersionCommand = () => Promise<string>;

function runVersionCommand(): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      "ffmpeg",
      ["-version"],
      {
        encoding: "utf8",
        maxBuffer: 16 * 1024,
        timeout: 5000,
        windowsHide: true,
      },
      (error, stdout) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(stdout);
      },
    );
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class FFmpegService {
  private readonly versionCommand: VersionCommand;

  constructor(versionCommand: VersionCommand = runVersionCommand) {
    this.versionCommand = versionCommand;
  }

  async detect(): Promise<FFmpegStatus> {
    let output: string;
    try {
      output = await this.versionCommand();
    } catch (error) {
      if (isRecord(error) && error.code === "ENOENT") {
        return { available: false, version: null };
      }
      throw new Error(`Could not detect FFmpeg: ${errorMessage(error)}`, {
        cause: error,
      });
    }

    const version = /^ffmpeg version\s+(\S+)/m.exec(output)?.[1];
    if (!version)
      throw new Error("FFmpeg returned unrecognized version information.");
    return { available: true, version };
  }
}
