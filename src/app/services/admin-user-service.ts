import {
  ReferralRewardStatus,
  UserRole,
  UserStatus,
  WalletTransactionType,
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { AdminError } from "./admin-errors";

const userStatusSchema = z.object({
  status: z.nativeEnum(UserStatus),
});

const walletAdjustmentSchema = z.object({
  amount: z.string().regex(/^-?[1-9]\d{0,14}$/),
  reason: z.string().trim().min(5).max(400),
});

type AdminActor = { id: string; ipAddress: string };
const PAGE_SIZE = 25;

export async function listAdminUsers({
  search,
  status,
  page,
}: {
  search: string;
  status: UserStatus | undefined;
  page: number;
}) {
  const where = {
    role: UserRole.USER,
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { email: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [users, total, registered, activeReferrers, referredSignups, rewards] =
    await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          creditBalance: true,
          createdAt: true,
          _count: { select: { referralsMade: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      prisma.user.count({ where }),
      prisma.user.count({ where: { role: UserRole.USER } }),
      prisma.user.count({
        where: {
          role: UserRole.USER,
          status: UserStatus.ACTIVE,
          referralsMade: { some: {} },
        },
      }),
      prisma.referral.count(),
      prisma.referralReward.aggregate({
        where: { status: ReferralRewardStatus.PAID },
        _sum: { credits: true },
      }),
    ]);

  return {
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      status: user.status,
      creditBalance: user.creditBalance.toString(),
      createdAt: user.createdAt,
      referrals: user._count.referralsMade,
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
    stats: {
      registered,
      activeReferrers,
      referredSignups,
      rewardsIssued: (rewards._sum.credits ?? 0n).toString(),
    },
  };
}

export async function updateAdminUserStatus(
  userId: string,
  actor: AdminActor,
  input: unknown,
) {
  const parsed = userStatusSchema.safeParse(input);
  if (!parsed.success) {
    throw new AdminError(400, "Choose a valid account status.", "BAD_REQUEST");
  }
  if (userId === actor.id) {
    throw new AdminError(409, "You cannot suspend your own account.", "CONFLICT");
  }

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, status: true },
    });
    if (!user || user.role !== UserRole.USER) {
      throw new AdminError(404, "User not found.", "NOT_FOUND");
    }
    if (user.status === parsed.data.status) return { id: user.id, status: user.status };

    await tx.user.update({
      where: { id: userId },
      data: { status: parsed.data.status },
    });
    if (parsed.data.status === UserStatus.SUSPENDED) {
      await tx.session.deleteMany({ where: { userId } });
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action:
          parsed.data.status === UserStatus.SUSPENDED
            ? "USER_SUSPENDED"
            : "USER_REACTIVATED",
        entityType: "User",
        entityId: userId,
        ipAddress: actor.ipAddress,
        details: { previousStatus: user.status, status: parsed.data.status },
      },
    });
    return { id: user.id, status: parsed.data.status };
  });
}

export async function adjustAdminUserWallet(
  userId: string,
  actor: AdminActor,
  input: unknown,
) {
  const parsed = walletAdjustmentSchema.safeParse(input);
  if (!parsed.success) {
    throw new AdminError(
      400,
      "Enter a non-zero point adjustment and a reason.",
      "BAD_REQUEST",
    );
  }
  const amount = BigInt(parsed.data.amount);
  const adjustmentId = randomUUID();

  return prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });
    if (!user || user.role !== UserRole.USER) {
      throw new AdminError(404, "User not found.", "NOT_FOUND");
    }

    const updated = await tx.user.updateMany({
      where: {
        id: userId,
        ...(amount < 0n ? { creditBalance: { gte: -amount } } : {}),
      },
      data:
        amount < 0n
          ? { creditBalance: { decrement: -amount } }
          : { creditBalance: { increment: amount } },
    });
    if (updated.count !== 1) {
      throw new AdminError(
        409,
        "The adjustment would make the user's balance negative.",
        "CONFLICT",
      );
    }

    await tx.walletTransaction.create({
      data: {
        id: adjustmentId,
        userId,
        amount,
        type: WalletTransactionType.ADMIN_ADJUSTMENT,
        referenceType: "ADMIN_ADJUSTMENT",
        referenceId: adjustmentId,
        idempotencyKey: `admin-adjustment:${adjustmentId}`,
        description: `Administrator adjustment: ${parsed.data.reason}`.slice(0, 500),
        metadata: { actorId: actor.id, reason: parsed.data.reason },
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "USER_WALLET_ADJUSTED",
        entityType: "User",
        entityId: userId,
        ipAddress: actor.ipAddress,
        details: {
          adjustmentId,
          amount: amount.toString(),
          reason: parsed.data.reason,
        },
      },
    });

    return { adjustmentId, amount: amount.toString() };
  });
}
