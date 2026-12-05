import type { Metadata } from "next";
import { AdminDashboard } from "@/src/components/admin-pages";
import { prisma } from "@/src/lib/prisma";

export const metadata: Metadata = { title: "System overview" };

export default async function AdminHomePage() {
  const [applicationCount, activePlatformCount] = await Promise.all([
    prisma.application.count(),
    prisma.platform.count({ where: { isActive: true } }),
  ]);
  return (
    <AdminDashboard
      applicationCount={applicationCount}
      activePlatformCount={activePlatformCount}
    />
  );
}
