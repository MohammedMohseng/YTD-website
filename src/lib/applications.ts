import { randomBytes } from "node:crypto";
import {
  ApplicationStatus,
  PlatformCode,
  ReleaseStatus,
  Prisma,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import type {
  AdminApplication,
  PublicApplication,
  PublicApplicationCard,
} from "@/src/shared/applications";

const storageKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9._/-]+$/)
  .refine(
    (value) =>
      !value.startsWith("/") &&
      !value.split("/").some((part) => part === "." || part === ".."),
    "Use a relative storage key without dot segments.",
  );

const applicationFields = {
  name: z.string().trim().min(2).max(160),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(180)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  summary: z.string().trim().min(2).max(280),
  description: z.string().trim().min(2).max(20_000),
  developer: z.string().trim().min(2).max(160),
  iconKey: storageKeySchema.nullable().optional(),
  category: z.string().trim().min(1).max(100).nullable().optional(),
  featured: z.boolean().optional(),
  status: z.nativeEnum(ApplicationStatus).optional(),
};

export const createApplicationSchema = z.object(applicationFields);
export const updateApplicationSchema = z
  .object({
    name: applicationFields.name.optional(),
    slug: applicationFields.slug,
    summary: applicationFields.summary.optional(),
    description: applicationFields.description.optional(),
    developer: applicationFields.developer.optional(),
    iconKey: applicationFields.iconKey,
    category: applicationFields.category,
    featured: applicationFields.featured,
    status: applicationFields.status,
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "Provide at least one field to update.",
  });

export const createScreenshotSchema = z.object({
  storageKey: storageKeySchema,
  altText: z.string().trim().max(240).nullable().optional(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
});

export const createReleaseSchema = z.object({
  platformCode: z.nativeEnum(PlatformCode),
  version: z.string().trim().min(1).max(60),
  releaseNotes: z.string().trim().max(20_000).nullable().optional(),
  fileKey: storageKeySchema,
  fileSizeBytes: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  checksumSha256: z.string().trim().regex(/^[a-fA-F0-9]{64}$/),
  minimumRequirements: z.string().trim().max(500).nullable().optional(),
  status: z.nativeEnum(ReleaseStatus).optional(),
});

export const updateReleaseSchema = z
  .object({
    platformCode: z.nativeEnum(PlatformCode).optional(),
    version: z.string().trim().min(1).max(60).optional(),
    releaseNotes: z.string().trim().max(20_000).nullable().optional(),
    fileKey: storageKeySchema.optional(),
    fileSizeBytes: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
    checksumSha256: z.string().trim().regex(/^[a-fA-F0-9]{64}$/).optional(),
    minimumRequirements: z.string().trim().max(500).nullable().optional(),
    status: z.nativeEnum(ReleaseStatus).optional(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "Provide at least one field to update.",
  });

export class ApplicationError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApplicationError";
    this.status = status;
  }
}

function slugFromName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 170);
  return slug || `application-${randomBytes(5).toString("hex")}`;
}

function assetBaseUrl(environmentName: "PUBLIC_ASSET_BASE_URL" | "PUBLIC_RELEASE_BASE_URL"): URL | null {
  const value = process.env[environmentName];
  if (!value) return null;

  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" &&
      !(process.env.NODE_ENV !== "production" && url.protocol === "http:")
    ) {
      return null;
    }
    if (url.username || url.password || url.search || url.hash) return null;
    url.pathname = `${url.pathname.replace(/\/+$/, "")}/`;
    return url;
  } catch {
    return null;
  }
}

export function publicAssetUrl(storageKey: string | null): string | null {
  if (!storageKey || !storageKeySchema.safeParse(storageKey).success) return null;
  const baseUrl = assetBaseUrl("PUBLIC_ASSET_BASE_URL");
  if (!baseUrl) return null;
  return new URL(storageKey.split("/").map(encodeURIComponent).join("/"), baseUrl).toString();
}

export function publicReleaseUrl(fileKey: string): string | null {
  if (!storageKeySchema.safeParse(fileKey).success) return null;
  const baseUrl = assetBaseUrl("PUBLIC_RELEASE_BASE_URL");
  if (!baseUrl) return null;
  return new URL(fileKey.split("/").map(encodeURIComponent).join("/"), baseUrl).toString();
}

function categorySlug(name: string): string {
  return slugFromName(name).slice(0, 120);
}

