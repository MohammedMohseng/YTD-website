import { ReferralStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { AdminError } from "./admin-errors";

const reviewSchema = z.object({
  status: z.literal(ReferralStatus.REVIEW_REQUIRED),
});
const PAGE_SIZE = 25;

export async function listAdminReferrals({
  search,
  status,
  page,
}: {
  search: string;
  status: ReferralStatus | undefined;
  page: number;
}) {
  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { referrer: { name: { contains: search, mode: "insensitive" as const } } },
            { referrer: { email: { contains: search, mode: "insensitive" as const } } },
            { referredUser: { name: { contains: search, mode: "insensitive" as const } } },
            { referredUser: { email: { contains: search, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
  const [referrals, total] = await Promise.all([
    prisma.referral.findMany({
      where,
      select: {
        id: true,
        status: true,
        referralCodeUsed: true,
        createdAt: true,
        qualifiedAt: true,
        referrer: { select: { name: true, email: true } },
        referredUser: { select: { name: true, email: true } },
        rewards: {
          select: { credits: true, status: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.referral.count({ where }),
  ]);
  return {
    referrals: referrals.map((referral) => ({
      id: referral.id,
      status: referral.status,
      referralCode: referral.referralCodeUsed,
      createdAt: referral.createdAt,
      qualifiedAt: referral.qualifiedAt,
      referrer: referral.referrer,
      referredUser: referral.referredUser,
      reward: referral.rewards[0]
        ? {
            credits: referral.rewards[0].credits.toString(),
            status: referral.rewards[0].status,
          }
        : null,
    })),
    total,
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function flagAdminReferralForReview(
  referralId: string,
  actor: { id: string; ipAddress: string },
  input: unknown,
) {
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) {
    throw new AdminError(400, "Invalid referral review action.", "BAD_REQUEST");
  }
  return prisma.$transaction(async (tx) => {
    const referral = await tx.referral.findUnique({
      where: { id: referralId },
      select: { id: true, status: true },
    });
    if (!referral) {
      throw new AdminError(404, "Referral not found.", "NOT_FOUND");
    }
    if (referral.status === ReferralStatus.REVIEW_REQUIRED) return referral;
    if (
      referral.status !== ReferralStatus.PENDING &&
      referral.status !== ReferralStatus.QUALIFIED
    ) {
      throw new AdminError(
        409,
        "Only pending or qualified referrals can be flagged for review.",
        "CONFLICT",
      );
    }

    const updated = await tx.referral.updateMany({
      where: {
        id: referralId,
        status: { in: [ReferralStatus.PENDING, ReferralStatus.QUALIFIED] },
      },
      data: { status: parsed.data.status },
    });
    if (updated.count !== 1) {
      throw new AdminError(409, "Referral status changed; reload and try again.", "CONFLICT");
    }
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "REFERRAL_FLAGGED_FOR_REVIEW",
        entityType: "Referral",
        entityId: referralId,
        ipAddress: actor.ipAddress,
        details: { previousStatus: referral.status, status: parsed.data.status },
      },
    });
    return { id: referralId, status: parsed.data.status };
  });
}
