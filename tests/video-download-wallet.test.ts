import {
  ServiceUsageStatus,
  WalletReservationStatus,
  WalletTransactionType,
} from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, prismaMock } = vi.hoisted(() => {
  const transaction = {
    service: { findUnique: vi.fn() },
    user: { updateMany: vi.fn(), update: vi.fn() },
    serviceUsage: {
      create: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    walletReservation: { create: vi.fn(), updateMany: vi.fn() },
    walletTransaction: { create: vi.fn() },
  };
  const prismaMock = {
    $transaction: vi.fn(
      (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
    service: { findUnique: transaction.service.findUnique },
    user: { findUnique: vi.fn() },
    serviceUsage: {
      findUnique: transaction.serviceUsage.findUnique,
      update: transaction.serviceUsage.update,
      updateMany: vi.fn(),
    },
  };
  return { transaction, prismaMock };
});

vi.mock("@/src/lib/prisma", () => ({ prisma: prismaMock }));

import {
  getVideoDownloadService,
  reserveVideoDownloadCredits,
  updateVideoDownloadUsage,
} from "../src/app/services/video-download-wallet";

const userId = "6a686525-1d3c-4e8d-92eb-579ccfd8e195";
const taskId = "task-1";

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    (callback: (tx: typeof transaction) => Promise<unknown>) =>
      callback(transaction),
  );
  prismaMock.service.findUnique.mockResolvedValue({
    id: "service-1",
    isActive: true,
    pointsCost: 20n,
  });
  prismaMock.user.findUnique.mockResolvedValue({ creditBalance: 100n });
  transaction.service.findUnique.mockResolvedValue({
    id: "service-1",
    isActive: true,
    pointsCost: 20n,
  });
  transaction.user.updateMany.mockResolvedValue({ count: 1 });
  transaction.serviceUsage.create.mockResolvedValue({ id: "usage-1" });
  transaction.walletReservation.updateMany.mockResolvedValue({ count: 1 });
  transaction.serviceUsage.findUnique.mockResolvedValue({
    id: "usage-1",
    userId,
    reservation: {
      id: "reservation-1",
      status: WalletReservationStatus.RESERVED,
      amount: 20n,
    },
  });
});

describe("video download pricing and reservations", () => {
  it("returns current price and balance as decimal strings", async () => {
    await expect(getVideoDownloadService(userId)).resolves.toEqual({
      pointsCost: "20",
      creditBalance: "100",
    });
  });

  it("rejects unavailable services and missing users", async () => {
    prismaMock.service.findUnique.mockResolvedValueOnce({
      id: "service-1",
      isActive: false,
      pointsCost: 20n,
    });
    await expect(getVideoDownloadService(userId)).rejects.toMatchObject({
      status: 503,
    });

    prismaMock.service.findUnique.mockResolvedValue({
      id: "service-1",
      isActive: true,
      pointsCost: 20n,
    });
    prismaMock.user.findUnique.mockResolvedValue(null);
    await expect(getVideoDownloadService(userId)).rejects.toMatchObject({
      status: 401,
    });
  });

  it("debits credits and creates an idempotent usage reservation atomically", async () => {
    await reserveVideoDownloadCredits({
      userId,
      taskId,
      videoId: "video-1",
      channelId: "channel-1",
      title: "Video title",
    });

    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: userId,
        status: "ACTIVE",
        creditBalance: { gte: 20n },
      },
      data: { creditBalance: { decrement: 20n } },
    });
    expect(transaction.serviceUsage.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ServiceUsageStatus.QUEUED,
          pointsCostSnapshot: 20n,
          inputFileKey: "youtube:video-1",
          idempotencyKey: "youtube-download:task-1",
        }),
      }),
    );
    expect(transaction.walletReservation.create).toHaveBeenCalledWith({
      data: { userId, usageId: "usage-1", amount: 20n },
    });
    expect(transaction.walletTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          amount: -20n,
          type: WalletTransactionType.SERVICE_USAGE,
          idempotencyKey: "youtube-download:task-1:charge",
        }),
      }),
    );
  });

  it("refuses inactive or negative-priced services and insufficient balances", async () => {
    transaction.service.findUnique.mockResolvedValueOnce({
      id: "service-1",
      isActive: false,
      pointsCost: 20n,
    });
    await expect(
      reserveVideoDownloadCredits({
        userId,
        taskId,
        videoId: "video-1",
        channelId: "channel-1",
        title: "Video",
      }),
    ).rejects.toMatchObject({ status: 503 });

    transaction.service.findUnique.mockResolvedValueOnce({
      id: "service-1",
      isActive: true,
      pointsCost: -1n,
    });
    await expect(
      reserveVideoDownloadCredits({
        userId,
        taskId,
        videoId: "video-1",
        channelId: "channel-1",
        title: "Video",
      }),
    ).rejects.toMatchObject({ status: 503 });

    transaction.user.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      reserveVideoDownloadCredits({
        userId,
        taskId,
        videoId: "video-1",
        channelId: "channel-1",
        title: "Video",
      }),
    ).rejects.toMatchObject({ status: 402 });
    expect(transaction.serviceUsage.create).not.toHaveBeenCalled();
  });
});