async function findOrCreateCategory(
  tx: Prisma.TransactionClient,
  categoryName: string | null | undefined,
) {
  if (categoryName === undefined) return undefined;
  if (categoryName === null) return null;
  const slug = categorySlug(categoryName);
  return tx.applicationCategory.upsert({
    where: { slug },
    update: { name: categoryName },
    create: { name: categoryName, slug },
    select: { id: true },
  });
}

export function applicationErrorResponse(error: unknown): Response {
  if (error instanceof ApplicationError) {
    const code =
      error.status === 403
        ? "FORBIDDEN"
        : error.status === 404
          ? "NOT_FOUND"
          : error.status === 409
            ? "CONFLICT"
            : error.status === 503
              ? "SERVICE_UNAVAILABLE"
              : "VALIDATION_ERROR";
    return Response.json(
      { error: { code, message: error.message } },
      { status: error.status },
    );
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return Response.json(
        { error: { code: "CONFLICT", message: "That application slug or release already exists." } },
        { status: 409 },
      );
    }
    if (error.code === "P2025") {
      return Response.json(
        { error: { code: "NOT_FOUND", message: "The requested catalog record was not found." } },
        { status: 404 },
      );
    }
  }

  console.error("Application API request failed.", error);
  return Response.json(
    { error: { code: "INTERNAL_ERROR", message: "The request could not be completed." } },
    { status: 500 },
  );
}

export async function listPublishedApplications(filters: {
  category?: string;
  platform?: PlatformCode;
  search?: string;
  take?: number;
} = {}): Promise<PublicApplicationCard[]> {
  const releasesWhere = {
    status: ReleaseStatus.AVAILABLE,
    releasedAt: { not: null, lte: new Date() },
    ...(filters.platform ? { platform: { code: filters.platform } } : {}),
  };
  const applications = await prisma.application.findMany({
    where: {
      status: ApplicationStatus.PUBLISHED,
      ...(filters.category ? { category: { slug: filters.category } } : {}),
      ...(filters.search
        ? {
            OR: [
              { name: { contains: filters.search, mode: "insensitive" } },
              { summary: { contains: filters.search, mode: "insensitive" } },
              { developer: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(filters.platform ? { releases: { some: releasesWhere } } : {}),
    },
    orderBy: [{ featured: "desc" }, { updatedAt: "desc" }],
    take: filters.take ?? 24,
    include: {
      category: { select: { name: true, slug: true } },
      releases: { where: releasesWhere, include: { platform: true }, orderBy: { releasedAt: "desc" } },
    },
  });

  return applications.map((application) => ({
    id: application.id,
    slug: application.slug,
    name: application.name,
    summary: application.summary,
    developer: application.developer,
    iconUrl: publicAssetUrl(application.iconKey),
    featured: application.featured,
    category: application.category,
    platforms: [...new Set(application.releases.map((release) => release.platform.name))],
    latestVersion: application.releases[0]?.version ?? null,
    releasedPlatforms: new Set(application.releases.map((release) => release.platform.code)).size,
  }));
}

export async function getPublishedApplication(slug: string): Promise<PublicApplication | null> {
  const application = await prisma.application.findFirst({
    where: { slug, status: ApplicationStatus.PUBLISHED },
    include: {
      category: { select: { name: true, slug: true } },
      screenshots: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      releases: {
        where: {
          status: ReleaseStatus.AVAILABLE,
          releasedAt: { not: null, lte: new Date() },
        },
        include: { platform: { select: { code: true, name: true } } },
        orderBy: { releasedAt: "desc" },
      },
    },
  });
  if (!application) return null;

  const related = await prisma.application.findMany({
    where: {
      id: { not: application.id },
      status: ApplicationStatus.PUBLISHED,
      ...(application.categoryId ? { categoryId: application.categoryId } : {}),
    },
    orderBy: [{ featured: "desc" }, { updatedAt: "desc" }],
    take: 3,
    include: {
      category: { select: { name: true, slug: true } },
      releases: {
        where: {
          status: ReleaseStatus.AVAILABLE,
          releasedAt: { not: null, lte: new Date() },
        },
        include: { platform: { select: { code: true, name: true } } },
        orderBy: { releasedAt: "desc" },
      },
    },
  });
  const relatedCards: PublicApplicationCard[] = related.map((item) => ({
    id: item.id,
    slug: item.slug,
    name: item.name,
    summary: item.summary,
    developer: item.developer,
    iconUrl: publicAssetUrl(item.iconKey),
    featured: item.featured,
    category: item.category,
    platforms: [...new Set(item.releases.map((release) => release.platform.name))],
    latestVersion: item.releases[0]?.version ?? null,
    releasedPlatforms: new Set(item.releases.map((release) => release.platform.code)).size,
  }));

  return {
    id: application.id,
    slug: application.slug,
    name: application.name,
    summary: application.summary,
    developer: application.developer,
    iconUrl: publicAssetUrl(application.iconKey),
    featured: application.featured,
    category: application.category,
    platforms: [...new Set(application.releases.map((release) => release.platform.name))],
    latestVersion: application.releases[0]?.version ?? null,
    releasedPlatforms: new Set(application.releases.map((release) => release.platform.code)).size,
    description: application.description,
    screenshots: application.screenshots.map((screenshot) => ({
      id: screenshot.id,
      url: publicAssetUrl(screenshot.storageKey),
      altText: screenshot.altText,
    })),
    releases: application.releases.map((release) => ({
      id: release.id,
      version: release.version,
      platform: release.platform,
      releaseNotes: release.releaseNotes,
      fileSizeBytes: release.fileSizeBytes.toString(),
      checksumSha256: release.checksumSha256,
      minimumRequirements: release.minimumRequirements,
      downloadUrl: publicReleaseUrl(release.fileKey),
      releasedAt: release.releasedAt!.toISOString(),
    })),
    related: relatedCards,
  };
}

export async function listAdminApplications(): Promise<AdminApplication[]> {
  const records = await prisma.application.findMany({
    orderBy: [{ updatedAt: "desc" }],
    include: {
      category: { select: { id: true, name: true, slug: true } },
      screenshots: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
      releases: {
        include: { platform: { select: { code: true, name: true } } },
        orderBy: [{ createdAt: "desc" }],
      },
    },
  });

  return records.map((application) => ({
    id: application.id,
    name: application.name,
    slug: application.slug,
    summary: application.summary,
    description: application.description,
    iconKey: application.iconKey,
    developer: application.developer,
    status: application.status,
    featured: application.featured,
    category: application.category,
    screenshots: application.screenshots.map(({ id, storageKey, altText, sortOrder }) => ({
      id,
      storageKey,
      altText,
      sortOrder,
    })),
    releases: application.releases.map((release) => ({
      id: release.id,
      version: release.version,
      status: release.status,
      fileKey: release.fileKey,
      fileSizeBytes: release.fileSizeBytes.toString(),
      checksumSha256: release.checksumSha256,
      platform: release.platform,
      releasedAt: release.releasedAt?.toISOString() ?? null,
    })),
  }));
}

export async function getApplicationAdminOptions() {
  const [categories, platforms] = await Promise.all([
    prisma.applicationCategory.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true },
    }),
    prisma.platform.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { code: true, name: true },
    }),
  ]);
  return { categories, platforms };
}

