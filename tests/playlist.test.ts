import { describe, expect, it, vi } from "vitest";
import {
  analyzeYouTubeUrl,
  filterAuthorizedVideos,
  getAllowedYouTubeChannelIds,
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

  it("parses and deduplicates configured channel IDs", () => {
    const channelA = `UC${"A".repeat(22)}`;
    const channelB = `UC${"b".repeat(22)}`;
    expect(
      getAllowedYouTubeChannelIds(` ${channelA},invalid,${channelA},${channelB} `),
    ).toEqual([channelA, channelB]);
    expect(getAllowedYouTubeChannelIds("")).toEqual([]);
  });

  it("only returns available videos from explicitly allowed channels", () => {
    const allowedChannel = `UC${"A".repeat(22)}`;
    const analysis = normalizePlaylistMetadata({
      _type: "playlist",
      entries: [
        { id: "video000001", channel_id: allowedChannel, availability: "public" },
        { id: "video000002", channel_id: `UC${"B".repeat(22)}`, availability: "public" },
        { id: "video000003", channel_id: allowedChannel, availability: "private" },
        { id: "video000004", availability: "public" },
      ],
    });

    expect(filterAuthorizedVideos(analysis, [allowedChannel])).toMatchObject({
      videoCount: 1,
      videos: [{ id: "video000001", channelId: allowedChannel }],
    });
    expect(filterAuthorizedVideos(analysis, [])).toMatchObject({
      videoCount: 0,
      videos: [],
    });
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
