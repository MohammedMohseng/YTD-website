import {
  PaymentStatus,
  ReferralRewardStatus,
  ReferralStatus,
  WalletTransactionType,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, prismaMock } = vi.hoisted(() => {
  const transaction = {
    payment: { updateMany: vi.fn(), findUnique: vi.fn() },
    user: { update: vi.fn() },
    walletTransaction: { create: vi.fn() },
    referral: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    referralReward: { create: vi.fn() },
    systemSetting: { findUnique: vi.fn() },
    auditLog: { create: vi.fn() },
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

import { PaymentError } from "../src/app/services/payment-errors";
import { reviewPayment } from "../src/app/services/payment-service";

const paymentId = "9a7ceaa7-dfa9-4ad0-9ec8-0dafabbf5e73";
const reviewerId = "30a2e8fa-5bb6-4f66-807d-4301e95c7b1d";
const userId = "6a686525-1d3c-4e8d-92eb-579ccfd8e195";

function payment(status: PaymentStatus) {
  return {
    id: paymentId,
    userId,
    status,
    creditsSnapshot: 150n,
    priceSnapshot: { toString: () => "12.50" },
    currencySnapshot: "USD",
    customerNote: null,
    reviewerNote: null,
    receiptKey: "payment-receipts/user/receipt.png",
    createdAt: new Date("2026-01-01T00:00:00Z"),
    reviewedAt: new Date("2026-01-02T00:00:00Z"),
    package: { name: "Starter" },
    paymentMethod: { name: "Bank transfer" },
    user: { name: "Test User", email: "test@example.com" },
  };
}

describe("reviewPayment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    transaction.referral.findUnique.mockResolvedValue(null);
  });

  it("deposits credits and records the ledger and audit entry on approval", async () => {
    transaction.payment.updateMany.mockResolvedValue({ count: 1 });
    transaction.payment.findUnique.mockResolvedValue(payment(PaymentStatus.APPROVED));

    await reviewPayment(paymentId, reviewerId, "127.0.0.1", {
      action: "approve",
    });

    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: { creditBalance: { increment: 150n } },
    });
    expect(transaction.walletTransaction.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId,
        amount: 150n,
        type: WalletTransactionType.PURCHASE,
        referenceType: "PAYMENT",
        referenceId: paymentId,
        paymentId,
        idempotencyKey: `payment:${paymentId}:approved`,
      }),
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: reviewerId,
        action: "PAYMENT_APPROVED",
        entityId: paymentId,
      }),
    });
  });

  it("rejects without changing the wallet balance", async () => {
    transaction.payment.updateMany.mockResolvedValue({ count: 1 });
    transaction.payment.findUnique.mockResolvedValue(payment(PaymentStatus.REJECTED));

    await reviewPayment(paymentId, reviewerId, "127.0.0.1", {
      action: "reject",
      reviewerNote: "Receipt could not be verified.",
    });

    expect(transaction.user.update).not.toHaveBeenCalled();
    expect(transaction.walletTransaction.create).not.toHaveBeenCalled();
    expect(transaction.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: "PAYMENT_REJECTED" }),
    });
  });

  it("rewards the referrer once when the referred user's first purchase is approved", async () => {
    transaction.payment.updateMany.mockResolvedValue({ count: 1 });
    transaction.payment.findUnique.mockResolvedValue(payment(PaymentStatus.APPROVED));
    transaction.referral.findUnique.mockResolvedValue({
      id: "referral-1",
      referrerId: "referrer-1",
      status: ReferralStatus.PENDING,
    });
    transaction.systemSetting.findUnique.mockImplementation(
      async ({ where }: { where: { key: string } }) => ({
        value:
          where.key === "referrals.qualification_policy"
            ? "FIRST_APPROVED_PURCHASE"
            : 100,
      }),
    );
    transaction.referral.updateMany.mockResolvedValue({ count: 1 });
    transaction.walletTransaction.create
      .mockResolvedValueOnce({ id: "purchase-ledger-1" })
      .mockResolvedValueOnce({ id: "referral-ledger-1" });

    await reviewPayment(paymentId, reviewerId, "127.0.0.1", {
      action: "approve",
    });

    expect(transaction.user.update).toHaveBeenNthCalledWith(2, {
      where: { id: "referrer-1" },
      data: { creditBalance: { increment: 100n } },
    });
    expect(transaction.walletTransaction.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          type: WalletTransactionType.REFERRAL_REWARD,
          amount: 100n,
          referenceId: "referral-1",
        }),
      }),
    );
    expect(transaction.referralReward.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        referralId: "referral-1",
        beneficiaryId: "referrer-1",
        credits: 100n,
        status: ReferralRewardStatus.PAID,
        transactionId: "referral-ledger-1",
      }),
    });
    expect(transaction.referral.update).toHaveBeenCalledWith({
      where: { id: "referral-1" },
      data: { status: ReferralStatus.REWARDED },
    });
    expect(transaction.auditLog.create).toHaveBeenCalledTimes(2);
  });

  it("does not grant referral rewards if another transaction already claimed it", async () => {
    transaction.payment.updateMany.mockResolvedValue({ count: 1 });
    transaction.payment.findUnique.mockResolvedValue(payment(PaymentStatus.APPROVED));
    transaction.referral.findUnique.mockResolvedValue({
      id: "referral-1",
      referrerId: "referrer-1",
      status: ReferralStatus.PENDING,
    });
    transaction.systemSetting.findUnique.mockImplementation(
      async ({ where }: { where: { key: string } }) => ({
        value:
          where.key === "referrals.qualification_policy"
            ? "FIRST_APPROVED_PURCHASE"
            : 100,
      }),
    );
    transaction.referral.updateMany.mockResolvedValue({ count: 0 });

    await reviewPayment(paymentId, reviewerId, "127.0.0.1", {
      action: "approve",
    });

    expect(transaction.user.update).toHaveBeenCalledOnce();
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: { creditBalance: { increment: 150n } },
    });
    expect(transaction.walletTransaction.create).toHaveBeenCalledOnce();
    expect(transaction.referralReward.create).not.toHaveBeenCalled();
    expect(transaction.auditLog.create).toHaveBeenCalledOnce();
  });

  it("does not apply a second review to an already reviewed request", async () => {
    transaction.payment.updateMany.mockResolvedValue({ count: 0 });
    transaction.payment.findUnique.mockResolvedValue({ id: paymentId });

    await expect(
      reviewPayment(paymentId, reviewerId, "127.0.0.1", { action: "approve" }),
    ).rejects.toMatchObject<Partial<PaymentError>>({
      status: 409,
      code: "ALREADY_REVIEWED",
    });
    expect(transaction.user.update).not.toHaveBeenCalled();
    expect(transaction.walletTransaction.create).not.toHaveBeenCalled();
  });
});
