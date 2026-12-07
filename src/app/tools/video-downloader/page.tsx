import type { Metadata } from "next";
import { VideoDownloaderWorkspace } from "@/src/components/video-downloader-workspace";

export const metadata: Metadata = { title: "Video Downloader" };

export default function VideoDownloaderPage() {
  return <VideoDownloaderWorkspace />;
}
