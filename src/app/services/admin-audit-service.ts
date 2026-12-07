import { prisma } from "@/src/lib/prisma";

const PAGE_SIZE = 50;

export async function listAdminAuditLogs({
  page,
  entityType,
  action,
}: {
  page: number;
  entityType: string;
  action: string;
}) {
  const where = {
    ...(entityType ? { entityType: { contains: entityType, mode: "insensitive" as const } } : {}),
    ...(action ? { action: { contains: action, mode: "insensitive" as const } } : {}),
  };
  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { actor: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
  ]);
  return {
    logs: logs.map((log) => ({
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      details: log.details,
      ipAddress: log.ipAddress,
      createdAt: log.createdAt,
      actorName: log.actor?.name ?? "Deleted account",
      actorEmail: log.actor?.email ?? "",
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function getRecentAdminAuditLogs(limit = 6) {
  const logs = await prisma.auditLog.findMany({
    include: { actor: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return logs.map((log) => ({
    id: log.id,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId,
    createdAt: log.createdAt.toISOString(),
    actorName: log.actor?.name ?? "Deleted account",
  }));
}
