import {
  ServiceUsageStatus,
  WalletReservationStatus,
  WalletTransactionType,
} from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import { VideoDownloadError } from "./video-download-errors";

const SERVICE_SLUG = "video-downloader";

export async function getVideoDownloadService(userId: string) {
  const [service, user] = await Promise.all([
    prisma.service.findUnique({ where: { slug: SERVICE_SLUG } }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { creditBalance: true },
    }),
  ]);
  if (!service?.isActive) {
    throw new VideoDownloadError(503, "Video downloads are not available right now.");
  }
  if (!user) throw new VideoDownloadError(401, "Sign in to continue.");
  return {
    pointsCost: service.pointsCost.toString(),
    creditBalance: user.creditBalance.toString(),
  };
}

export async function reserveVideoDownloadCredits(input: {
  userId: string;
  taskId: string;
  videoId: string;
  channelId: string;
  title: string;
}) {
  await prisma.$transaction(async (tx) => {
    const service = await tx.service.findUnique({ where: { slug: SERVICE_SLUG } });
    if (!service?.isActive) {
      throw new VideoDownloadError(503, "Video downloads are not available right now.");
    }
    if (service.pointsCost < 0n) {
      throw new VideoDownloadError(503, "The video download price is invalid.");
    }

    const debit = await tx.user.updateMany({
      where: {
        id: input.userId,
        status: "ACTIVE",
        creditBalance: { gte: service.pointsCost },
      },
      data: { creditBalance: { decrement: service.pointsCost } },
    });
    if (!debit.count) {
      throw new VideoDownloadError(402, "You do not have enough credits for this download.");
    }

    const usage = await tx.serviceUsage.create({
      data: {
        userId: input.userId,
        serviceId: service.id,
        status: ServiceUsageStatus.QUEUED,
        pointsCostSnapshot: service.pointsCost,
        inputFileKey: `youtube:${input.videoId}`,
        idempotencyKey: `youtube-download:${input.taskId}`,
      },
      select: { id: true },
    });
    await tx.walletReservation.create({
      data: {
        userId: input.userId,
        usageId: usage.id,
        amount: service.pointsCost,
      },
    });
    await tx.walletTransaction.create({
      data: {
        userId: input.userId,
        amount: -service.pointsCost,
        type: WalletTransactionType.SERVICE_USAGE,
        referenceType: "SERVICE_USAGE",
        referenceId: usage.id,
        idempotencyKey: `youtube-download:${input.taskId}:charge`,
        description: `Reserved credits for video: ${input.title.slice(0, 400)}`,
        metadata: { videoId: input.videoId, channelId: input.channelId },
      },
    });
  });
}

export async function updateVideoDownloadUsage(
  taskId: string,
  status: "processing" | "completed" | "failed" | "cancelled",
  errorMessage?: string | null,
): Promise<void> {
  const idempotencyKey = `youtube-download:${taskId}`;
  if (status === "processing") {
    await prisma.serviceUsage.updateMany({
      where: {
        idempotencyKey,
        status: ServiceUsageStatus.QUEUED,
      },
      data: {
        status: ServiceUsageStatus.PROCESSING,
        startedAt: new Date(),
      },
    });
    return;
  }

  await prisma.$transaction(async (tx) => {
    const usage = await tx.serviceUsage.findUnique({
      where: { idempotencyKey },
      include: { reservation: true },
    });
    const reservation = usage?.reservation;
    if (!usage || !reservation || reservation.status !== WalletReservationStatus.RESERVED) {
      return;
    }

    const now = new Date();
    const statusUpdate =
      status === "completed"
        ? ServiceUsageStatus.COMPLETED
        : status === "cancelled"
          ? ServiceUsageStatus.CANCELLED
          : ServiceUsageStatus.FAILED;
    const reservationUpdate = await tx.walletReservation.updateMany({
      where: {
        id: reservation.id,
        status: WalletReservationStatus.RESERVED,
      },
      data: {
        status:
          status === "completed"
            ? WalletReservationStatus.SETTLED
            : WalletReservationStatus.RELEASED,
        settledAt: now,
      },
    });
    if (!reservationUpdate.count) return;

    if (status !== "completed") {
      await tx.user.update({
        where: { id: usage.userId },
        data: { creditBalance: { increment: reservation.amount } },
      });
      await tx.walletTransaction.create({
        data: {
          userId: usage.userId,
          amount: reservation.amount,
          type: WalletTransactionType.REFUND,
          referenceType: "SERVICE_USAGE",
          referenceId: usage.id,
          idempotencyKey: `youtube-download:${taskId}:refund`,
          description: "Refund for an unsuccessful video download.",
        },
      });
    }

    await tx.serviceUsage.update({
      where: { id: usage.id },
      data: {
        status: statusUpdate,
        outputFileKey: status === "completed" ? `server-download:${taskId}` : null,
        errorCode: status === "failed" ? "DOWNLOAD_FAILED" : null,
        errorMessage:
          status === "failed"
            ? (errorMessage?.slice(0, 500) ?? "The download failed.")
            : null,
        finishedAt: now,
      },
    });
  });
}
