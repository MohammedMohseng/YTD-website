import type { ApplicationStatus, PlatformCode, ReleaseStatus } from "@prisma/client";

export const APPLICATION_ASSET_UPLOAD_LIMIT_BYTES = 10 * 1024 * 1024;
export const APPLICATION_RELEASE_UPLOAD_LIMIT_BYTES = 1024 * 1024 * 1024;
export const APPLICATION_ASSET_CONTENT_TYPES = [
  "image/avif",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type PublicApplicationCard = {
  id: string;
  slug: string;
  name: string;
  summary: string;
  developer: string;
  iconUrl: string | null;
  featured: boolean;
  category: { name: string; slug: string } | null;
  platforms: string[];
  latestVersion: string | null;
  releasedPlatforms: number;
};

export type PublicApplication = PublicApplicationCard & {
  description: string;
  screenshots: Array<{ id: string; url: string | null; altText: string | null }>;
  releases: Array<{
    id: string;
    version: string;
    platform: { code: PlatformCode; name: string };
    releaseNotes: string | null;
    fileSizeBytes: string;
    checksumSha256: string;
    minimumRequirements: string | null;
    downloadUrl: string | null;
    releasedAt: string;
  }>;
  related: PublicApplicationCard[];
};

export type AdminApplication = {
  id: string;
  name: string;
  slug: string;
  summary: string;
  description: string;
  iconKey: string | null;
  developer: string;
  status: ApplicationStatus;
  featured: boolean;
  category: { id: string; name: string; slug: string } | null;
  screenshots: Array<{
    id: string;
    storageKey: string;
    altText: string | null;
    sortOrder: number;
  }>;
  releases: Array<{
    id: string;
    version: string;
    status: ReleaseStatus;
    fileKey: string;
    fileSizeBytes: string;
    checksumSha256: string;
    platform: { code: PlatformCode; name: string };
    releasedAt: string | null;
  }>;
};
