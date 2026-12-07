import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizePlaylistMetadata } from "../src/app/services/playlist-service";
import {
  allowedYouTubeChannelIds,
  getVideoDownloadOptions,
} from "../src/app/services/video-download-service";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("YouTube channel allowlist", () => {
  it("fails closed when no channel IDs are configured", () => {
    vi.stubEnv("YOUTUBE_DOWNLOAD_ALLOWED_CHANNEL_IDS", "");
    expect(() => allowedYouTubeChannelIds()).toThrow(
      "YouTube downloads are not configured.",
    );
  });
});

describe("video download format options", () => {
  const analysis = normalizePlaylistMetadata({
    id: "video000001",
    title: "Test video",
    formats: [
      {
        format_id: "137",
        ext: "mp4",
        height: 1080,
        vcodec: "avc1",
        acodec: "none",
        filesize: 1000,
      },
      {
        format_id: "140",
        ext: "m4a",
        vcodec: "none",
        acodec: "mp4a",
        abr: 128,
        filesize: 100,
      },
      {
        format_id: "18",
        ext: "mp4",
        height: 720,
        vcodec: "avc1",
        acodec: "mp4a",
        filesize: 700,
      },
    ],
  });
  const video = analysis.videos[0];

  it("combines adaptive video with audio and offers MP3 when FFmpeg is available", () => {
    if (!video) throw new Error("Expected test video metadata.");

    expect(getVideoDownloadOptions(video, true)).toEqual([
      expect.objectContaining({
        id: "best:137+140",
        formatIds: ["137", "140"],
        estimatedBytes: 1100,
      }),
      expect.objectContaining({
        id: "best:18",
        formatIds: ["18"],
      }),
      expect.objectContaining({
        id: "besteaudio:140",
        quality: "besteaudio",
        formatIds: ["140"],
      }),
    ]);
  });

  it("only offers directly playable video formats without FFmpeg", () => {
    if (!video) throw new Error("Expected test video metadata.");

    expect(getVideoDownloadOptions(video, false)).toEqual([
      expect.objectContaining({ id: "best:18", formatIds: ["18"] }),
    ]);
  });
});