export async function createApplication(input: unknown): Promise<void> {
  const parsed = createApplicationSchema.safeParse(input);
  if (!parsed.success) throw new ApplicationError(400, "Check the application details and try again.");
  const data = parsed.data;
  await prisma.$transaction(async (tx) => {
    const category = await findOrCreateCategory(tx, data.category);
    await tx.application.create({
      data: {
        name: data.name,
        slug: data.slug ?? slugFromName(data.name),
        summary: data.summary,
        description: data.description,
        developer: data.developer,
        iconKey: data.iconKey ?? null,
        featured: data.featured ?? false,
        status: data.status ?? ApplicationStatus.DRAFT,
        ...(category ? { category: { connect: category } } : {}),
      },
      select: { id: true },
    });
  });
}

export async function updateApplication(id: string, input: unknown): Promise<void> {
  const parsed = updateApplicationSchema.safeParse(input);
  if (!parsed.success) throw new ApplicationError(400, "Provide valid application fields to update.");
  const data = parsed.data;
  await prisma.$transaction(async (tx) => {
    const category = await findOrCreateCategory(tx, data.category);
    await tx.application.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.slug !== undefined ? { slug: data.slug } : {}),
        ...(data.summary !== undefined ? { summary: data.summary } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.developer !== undefined ? { developer: data.developer } : {}),
        ...(data.iconKey !== undefined ? { iconKey: data.iconKey } : {}),
        ...(data.featured !== undefined ? { featured: data.featured } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(category !== undefined ? { category: category ? { connect: category } : { disconnect: true } } : {}),
      },
      select: { id: true },
    });
  });
}

export async function archiveApplication(id: string): Promise<void> {
  await prisma.application.update({
    where: { id },
    data: { status: ApplicationStatus.ARCHIVED },
    select: { id: true },
  });
}

