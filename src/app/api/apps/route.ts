import { PlatformCode } from "@prisma/client";
import { z } from "zod";
import {
  ApplicationError,
  listPublishedApplications,
} from "@/src/lib/applications";
import { applicationRouteErrorResponse } from "@/src/lib/applications-http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const category = url.searchParams.get("category") ?? undefined;
    const search = url.searchParams.get("q")?.trim() || undefined;
    const platformValue = url.searchParams.get("platform");
    const parsedPlatform = platformValue
      ? z.nativeEnum(PlatformCode).safeParse(platformValue.toUpperCase())
      : null;
    if (parsedPlatform && !parsedPlatform.success) {
      throw new ApplicationError(400, "Choose a supported platform.");
    }
    if (category && category.length > 120) {
      throw new ApplicationError(400, "Category filter is too long.");
    }
    if (search && search.length > 100) {
      throw new ApplicationError(400, "Search text is too long.");
    }

    const applications = await listPublishedApplications({
      category,
      platform: parsedPlatform?.data,
      search,
      take: 48,
    });
    return Response.json({ applications });
  } catch (error) {
    return applicationRouteErrorResponse(error);
  }
}
