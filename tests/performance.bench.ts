import { test } from "vitest";
import { normalizePlaylistMetadata } from "../src/app/services/playlist-service";
import {
  DownloadProgressTracker,
  parseYtDlpProgressLine,
} from "../src/app/services/progress-service";
import { TaskManager } from "../src/app/services/task-manager";
import type { DownloadRequest } from "../src/shared/types";

const ProgressTracker = DownloadProgressTracker;
const parseProgress = parseYtDlpProgressLine;
const playlistFixture = {
  _type: "playlist",
  title: "Benchmark playlist",
  entries: Array.from({ length: 50 }, (_, index) => ({
    id: `video-${index}`,
    title: `Video ${index}`,
    channel_id: "UC1234567890123456789012",
    formats: Array.from({ length: 10 }, (_, formatIndex) => ({
      format_id: `${index}-${formatIndex}`,
      ext: "mp4",
      height: 720 + formatIndex,
      vcodec: "avc1",
      acodec: formatIndex % 2 === 0 ? "mp4a" : "none",
      filesize: 1024 * (formatIndex + 1),
    })),
  })),
};

const request: DownloadRequest = {
  videoId: "dQw4w9WgXcQ",
  title: "Performance fixture",
  formatIds: ["18"],
  quality: "best",
};
const taskManager = new TaskManager();
for (let index = 0; index < 1000; index += 1) {
  taskManager.create({ ...request, title: `Task ${index}` }, "/downloads");
}

test("download processing performance", async ({ bench }) => {
  await bench("parse yt-dlp progress output", () => {
    parseProgress(
      "[download]  42.5% of 10.00MiB at 2.50MiB/s ETA 00:01:30",
    );
  }).run();

  await bench("normalize a 50-video playlist with 500 formats", () => {
    normalizePlaylistMetadata(playlistFixture);
  }).run();

  await bench("list 1,000 queued tasks", () => {
    taskManager.list();
  }).run();

  await bench("update weighted progress for a two-stage download", () => {
    const tracker = new ProgressTracker(2, [100, 300]);
    tracker.update({
      progressPercent: 42.5,
      totalBytes: 10 * 1024 * 1024,
      speedBytesPerSecond: 2.5 * 1024 * 1024,
      etaSeconds: 90,
    });
  }).run();
});
