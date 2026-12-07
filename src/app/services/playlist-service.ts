import ytDlpExec from "yt-dlp-exec";
import type {
  AnalyzedFormat,
  AnalyzedVideo,
  PlaylistAnalysis,
} from "../../shared/types";

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
]);
const THUMBNAIL_HOSTS = new Set(["yt3.ggpht.com", "yt3.googleusercontent.com"]);
const RESTRICTED_AVAILABILITIES = new Set([
  "private",
  "unavailable",
  "needs_auth",
  "premium_only",
  "subscriber_only",
]);

export interface MetadataExtractFlags {
  dumpSingleJson: true;
  skipDownload: true;
  noWarnings: true;
  ignoreErrors: true;
  playlistEnd: 50;
}

export type MetadataExtractor = (
  url: string,
  flags: MetadataExtractFlags,
) => Promise<unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

function positiveInteger(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0
    ? value
    : null;
}

function thumbnailUrl(value: unknown): string | null {
  const thumbnail = stringValue(value);
  if (!thumbnail) return null;

  try {
    const url = new URL(thumbnail);
    const isAllowedHost =
      url.hostname === "i.ytimg.com" ||
      url.hostname.endsWith(".ytimg.com") ||
      THUMBNAIL_HOSTS.has(url.hostname);

    return url.protocol === "https:" &&
      isAllowedHost &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function getThumbnail(record: Record<string, unknown>): string | null {
  const directThumbnail = thumbnailUrl(record.thumbnail);
  if (directThumbnail) return directThumbnail;

  if (!Array.isArray(record.thumbnails)) return null;
  for (const candidate of [...record.thumbnails].reverse()) {
    if (!isRecord(candidate)) continue;
    const thumbnail = thumbnailUrl(candidate.url);
    if (thumbnail) return thumbnail;
  }

  return null;
}

function normalizeFormat(value: unknown): AnalyzedFormat | null {
  if (!isRecord(value)) return null;

  const height = numberValue(value.height);
  return {
    formatId: stringValue(value.format_id),
    ext: stringValue(value.ext),
    resolution:
      stringValue(value.resolution) ?? (height === null ? null : `${height}p`),
    width: numberValue(value.width),
    height,
    videoCodec: stringValue(value.vcodec),
    audioCodec: stringValue(value.acodec),
    audioBitrate: numberValue(value.abr),
    totalBitrate: numberValue(value.tbr),
    filesize: numberValue(value.filesize),
    filesizeApprox: numberValue(value.filesize_approx),
  };
}

function normalizeVideo(
  value: unknown,
  index: number,
  isPlaylist: boolean,
): AnalyzedVideo {
  if (!isRecord(value)) {
    return {
      id: null,
      channelId: null,
      channelTitle: null,
      title: null,
      thumbnail: null,
      duration: null,
      playlistIndex: isPlaylist ? index + 1 : null,
      formats: [],
      unavailable: true,
      unavailableReason: "This video is private or unavailable.",
    };
  }

  const id = stringValue(value.id);
  const availability = stringValue(value.availability);
  const unavailable =
    !id ||
    (availability !== null && RESTRICTED_AVAILABILITIES.has(availability));
  const formats = Array.isArray(value.formats)
    ? value.formats
        .map(normalizeFormat)
        .filter((format): format is AnalyzedFormat => format !== null)
    : [];

  return {
    id,
    channelId: stringValue(value.channel_id) ?? stringValue(value.channelId),
    channelTitle:
      stringValue(value.channel) ??
      stringValue(value.uploader) ??
      stringValue(value.channel_name),
    title: stringValue(value.title),
    thumbnail: getThumbnail(value),
    duration: numberValue(value.duration),
    playlistIndex:
      positiveInteger(value.playlist_index) ?? (isPlaylist ? index + 1 : null),
    formats,
    unavailable,
    unavailableReason: unavailable
      ? "This video is private or unavailable."
      : null,
  };
}

export function validateYouTubeUrl(input: unknown): string {
  if (typeof input !== "string" || input.length > 2048) {
    throw new TypeError("Enter a valid HTTPS YouTube video or playlist URL.");
  }

  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new TypeError("Enter a valid HTTPS YouTube video or playlist URL.");
  }

  if (
    url.protocol !== "https:" ||
    !YOUTUBE_HOSTS.has(url.hostname) ||
    url.port ||
    url.username ||
    url.password
  ) {
    throw new TypeError("Enter a valid HTTPS YouTube video or playlist URL.");
  }

  const hasVideoId =
    Boolean(url.searchParams.get("v")?.trim()) ||
    (url.hostname === "youtu.be" &&
      url.pathname.split("/").filter(Boolean).length > 0) ||
    /^\/(?:shorts|embed|live)\/[^/]+/.test(url.pathname);
  const hasPlaylistId = Boolean(url.searchParams.get("list")?.trim());
  if (!hasVideoId && !hasPlaylistId) {
    throw new TypeError("Enter a valid HTTPS YouTube video or playlist URL.");
  }

  return url.href;
}

export function normalizePlaylistMetadata(metadata: unknown): PlaylistAnalysis {
  if (!isRecord(metadata)) {
    throw new Error("yt-dlp returned invalid video metadata.");
  }

  const entries = Array.isArray(metadata.entries) ? metadata.entries : null;
  const isPlaylist = entries !== null || metadata._type === "playlist";
  const rawVideos = entries ?? (stringValue(metadata.id) ? [metadata] : []);
  if (!isPlaylist && rawVideos.length === 0) {
    throw new Error("yt-dlp returned no video metadata.");
  }

  const videos = rawVideos.map((video, index) =>
    normalizeVideo(video, index, isPlaylist),
  );
  return {
    title: stringValue(metadata.title) ?? videos[0]?.title ?? null,
    thumbnail: getThumbnail(metadata) ?? videos[0]?.thumbnail ?? null,
    isPlaylist,
    videoCount: videos.length,
    videos,
  };
}

export function filterAuthorizedVideos(
  analysis: PlaylistAnalysis,
): PlaylistAnalysis {
  const videos = analysis.videos.filter(
    (video) =>
      !video.unavailable &&
      video.id !== null &&
      video.channelId !== null
  );
  return { ...analysis, videos, videoCount: videos.length };
}

export async function analyzeYouTubeUrl(
  input: unknown,
  extractMetadata: MetadataExtractor = ytDlpExec,
): Promise<PlaylistAnalysis> {
  const url = validateYouTubeUrl(input);
  let metadata: unknown;

  try {
    metadata = await extractMetadata(url, {
      dumpSingleJson: true,
      skipDownload: true,
      noWarnings: true,
      ignoreErrors: true,
      playlistEnd: 50,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Could not analyze this YouTube URL. It may be private, unavailable, or temporarily unreachable. ${detail}`,
      { cause: error },
    );
  }

  return normalizePlaylistMetadata(metadata);
}