describe("video download usage settlement", () => {
  it("marks queued usage as processing without settling the reservation", async () => {
    await updateVideoDownloadUsage(taskId, "processing");

    expect(prismaMock.serviceUsage.updateMany).toHaveBeenCalledWith({
      where: {
        idempotencyKey: "youtube-download:task-1",
        status: ServiceUsageStatus.QUEUED,
      },
      data: {
        status: ServiceUsageStatus.PROCESSING,
        startedAt: expect.any(Date),
      },
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("settles completed work without refunding and records its output key", async () => {
    await updateVideoDownloadUsage(taskId, "completed");

    expect(transaction.walletReservation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "reservation-1",
          status: WalletReservationStatus.RESERVED,
        },
        data: {
          status: WalletReservationStatus.SETTLED,
          settledAt: expect.any(Date),
        },
      }),
    );
    expect(transaction.serviceUsage.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ServiceUsageStatus.COMPLETED,
          outputFileKey: "server-download:task-1",
          errorCode: null,
        }),
      }),
    );
    expect(transaction.user.update).not.toHaveBeenCalled();
    expect(transaction.walletTransaction.create).not.toHaveBeenCalled();
  });

  it("refunds failed work once and truncates its error message", async () => {
    const errorMessage = "x".repeat(600);
    await updateVideoDownloadUsage(taskId, "failed", errorMessage);

    expect(transaction.walletReservation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: WalletReservationStatus.RELEASED,
          settledAt: expect.any(Date),
        },
      }),
    );
    expect(transaction.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: { creditBalance: { increment: 20n } },
    });
    expect(transaction.walletTransaction.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          amount: 20n,
          type: WalletTransactionType.REFUND,
          idempotencyKey: "youtube-download:task-1:refund",
        }),
      }),
    );
    expect(transaction.serviceUsage.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ServiceUsageStatus.FAILED,
          errorCode: "DOWNLOAD_FAILED",
          errorMessage: "x".repeat(500),
        }),
      }),
    );
  });

  it("refunds cancellation but does not mutate missing, settled, or raced reservations", async () => {
    await updateVideoDownloadUsage(taskId, "cancelled");
    expect(transaction.serviceUsage.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: ServiceUsageStatus.CANCELLED,
          outputFileKey: null,
          errorCode: null,
        }),
      }),
    );

    transaction.serviceUsage.findUnique.mockResolvedValueOnce(null);
    await updateVideoDownloadUsage("missing", "failed");
    expect(transaction.walletReservation.updateMany).toHaveBeenCalledOnce();

    transaction.walletReservation.updateMany.mockResolvedValueOnce({ count: 0 });
    await updateVideoDownloadUsage(taskId, "failed");
    expect(transaction.user.update).toHaveBeenCalledOnce();
  });
});
