import { describe, expect, it, vi } from "vitest";
import {
  analyzeYouTubeUrl,
  normalizePlaylistMetadata,
  validateYouTubeUrl,
} from "../src/app/services/playlist-service";

describe("YouTube URL validation", () => {
  it("accepts valid video and playlist URLs", () => {
    expect(
      validateYouTubeUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toContain("dQw4w9WgXcQ");
    expect(validateYouTubeUrl("https://youtu.be/dQw4w9WgXcQ")).toContain(
      "youtu.be",
    );
  });

  it.each([
    "http://youtube.com/watch?v=dQw4w9WgXcQ",
    "https://example.com/watch?v=dQw4w9WgXcQ",
    "https://youtube.com/",
  ])("rejects unsafe or incomplete URL %s", (url) => {
    expect(() => validateYouTubeUrl(url)).toThrow();
  });
});

describe("playlist metadata", () => {
  it("normalizes private and unavailable entries", () => {
    const result = normalizePlaylistMetadata({
      _type: "playlist",
      title: "A playlist",
      entries: [
        { id: "video-1", title: "Public", availability: "public", formats: [] },
        { id: null, title: "Private", availability: "private", formats: [] },
      ],
    });

    expect(result.isPlaylist).toBe(true);
    expect(result.videoCount).toBe(2);
    expect(result.videos[1]?.unavailable).toBe(true);
  });

  it("rejects invalid metadata", () => {
    expect(() => normalizePlaylistMetadata(null)).toThrow(
      "invalid video metadata",
    );
  });

  it("passes validated metadata to the extractor", async () => {
    const extractor = vi.fn(async () => ({
      id: "dQw4w9WgXcQ",
      title: "Video",
      availability: "public",
      formats: [],
    }));

    await expect(
      analyzeYouTubeUrl(
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        extractor,
      ),
    ).resolves.toMatchObject({ isPlaylist: false, videoCount: 1 });
    expect(extractor).toHaveBeenCalledWith(
      expect.stringContaining("dQw4w9WgXcQ"),
      expect.objectContaining({ dumpSingleJson: true, skipDownload: true }),
    );
  });
});
