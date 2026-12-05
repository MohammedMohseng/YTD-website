import { AppCatalog } from "@/src/components/app-catalog";
import { listPublishedApplications } from "@/src/lib/applications";
import { prisma } from "@/src/lib/prisma";
import { PlatformCode } from "@prisma/client";
import { notFound } from "next/navigation";

export const metadata = { title: "Apps & software" };

export default async function AppsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; platform?: string }>;
}) {
  const filters = await searchParams;
  const platform = filters.platform?.toUpperCase();
  if (platform && !Object.values(PlatformCode).includes(platform as PlatformCode)) {
    notFound();
  }
  const [applications, categories] = await Promise.all([
    listPublishedApplications({
      category: filters.category,
      platform: platform as PlatformCode | undefined,
      search: filters.q,
      take: 48,
    }),
    prisma.applicationCategory.findMany({
      where: { applications: { some: { status: "PUBLISHED" } } },
      orderBy: { name: "asc" },
      select: { name: true, slug: true },
    }),
  ]);
  return (
    <AppCatalog
      applications={applications}
      categories={categories}
      filters={{
        q: filters.q ?? "",
        category: filters.category ?? "",
        platform: platform ?? "",
      }}
    />
  );
}
