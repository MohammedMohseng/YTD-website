export type DownloadTaskStatus =
  | "queued"
  | "downloading"
  | "paused"
  | "completed"
  | "failed"
  | "cancelled";

export type GlobalQuality = "best" | "worstaudio" | "worst" | "besteaudio";

export const QUALITY_OPTIONS: ReadonlyArray<{ value: GlobalQuality; label: string }> = [
  { value: "best", label: "Best quality" },
  { value: "besteaudio", label: "Best audio" },
  { value: "worst", label: "Smallest file" },
  { value: "worstaudio", label: "Audio only" },
];

export const DOWNLOAD_INTERRUPTED_ERROR =
  "The download was interrupted because the application closed.";

export interface DownloadRequest {
  videoId: string;
  title: string;
  formatIds: string[];
  formatBytes?: Array<number | null>;
  quality: GlobalQuality;
  taskId?: string;
  ownerId?: string | null;
}

export interface DownloadTask extends DownloadRequest {
  id: string;
  ownerId?: string | null;
  status: DownloadTaskStatus;
  progressPercent: number;
  totalBytes: number | null;
  speedBytesPerSecond: number | null;
  etaSeconds: number | null;
  error: string | null;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
}

export interface DownloadQueueSettings {
  mode: "sequential" | "parallel";
  maxConcurrent: number;
}

export interface DownloadDirectoryState {
  path: string;
  isDefault: boolean;
}

export interface FFmpegStatus {
  available: boolean;
  version: string | null;
}

export interface AnalyzedFormat {
  formatId: string | null;
  ext: string | null;
  resolution: string | null;
  width: number | null;
  height: number | null;
  videoCodec: string | null;
  audioCodec: string | null;
  audioBitrate: number | null;
  totalBitrate: number | null;
  filesize: number | null;
  filesizeApprox: number | null;
}

export interface AnalyzedVideo {
  id: string | null;
  channelId: string | null;
  channelTitle: string | null;
  title: string | null;
  thumbnail: string | null;
  duration: number | null;
  playlistIndex: number | null;
  formats: AnalyzedFormat[];
  unavailable: boolean;
  unavailableReason: string | null;
}

export interface PlaylistAnalysis {
  title: string | null;
  thumbnail: string | null;
  isPlaylist: boolean;
  videoCount: number;
  videos: AnalyzedVideo[];
}

export interface VideoDownloadOption {
  id: string;
  label: string;
  formatIds: string[];
  quality: GlobalQuality;
  estimatedBytes: number | null;
}
