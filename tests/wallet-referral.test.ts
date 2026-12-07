import {
  ReferralRewardStatus,
  ReferralStatus,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findUnique: vi.fn() },
    walletTransaction: { findMany: vi.fn() },
    creditPackage: { findMany: vi.fn() },
    referral: { findMany: vi.fn(), count: vi.fn() },
    systemSetting: { findUnique: vi.fn() },
    referralReward: { aggregate: vi.fn() },
  },
}));

vi.mock("@/src/lib/prisma", () => ({ prisma: prismaMock }));

import { getReferralDashboard } from "../src/app/services/referral-service";
import { getWalletSummary } from "../src/app/services/wallet-service";

const userId = "6a686525-1d3c-4e8d-92eb-579ccfd8e195";

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.user.findUnique.mockResolvedValue({
    creditBalance: 125n,
    referralCode: "INVITE-123",
  });
  prismaMock.walletTransaction.findMany.mockResolvedValue([
    {
      id: "ledger-1",
      amount: 25n,
      type: "PURCHASE",
      description: "Purchase",
      createdAt: new Date("2026-01-02T00:00:00Z"),
    },
  ]);
  prismaMock.creditPackage.findMany.mockResolvedValue([
    {
      id: "package-1",
      name: "Starter",
      description: null,
      credits: 500n,
      price: { toString: () => "10.00" },
      currency: "USD",
    },
  ]);
  prismaMock.referral.findMany.mockResolvedValue([]);
  prismaMock.referral.count.mockResolvedValue(0);
  prismaMock.systemSetting.findUnique.mockResolvedValue({ value: 100 });
  prismaMock.referralReward.aggregate.mockResolvedValue({
    _sum: { credits: 250n },
  });
});

describe("wallet summary", () => {
  it("serializes balances and ledger values as strings and limits private history", async () => {
    await expect(getWalletSummary(userId)).resolves.toMatchObject({
      creditBalance: "125",
      transactions: [{ id: "ledger-1", amount: "25" }],
      packages: [{ credits: "500", price: "10.00" }],
    });
    expect(prismaMock.walletTransaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId }, take: 50 }),
    );
    expect(prismaMock.creditPackage.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { isActive: true } }),
    );
  });

  it("returns not-found when the account no longer exists", async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(getWalletSummary(userId)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });
});

describe("referral dashboard", () => {
  it("summarizes paid rewards and only exposes a paid reward per referral", async () => {
    const joinedAt = new Date("2026-01-01T00:00:00Z");
    prismaMock.referral.findMany.mockResolvedValue([
      {
        id: "referral-1",
        status: ReferralStatus.REWARDED,
        referredUser: { name: "Referred User", createdAt: joinedAt },
        rewards: [
          { credits: 100n, status: ReferralRewardStatus.PENDING },
          { credits: 50n, status: ReferralRewardStatus.PAID },
        ],
      },
      {
        id: "referral-2",
        status: ReferralStatus.PENDING,
        referredUser: { name: "Another User", createdAt: joinedAt },
        rewards: [],
      },
    ]);
    prismaMock.referral.count
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(1);

    await expect(getReferralDashboard(userId)).resolves.toEqual({
      referralCode: "INVITE-123",
      rewardCredits: "100",
      totalReferrals: 2,
      qualifiedReferrals: 1,
      pendingReferrals: 1,
      earnedCredits: "250",
      referrals: [
        {
          id: "referral-1",
          name: "Referred User",
          joinedAt,
          status: ReferralStatus.REWARDED,
          rewardCredits: "50",
        },
        {
          id: "referral-2",
          name: "Another User",
          joinedAt,
          status: ReferralStatus.PENDING,
          rewardCredits: null,
        },
      ],
    });
    expect(prismaMock.referral.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { referrerId: userId }, take: 100 }),
    );
  });

  it("fails closed when the reward setting is invalid or the account is missing", async () => {
    prismaMock.systemSetting.findUnique.mockResolvedValue({ value: "100" });
    await expect(getReferralDashboard(userId)).rejects.toMatchObject({
      status: 503,
      code: "SERVICE_UNAVAILABLE",
    });

    prismaMock.systemSetting.findUnique.mockResolvedValue({ value: 100 });
    prismaMock.user.findUnique.mockResolvedValue(null);
    await expect(getReferralDashboard(userId)).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });
});