export async function createApplicationScreenshot(applicationId: string, input: unknown) {
  const parsed = createScreenshotSchema.safeParse(input);
  if (!parsed.success) throw new ApplicationError(400, "Provide a valid screenshot storage key.");
  return prisma.applicationScreenshot.create({
    data: { applicationId, ...parsed.data },
    select: { id: true, storageKey: true, altText: true, sortOrder: true },
  });
}

export async function deleteApplicationScreenshot(applicationId: string, screenshotId: string) {
  const result = await prisma.applicationScreenshot.deleteMany({
    where: { id: screenshotId, applicationId },
  });
  if (!result.count) throw new ApplicationError(404, "Screenshot not found.");
}

async function findActivePlatform(code: PlatformCode) {
  const platform = await prisma.platform.findUnique({ where: { code } });
  if (!platform?.isActive) throw new ApplicationError(400, "The selected platform is unavailable.");
  return platform;
}

export async function createApplicationRelease(applicationId: string, input: unknown) {
  const parsed = createReleaseSchema.safeParse(input);
  if (!parsed.success) throw new ApplicationError(400, "Provide valid release information.");
  const { platformCode, fileSizeBytes, ...data } = parsed.data;
  const platform = await findActivePlatform(platformCode);
  return prisma.applicationRelease.create({
    data: {
      applicationId,
      platformId: platform.id,
      ...data,
      fileSizeBytes: BigInt(fileSizeBytes),
      checksumSha256: data.checksumSha256.toLowerCase(),
      status: data.status ?? ReleaseStatus.DRAFT,
      releasedAt: data.status === ReleaseStatus.AVAILABLE ? new Date() : null,
    },
    select: { id: true },
  });
}

export async function updateApplicationRelease(
  applicationId: string,
  releaseId: string,
  input: unknown,
): Promise<void> {
  const parsed = updateReleaseSchema.safeParse(input);
  if (!parsed.success) throw new ApplicationError(400, "Provide valid release information to update.");
  const data = parsed.data;
  const platform = data.platformCode ? await findActivePlatform(data.platformCode) : null;
  const currentRelease = await prisma.applicationRelease.findFirst({
    where: { id: releaseId, applicationId },
    select: { releasedAt: true },
  });
  if (!currentRelease) throw new ApplicationError(404, "Release not found.");
  await prisma.applicationRelease.update({
    where: { id: releaseId },
    data: {
      ...(platform ? { platformId: platform.id } : {}),
      ...(data.version !== undefined ? { version: data.version } : {}),
      ...(data.releaseNotes !== undefined ? { releaseNotes: data.releaseNotes } : {}),
      ...(data.fileKey !== undefined ? { fileKey: data.fileKey } : {}),
      ...(data.fileSizeBytes !== undefined ? { fileSizeBytes: BigInt(data.fileSizeBytes) } : {}),
      ...(data.checksumSha256 !== undefined ? { checksumSha256: data.checksumSha256.toLowerCase() } : {}),
      ...(data.minimumRequirements !== undefined ? { minimumRequirements: data.minimumRequirements } : {}),
      ...(data.status !== undefined
        ? {
            status: data.status,
            releasedAt:
              data.status === ReleaseStatus.AVAILABLE
                ? (currentRelease.releasedAt ?? new Date())
                : data.status === ReleaseStatus.DRAFT
                  ? null
                  : currentRelease.releasedAt,
          }
        : {}),
    },
    select: { id: true },
  });
}

export async function disableApplicationRelease(applicationId: string, releaseId: string) {
  const result = await prisma.applicationRelease.updateMany({
    where: { id: releaseId, applicationId },
    data: { status: ReleaseStatus.DISABLED },
  });
  if (!result.count) throw new ApplicationError(404, "Release not found.");
}

export async function getPublicReleaseDownloadUrl(
  slug: string,
  releaseId: string,
): Promise<string> {
  const release = await prisma.applicationRelease.findFirst({
    where: {
      id: releaseId,
      application: { slug, status: ApplicationStatus.PUBLISHED },
      status: ReleaseStatus.AVAILABLE,
      releasedAt: { not: null, lte: new Date() },
    },
    select: { fileKey: true },
  });
  if (!release) throw new ApplicationError(404, "This release is not available.");

  const url = publicReleaseUrl(release.fileKey);
  if (!url) {
    throw new ApplicationError(503, "Software downloads are not configured yet.");
  }
  return url;
}

export function validApplicationId(id: string): boolean {
  return z.string().uuid().safeParse(id).success;
}
