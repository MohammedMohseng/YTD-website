import {
  Prisma,
  ReferralRewardStatus,
  ReferralStatus,
  WalletTransactionType,
} from "@prisma/client";
import { AuthError } from "@/src/lib/auth";
import { prisma } from "@/src/lib/prisma";

const REWARD_SETTING = "referrals.referrer_reward_credits";
const POLICY_SETTING = "referrals.qualification_policy";
const FIRST_APPROVED_PURCHASE = "FIRST_APPROVED_PURCHASE";

function positiveCreditAmount(value: Prisma.JsonValue | undefined): bigint {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value <= 0
  ) {
    throw new AuthError(
      503,
      "The referral program is not configured.",
      "SERVICE_UNAVAILABLE",
    );
  }
  return BigInt(value);
}

export async function qualifyReferralAfterApprovedPurchase(
  tx: Prisma.TransactionClient,
  {
    referredUserId,
    paymentId,
    reviewerId,
    ipAddress,
  }: {
    referredUserId: string;
    paymentId: string;
    reviewerId: string;
    ipAddress: string;
  },
): Promise<void> {
  const referral = await tx.referral.findUnique({
    where: { referredUserId },
    select: { id: true, referrerId: true, status: true },
  });
  if (!referral || referral.status !== ReferralStatus.PENDING) return;

  const [rewardSetting, policySetting] = await Promise.all([
    tx.systemSetting.findUnique({
      where: { key: REWARD_SETTING },
      select: { value: true },
    }),
    tx.systemSetting.findUnique({
      where: { key: POLICY_SETTING },
      select: { value: true },
    }),
  ]);
  if (policySetting?.value !== FIRST_APPROVED_PURCHASE) {
    throw new AuthError(
      503,
      "The referral program is not configured.",
      "SERVICE_UNAVAILABLE",
    );
  }
  const credits = positiveCreditAmount(rewardSetting?.value);
  const qualifiedAt = new Date();
  const claimed = await tx.referral.updateMany({
    where: { id: referral.id, status: ReferralStatus.PENDING },
    data: { status: ReferralStatus.QUALIFIED, qualifiedAt },
  });
  if (claimed.count !== 1) return;

  await tx.user.update({
    where: { id: referral.referrerId },
    data: { creditBalance: { increment: credits } },
  });
  const transaction = await tx.walletTransaction.create({
    data: {
      userId: referral.referrerId,
      amount: credits,
      type: WalletTransactionType.REFERRAL_REWARD,
      referenceType: "REFERRAL",
      referenceId: referral.id,
      idempotencyKey: `referral:${referral.id}:${referral.referrerId}`,
      description: "Referral reward for an approved credit purchase",
    },
    select: { id: true },
  });
  await tx.referralReward.create({
    data: {
      referralId: referral.id,
      beneficiaryId: referral.referrerId,
      credits,
      status: ReferralRewardStatus.PAID,
      idempotencyKey: `referral:${referral.id}:${referral.referrerId}`,
      transactionId: transaction.id,
      paidAt: qualifiedAt,
    },
  });
  await tx.referral.update({
    where: { id: referral.id },
    data: { status: ReferralStatus.REWARDED },
  });
  await tx.auditLog.create({
    data: {
      actorId: reviewerId,
      action: "REFERRAL_REWARDED",
      entityType: "Referral",
      entityId: referral.id,
      ipAddress,
      details: {
        paymentId,
        referrerId: referral.referrerId,
        referredUserId,
        credits: credits.toString(),
      },
    },
  });
}

export async function getReferralDashboard(userId: string) {
  const [
    user,
    referrals,
    totalReferrals,
    qualifiedReferrals,
    pendingReferrals,
    rewardSetting,
    rewardTotal,
  ] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { referralCode: true },
    }),
    prisma.referral.findMany({
      where: { referrerId: userId },
      include: {
        referredUser: { select: { name: true, createdAt: true } },
        rewards: {
          where: { beneficiaryId: userId },
          select: { credits: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.referral.count({ where: { referrerId: userId } }),
    prisma.referral.count({
      where: { referrerId: userId, status: ReferralStatus.REWARDED },
    }),
    prisma.referral.count({
      where: {
        referrerId: userId,
        status: { in: [ReferralStatus.PENDING, ReferralStatus.QUALIFIED] },
      },
    }),
    prisma.systemSetting.findUnique({
      where: { key: REWARD_SETTING },
      select: { value: true },
    }),
    prisma.referralReward.aggregate({
      where: {
        beneficiaryId: userId,
        status: ReferralRewardStatus.PAID,
        referral: { referrerId: userId },
      },
      _sum: { credits: true },
    }),
  ]);
  if (!user) throw new AuthError(404, "Account not found.", "NOT_FOUND");
  const rewardCredits = positiveCreditAmount(rewardSetting?.value);

  return {
    referralCode: user.referralCode,
    rewardCredits: rewardCredits.toString(),
    totalReferrals,
    qualifiedReferrals,
    pendingReferrals,
    earnedCredits: (rewardTotal._sum.credits ?? 0n).toString(),
    referrals: referrals.map((referral) => {
      const reward = referral.rewards.find(
        (item) => item.status === ReferralRewardStatus.PAID,
      );
      return {
        id: referral.id,
        name: referral.referredUser.name,
        joinedAt: referral.referredUser.createdAt,
        status: referral.status,
        rewardCredits: reward?.credits.toString() ?? null,
      };
    }),
  };
}
