import { z } from "zod";
import {
  analyzeYouTubeUrl,
  filterAuthorizedVideos,
} from "./playlist-service";
import { VideoDownloadError } from "./video-download-errors";
import type {
  AnalyzedFormat,
  AnalyzedVideo,
  GlobalQuality,
  PlaylistAnalysis,
  VideoDownloadOption,
} from "../../shared/types";

export const analyzeVideoRequestSchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

export const startVideoDownloadSchema = z.object({
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  optionId: z.string().trim().min(1).max(200),
});

function isVideoFormat(format: AnalyzedFormat): boolean {
  return Boolean(format.formatId && format.videoCodec && format.videoCodec !== "none");
}

function isAudioFormat(format: AnalyzedFormat): boolean {
  return Boolean(format.formatId && format.audioCodec && format.audioCodec !== "none");
}

function compareQuality(left: AnalyzedFormat, right: AnalyzedFormat): number {
  return (
    (right.height ?? 0) - (left.height ?? 0) ||
    (right.totalBitrate ?? 0) - (left.totalBitrate ?? 0)
  );
}

function bestAudioFormat(formats: AnalyzedFormat[]): AnalyzedFormat | undefined {
  return formats
    .filter((format) => format.videoCodec === "none" && isAudioFormat(format))
    .sort(
      (left, right) =>
        (right.audioBitrate ?? right.totalBitrate ?? 0) -
        (left.audioBitrate ?? left.totalBitrate ?? 0),
    )[0];
}

function estimatedBytes(formats: AnalyzedFormat[]): number | null {
  const sizes = formats.map((format) => format.filesize ?? format.filesizeApprox);
  if (sizes.some((size) => size === null)) return null;
  return sizes.reduce<number>((total, size) => total + (size ?? 0), 0);
}

function makeOption(
  formats: AnalyzedFormat[],
  quality: GlobalQuality,
  label: string,
): VideoDownloadOption | null {
  const formatIds = formats.flatMap((format) =>
    format.formatId ? [format.formatId] : [],
  );
  if (formatIds.length === 0 || formatIds.length > 2) return null;
  return {
    id: `${quality}:${formatIds.join("+")}`,
    label,
    formatIds,
    quality,
    estimatedBytes: estimatedBytes(formats),
  };
}

export function getVideoDownloadOptions(
  video: AnalyzedVideo,
  ffmpegAvailable: boolean,
): VideoDownloadOption[] {
  const options: VideoDownloadOption[] = [];
  const videoFormats = video.formats
    .filter((format) => isVideoFormat(format) && format.height !== null)
    .sort(compareQuality);

  for (const maximumHeight of [2160, 1080, 720]) {
    const candidate = videoFormats.find(
      (format) => (format.height ?? 0) <= maximumHeight,
    );
    if (!candidate) continue;

    let formats = [candidate];
    if (candidate.audioCodec === "none") {
      if (!ffmpegAvailable) continue;
      const audio = bestAudioFormat(video.formats);
      if (!audio) continue;
      formats = [candidate, audio];
    } else if (candidate.audioCodec === null) continue;

    const option = makeOption(
      formats,
      "best",
      `${candidate.height}p ${candidate.ext?.toUpperCase() ?? "Video"}`,
    );
    if (option && !options.some((existing) => existing.id === option.id)) {
      options.push(option);
    }
  }

  if (ffmpegAvailable) {
    const audio = bestAudioFormat(video.formats);
    if (audio) {
      const option = makeOption([audio], "besteaudio", "Audio only · MP3");
      if (option && !options.some((existing) => existing.id === option.id)) {
        options.push(option);
      }
    }
  }

  return options;
}


export async function analyzeAuthorizedYouTubeUrl(
  input: unknown,
): Promise<PlaylistAnalysis> {
  const parsed = analyzeVideoRequestSchema.safeParse({ url: input });
  if (!parsed.success) {
    throw new VideoDownloadError(400, "Enter a valid YouTube video or playlist URL.");
  }
  const analysis = await analyzeYouTubeUrl(parsed.data.url);
  return filterAuthorizedVideos(analysis);
}

export async function findAuthorizedVideo(
  videoId: string,
): Promise<AnalyzedVideo & { id: string; channelId: string }> {
  const analysis = await analyzeAuthorizedYouTubeUrl(
    `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
  );
  const video = analysis.videos.find((candidate) => candidate.id === videoId);
  if (!video?.id || !video.channelId) {
    throw new VideoDownloadError(
      403,
      "This video is not available from an authorized channel.",
      "CHANNEL_NOT_ALLOWED",
    );
  }
  return { ...video, id: video.id, channelId: video.channelId };
}
