import {
  ReferralStatus,
  UserRole,
  UserStatus,
  WalletTransactionType,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, prismaMock } = vi.hoisted(() => {
  const transaction = {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    session: { deleteMany: vi.fn() },
    walletTransaction: { create: vi.fn() },
    auditLog: { create: vi.fn() },
    referral: { findUnique: vi.fn(), updateMany: vi.fn() },
    service: { create: vi.fn(), update: vi.fn() },
    systemSetting: { findUnique: vi.fn(), upsert: vi.fn() },
  };
  const prismaMock = {
    $transaction: vi.fn(
      (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
  };
  return { transaction, prismaMock };
});

vi.mock("@/src/lib/prisma", () => ({ prisma: prismaMock }));

import {
  adjustAdminUserWallet,
  updateAdminUserStatus,
} from "../src/app/services/admin-user-service";
import { flagAdminReferralForReview } from "../src/app/services/admin-referral-service";
import { saveAdminService } from "../src/app/services/admin-service-catalog";
import { updateAdminPlatformSetting } from "../src/app/services/admin-settings-service";

const userId = "6a686525-1d3c-4e8d-92eb-579ccfd8e195";
const actor = {
  id: "9a7ceaa7-dfa9-4ad0-9ec8-0dafabbf5e73",
  ipAddress: "198.51.100.10",
};

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    (callback: (tx: typeof transaction) => Promise<unknown>) =>
      callback(transaction),
  );
  transaction.user.findUnique.mockResolvedValue({
    id: userId,
    role: UserRole.USER,
    status: UserStatus.ACTIVE,
  });
  transaction.user.update.mockResolvedValue({ id: userId });
  transaction.user.updateMany.mockResolvedValue({ count: 1 });
  transaction.session.deleteMany.mockResolvedValue({ count: 1 });
  transaction.walletTransaction.create.mockResolvedValue({ id: "ledger-id" });
  transaction.auditLog.create.mockResolvedValue({ id: "audit-id" });
  transaction.referral.findUnique.mockResolvedValue({
    id: userId,
    status: ReferralStatus.PENDING,
  });
  transaction.referral.updateMany.mockResolvedValue({ count: 1 });
  transaction.service.create.mockResolvedValue({
    id: userId,
    name: "Video converter",
    slug: "video-converter",
    description: "Convert videos.",
    category: "VIDEO",
    pointsCost: 25n,
    isActive: true,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    updatedAt: new Date("2026-01-01T00:00:00Z"),
  });
  transaction.systemSetting.findUnique.mockResolvedValue({ value: 25 });
  transaction.systemSetting.upsert.mockResolvedValue({});
});

describe("administrative account management", () => {
  it("records signed wallet adjustments with an immutable ledger and audit entry", async () => {
    const result = await adjustAdminUserWallet(userId, actor, {
      amount: "-10",
      reason: "Correct duplicate credit",
    });

    expect(result.amount).toBe("-10");
    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: { id: userId, creditBalance: { gte: 10n } },
      data: { creditBalance: { decrement: 10n } },
    });
    expect(transaction.walletTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId,
          amount: -10n,
          type: WalletTransactionType.ADMIN_ADJUSTMENT,
        }),
      }),
    );
    expect(transaction.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "USER_WALLET_ADJUSTED",
          entityId: userId,
          ipAddress: actor.ipAddress,
        }),
      }),
    );
  });

  it("rejects a debit that would overdraw the wallet without creating ledger entries", async () => {
    transaction.user.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      adjustAdminUserWallet(userId, actor, {
        amount: "-100",
        reason: "Remove incorrect points",
      }),
    ).rejects.toMatchObject({ status: 409, code: "CONFLICT" });
    expect(transaction.walletTransaction.create).not.toHaveBeenCalled();
    expect(transaction.auditLog.create).not.toHaveBeenCalled();
  });

  it("revokes sessions and audits user suspension in the same transaction", async () => {
    await updateAdminUserStatus(userId, actor, { status: UserStatus.SUSPENDED });

    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: { status: UserStatus.SUSPENDED },
    });
    expect(transaction.session.deleteMany).toHaveBeenCalledWith({ where: { userId } });
    expect(transaction.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "USER_SUSPENDED" }),
      }),
    );
  });
});

describe("administrative configuration and referrals", () => {
  it("only updates allowlisted numeric system settings", async () => {
    await expect(
      updateAdminPlatformSetting({ key: "unknown.setting", value: "25" }, actor),
    ).rejects.toMatchObject({ status: 400 });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();

    await updateAdminPlatformSetting(
      { key: "referrals.referrer_reward_credits", value: "250" },
      actor,
    );
    expect(transaction.systemSetting.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { key: "referrals.referrer_reward_credits" },
        update: { value: 250 },
      }),
    );
    expect(transaction.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "PLATFORM_SETTING_UPDATED" }),
      }),
    );
  });

  it("flags only eligible referrals and audits the review status change", async () => {
    const result = await flagAdminReferralForReview(
      userId,
      actor,
      { status: ReferralStatus.REVIEW_REQUIRED },
    );

    expect(result.status).toBe(ReferralStatus.REVIEW_REQUIRED);
    expect(transaction.referral.updateMany).toHaveBeenCalledWith({
      where: {
        id: userId,
        status: { in: [ReferralStatus.PENDING, ReferralStatus.QUALIFIED] },
      },
      data: { status: ReferralStatus.REVIEW_REQUIRED },
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "REFERRAL_FLAGGED_FOR_REVIEW" }),
      }),
    );
  });
});

describe("administrative service catalog", () => {
  it("creates services together with an audit record and serializes point costs", async () => {
    const service = await saveAdminService(
      {
        name: "Video converter",
        slug: "video-converter",
        description: "Convert videos.",
        category: "VIDEO",
        pointsCost: "25",
        isActive: true,
      },
      undefined,
      actor,
    );

    expect(service).toMatchObject({ id: userId, pointsCost: "25" });
    expect(transaction.service.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ pointsCost: 25n, slug: "video-converter" }),
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "SERVICE_CREATED" }),
      }),
    );
  });
});
