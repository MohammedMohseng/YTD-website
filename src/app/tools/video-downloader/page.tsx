import type { Metadata } from "next";
import { ServiceWorkspace } from "@/src/components/service-workspace";

export const metadata: Metadata = { title: "Video Downloader" };

export default function VideoDownloaderPage() {
  return <ServiceWorkspace kind="video" />;
}
