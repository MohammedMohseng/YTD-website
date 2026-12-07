export class VideoDownloadError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = "VIDEO_DOWNLOAD_ERROR",
  ) {
    super(message);
    this.name = "VideoDownloadError";
  }
}
