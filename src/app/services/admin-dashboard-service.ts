import {
  ApplicationStatus,
  PaymentStatus,
  ServiceUsageStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { getRecentAdminAuditLogs } from "./admin-audit-service";

export async function getAdminDashboardSummary() {
  const now = new Date();
  const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [
    totalUsers,
    newUsersLastWeek,
    applicationCount,
    publishedApplications,
    activePlatformCount,
    points,
    pendingPayments,
    activeServices,
    completedJobsThisMonth,
    approvedPaymentsThisMonth,
    recentActivity,
  ] = await Promise.all([
    prisma.user.count({ where: { role: UserRole.USER } }),
    prisma.user.count({
      where: { role: UserRole.USER, createdAt: { gte: weekStart } },
    }),
    prisma.application.count(),
    prisma.application.count({ where: { status: ApplicationStatus.PUBLISHED } }),
    prisma.platform.count({ where: { isActive: true } }),
    prisma.user.aggregate({ _sum: { creditBalance: true } }),
    prisma.payment.count({ where: { status: PaymentStatus.PENDING } }),
    prisma.service.count({ where: { isActive: true } }),
    prisma.serviceUsage.count({
      where: {
        status: ServiceUsageStatus.COMPLETED,
        finishedAt: { gte: monthStart },
      },
    }),
    prisma.payment.count({
      where: {
        status: PaymentStatus.APPROVED,
        reviewedAt: { gte: monthStart },
      },
    }),
    getRecentAdminAuditLogs(),
  ]);

  return {
    totalUsers,
    newUsersLastWeek,
    applicationCount,
    publishedApplications,
    activePlatformCount,
    circulatingCredits: (points._sum.creditBalance ?? 0n).toString(),
    pendingPayments,
    activeServices,
    completedJobsThisMonth,
    approvedPaymentsThisMonth,
    recentActivity,
  };
}
