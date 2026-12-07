import {
  Prisma,
  PaymentStatus,
  WalletTransactionType,
} from "@prisma/client";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import {
  applicationStorage,
  createPaymentReceiptUploadUrl,
  deletePaymentReceiptObject,
  finalizePaymentReceiptUpload,
  getPaymentReceiptHeader,
  getPaymentReceiptMetadata,
  isPrivatePaymentReceiptStorageConfigured,
  PAYMENT_RECEIPT_MAX_BYTES,
  R2_UPLOAD_URL_TTL_SECONDS,
  storageKeySchema,
} from "@/src/lib/storage";
import { PaymentError } from "./payment-errors";
import { qualifyReferralAfterApprovedPurchase } from "./referral-service";

const receiptTypes = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
} as const;

function isReceiptContentType(
  contentType: string | null,
): contentType is keyof typeof receiptTypes {
  return contentType !== null && Object.hasOwn(receiptTypes, contentType);
}

const creditPackageSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  credits: z.string().regex(/^[1-9]\d{0,14}$/),
  price: z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/).transform((value) => value.toUpperCase()),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(-10000).max(10000).default(0),
});

const paymentMethodSchema = z.object({
  name: z.string().trim().min(2).max(120),
  logoKey: z.string().trim().max(512).nullable().optional(),
  transferDetails: z
    .record(z.string(), z.string().trim().min(1).max(240))
    .refine((details) => Object.keys(details).length > 0 && Object.keys(details).length <= 12),
  instructions: z.string().trim().min(1).max(5000),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(-10000).max(10000).default(0),
});

export const paymentUploadSchema = z.object({
  contentType: z.enum(Object.keys(receiptTypes) as [keyof typeof receiptTypes, ...(keyof typeof receiptTypes)[]]),
  fileSize: z.number().int().positive().max(PAYMENT_RECEIPT_MAX_BYTES),
});

export const createPaymentSchema = z.object({
  packageId: z.string().uuid(),
  paymentMethodId: z.string().uuid(),
  receiptKey: z.string().trim().min(1).max(512),
  customerNote: z.string().trim().max(1000).optional(),
});

export const paymentReviewSchema = z.object({
  action: z.enum(["approve", "reject"]),
  reviewerNote: z.string().trim().max(1000).optional(),
});

type PaymentAdminActor = { id: string; ipAddress: string };
const TEMP_RECEIPT_CLEANUP_BATCH_SIZE = 25;

export async function cleanupTemporaryPaymentReceiptUploads(): Promise<number> {
  const uploads = await prisma.paymentReceiptUpload.findMany({
    where: {
      OR: [
        { consumedAt: { not: null } },
        { expiresAt: { lte: new Date() } },
      ],
    },
    select: { key: true },
    orderBy: { createdAt: "asc" },
    take: TEMP_RECEIPT_CLEANUP_BATCH_SIZE,
  });
  let cleaned = 0;
  for (const upload of uploads) {
    try {
      await deletePaymentReceiptObject(upload.key);
      await prisma.paymentReceiptUpload.deleteMany({
        where: { key: upload.key },
      });
      cleaned += 1;
    } catch (error) {
      console.error("Could not clean up a temporary payment receipt upload.", error);
    }
  }
  return cleaned;
}

function parseOrThrow<T>(
  schema: z.ZodType<T>,
  input: unknown,
  message: string,
): T {
  const parsed = schema.safeParse(input);
  if (!parsed.success) throw new PaymentError(400, message, "BAD_REQUEST");
  return parsed.data;
}

function publicPackage(creditPackage: {
  id: string;
  name: string;
  description: string | null;
  credits: bigint;
  price: Prisma.Decimal;
  currency: string;
  isActive?: boolean;
  sortOrder?: number;
}) {
  return {
    ...creditPackage,
    credits: creditPackage.credits.toString(),
    price: creditPackage.price.toString(),
  };
}

function publicPaymentMethod(method: {
  id: string;
  name: string;
  logoKey: string | null;
  transferDetails: Prisma.JsonValue;
  instructions: string;
  isActive?: boolean;
  sortOrder?: number;
}) {
  return {
    ...method,
    logoUrl: method.logoKey
      ? applicationStorage.getPublicUrl("assets", method.logoKey)
      : null,
  };
}

function publicPayment(payment: {
  id: string;
  status: PaymentStatus;
  creditsSnapshot: bigint;
  priceSnapshot: Prisma.Decimal;
  currencySnapshot: string;
  customerNote: string | null;
  reviewerNote?: string | null;
  receiptKey: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  package: { name: string };
  paymentMethod: { name: string };
  user?: { name: string; email: string };
}) {
  return {
    id: payment.id,
    status: payment.status,
    credits: payment.creditsSnapshot.toString(),
    price: payment.priceSnapshot.toString(),
    currency: payment.currencySnapshot,
    customerNote: payment.customerNote,
    reviewerNote: payment.reviewerNote,
    hasReceipt: payment.receiptKey !== null,
    createdAt: payment.createdAt,
    reviewedAt: payment.reviewedAt,
    packageName: payment.package.name,
    paymentMethodName: payment.paymentMethod.name,
    user: payment.user,
  };
}

export async function getPaymentSetup(userId: string) {
  const [packages, methods, payments] = await Promise.all([
    prisma.creditPackage.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { credits: "asc" }],
    }),
    prisma.paymentMethod.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.payment.findMany({
      where: { userId },
      include: { package: { select: { name: true } }, paymentMethod: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  return {
    packages: packages.map(publicPackage),
    paymentMethods: methods.map(publicPaymentMethod),
    payments: payments.map(publicPayment),
    receiptStorageAvailable: isPrivatePaymentReceiptStorageConfigured(),
  };
}

export async function createPaymentReceiptUpload(
  userId: string,
  input: unknown,
) {
  if (!isPrivatePaymentReceiptStorageConfigured()) {
    throw new PaymentError(503, "Private payment receipt storage is not configured.", "STORAGE_UNAVAILABLE");
  }
  const parsed = parseOrThrow(
    paymentUploadSchema,
    input,
    "Choose a PNG, JPEG, WebP, or PDF receipt up to 10 MB.",
  );
  await cleanupTemporaryPaymentReceiptUploads();
  const key = `payment-receipts/${userId}/${randomUUID()}.${receiptTypes[parsed.contentType]}`;
  const upload = await createPaymentReceiptUploadUrl(key, parsed.contentType);
  const expiresAt = new Date(Date.now() + R2_UPLOAD_URL_TTL_SECONDS * 1000);
  await prisma.paymentReceiptUpload.create({
    data: {
      key,
      userId,
      contentType: parsed.contentType,
      fileSize: parsed.fileSize,
      expiresAt,
    },
  });
  return {
    key,
    ...upload,
    expiresIn: R2_UPLOAD_URL_TTL_SECONDS,
    maxBytes: PAYMENT_RECEIPT_MAX_BYTES,
  };
}

export async function createPaymentRequest(userId: string, input: unknown) {
  const parsed = parseOrThrow(
    createPaymentSchema,
    input,
    "Select a package and payment method, upload a receipt, and try again.",
  );
  const key = storageKeySchema.safeParse(parsed.receiptKey);
  if (
    !key.success ||
    !parsed.receiptKey.startsWith(`payment-receipts/${userId}/`)
  ) {
    throw new PaymentError(400, "The receipt upload is invalid.", "INVALID_RECEIPT");
  }

  const uploadRecord = await prisma.paymentReceiptUpload.findUnique({
    where: { key: parsed.receiptKey },
  });
  if (
    !uploadRecord ||
    uploadRecord.userId !== userId ||
    uploadRecord.expiresAt <= new Date()
  ) {
    throw new PaymentError(400, "The receipt upload is invalid.", "INVALID_RECEIPT");
  }
  if (uploadRecord.consumedAt) {
    throw new PaymentError(409, "This receipt has already been submitted.", "RECEIPT_ALREADY_USED");
  }

  let metadata: Awaited<ReturnType<typeof getPaymentReceiptMetadata>>;
  try {
    metadata = await getPaymentReceiptMetadata(parsed.receiptKey);
  } catch (error) {
    const statusCode =
      typeof error === "object" && error !== null && "$metadata" in error
        ? (error.$metadata as { httpStatusCode?: number }).httpStatusCode
        : undefined;
    if (statusCode === 404 || statusCode === 403) {
      throw new PaymentError(400, "Upload the receipt before submitting payment.", "RECEIPT_NOT_FOUND");
    }
    throw error;
  }
  const contentType = metadata.contentType;
  if (
    !metadata.contentLength ||
    metadata.contentLength > PAYMENT_RECEIPT_MAX_BYTES ||
    metadata.contentLength !== uploadRecord.fileSize ||
    contentType !== uploadRecord.contentType ||
    !isReceiptContentType(contentType)
  ) {
    throw new PaymentError(400, "The uploaded receipt file is invalid.", "INVALID_RECEIPT");
  }

  const finalizedKey = `payment-receipts/verified/${randomUUID()}.${receiptTypes[contentType]}`;
  try {
    await finalizePaymentReceiptUpload(
      parsed.receiptKey,
      finalizedKey,
      contentType,
    );
    const finalizedMetadata = await getPaymentReceiptMetadata(finalizedKey);
    const header = await getPaymentReceiptHeader(finalizedKey);
    if (
      finalizedMetadata.contentLength !== uploadRecord.fileSize ||
      finalizedMetadata.contentType !== contentType ||
      !hasReceiptSignature(contentType, header)
    ) {
      throw new PaymentError(400, "The uploaded receipt file is invalid.", "INVALID_RECEIPT");
    }

    const payment = await prisma.$transaction(async (tx) => {
      const [creditPackage, paymentMethod] = await Promise.all([
        tx.creditPackage.findUnique({ where: { id: parsed.packageId } }),
        tx.paymentMethod.findUnique({ where: { id: parsed.paymentMethodId } }),
      ]);
      if (!creditPackage?.isActive) {
        throw new PaymentError(404, "The selected credit package is unavailable.", "PACKAGE_NOT_FOUND");
      }
      if (!paymentMethod?.isActive) {
        throw new PaymentError(404, "The selected payment method is unavailable.", "METHOD_NOT_FOUND");
      }
      const consumedUpload = await tx.paymentReceiptUpload.updateMany({
        where: {
          key: parsed.receiptKey,
          userId,
          consumedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { consumedAt: new Date() },
      });
      if (consumedUpload.count !== 1) {
        throw new PaymentError(409, "This receipt has already been submitted.", "RECEIPT_ALREADY_USED");
      }
      const createdPayment = await tx.payment.create({
        data: {
          userId,
          packageId: creditPackage.id,
          paymentMethodId: paymentMethod.id,
          creditsSnapshot: creditPackage.credits,
          priceSnapshot: creditPackage.price,
          currencySnapshot: creditPackage.currency,
          receiptKey: finalizedKey,
          customerNote: parsed.customerNote || null,
        },
        include: {
          package: { select: { name: true } },
          paymentMethod: { select: { name: true } },
        },
      });
      await tx.paymentReceiptUpload.update({
        where: { key: parsed.receiptKey },
        data: { paymentId: createdPayment.id },
      });
      return createdPayment;
    });
    try {
      await deletePaymentReceiptObject(parsed.receiptKey);
      await prisma.paymentReceiptUpload.deleteMany({
        where: { key: parsed.receiptKey, paymentId: payment.id },
      });
    } catch (cleanupError) {
      console.error("Could not remove a submitted payment receipt upload.", cleanupError);
    }
    return publicPayment(payment);
  } catch (error) {
    try {
      await deletePaymentReceiptObject(finalizedKey);
    } catch (cleanupError) {
      console.error("Could not remove an unsubmitted payment receipt.", cleanupError);
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new PaymentError(409, "This receipt has already been submitted.", "RECEIPT_ALREADY_USED");
    }
    throw error;
  }
}

function hasReceiptSignature(contentType: string, header: Uint8Array | null): boolean {
  if (!header) return false;
  switch (contentType) {
    case "image/png":
      return hasBytes(header, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "image/jpeg":
      return hasBytes(header, [0xff, 0xd8, 0xff]);
    case "image/webp":
      return (
        hasBytes(header, [0x52, 0x49, 0x46, 0x46]) &&
        hasBytes(header, [0x57, 0x45, 0x42, 0x50], 8)
      );
    case "application/pdf":
      return hasBytesWithin(header, [0x25, 0x50, 0x44, 0x46, 0x2d], 1024);
    default:
      return false;
  }
}

function hasBytesWithin(
  source: Uint8Array,
  expected: number[],
  limit: number,
): boolean {
  for (
    let offset = 0;
    offset <= Math.min(source.length - expected.length, limit - expected.length);
    offset++
  ) {
    if (hasBytes(source, expected, offset)) return true;
  }
  return false;
}

function hasBytes(
  source: Uint8Array,
  expected: number[],
  offset = 0,
): boolean {
  return expected.every((byte, index) => source[offset + index] === byte);
}

export async function listAdminCreditPackages() {
  const packages = await prisma.creditPackage.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    include: { _count: { select: { payments: true } } },
  });
  return packages.map((creditPackage) => ({
    ...publicPackage(creditPackage),
    purchases: creditPackage._count.payments,
  }));
}

export async function saveCreditPackage(
  input: unknown,
  packageId: string | undefined,
  actor: PaymentAdminActor,
) {
  const data = parseOrThrow(
    creditPackageSchema,
    input,
    "Enter a valid package name, credits, price, currency, and status.",
  );
  const writeData = {
    name: data.name,
    description: data.description || null,
    credits: BigInt(data.credits),
    price: new Prisma.Decimal(data.price),
    currency: data.currency,
    isActive: data.isActive,
    sortOrder: data.sortOrder,
  };
  const creditPackage = await prisma.$transaction(async (tx) => {
    const saved = packageId
      ? await tx.creditPackage.update({ where: { id: packageId }, data: writeData })
      : await tx.creditPackage.create({ data: writeData });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: packageId ? "CREDIT_PACKAGE_UPDATED" : "CREDIT_PACKAGE_CREATED",
        entityType: "CreditPackage",
        entityId: saved.id,
        ipAddress: actor.ipAddress,
        details: {
          name: data.name,
          credits: data.credits,
          price: data.price,
          currency: data.currency,
          isActive: data.isActive,
          sortOrder: data.sortOrder,
        },
      },
    });
    return saved;
  });
  return publicPackage(creditPackage);
}

export async function listAdminPaymentMethods() {
  const methods = await prisma.paymentMethod.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    include: { _count: { select: { payments: true } } },
  });
  return methods.map((method) => ({
    ...publicPaymentMethod(method),
    purchases: method._count.payments,
  }));
}

export async function savePaymentMethod(
  input: unknown,
  methodId: string | undefined,
  actor: PaymentAdminActor,
) {
  const data = parseOrThrow(
    paymentMethodSchema,
    input,
    "Enter valid payment method details.",
  );
  if (
    data.logoKey &&
    !storageKeySchema.safeParse(data.logoKey).success
  ) {
    throw new PaymentError(400, "The payment logo key is invalid.", "BAD_REQUEST");
  }
  const writeData = {
    name: data.name,
    logoKey: data.logoKey || null,
    transferDetails: data.transferDetails,
    instructions: data.instructions,
    isActive: data.isActive,
    sortOrder: data.sortOrder,
  };
  const method = await prisma.$transaction(async (tx) => {
    const saved = methodId
      ? await tx.paymentMethod.update({ where: { id: methodId }, data: writeData })
      : await tx.paymentMethod.create({ data: writeData });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: methodId ? "PAYMENT_METHOD_UPDATED" : "PAYMENT_METHOD_CREATED",
        entityType: "PaymentMethod",
        entityId: saved.id,
        ipAddress: actor.ipAddress,
        details: {
          name: data.name,
          isActive: data.isActive,
          sortOrder: data.sortOrder,
          transferDetailFields: Object.keys(data.transferDetails),
        },
      },
    });
    return saved;
  });
  return publicPaymentMethod(method);
}

export async function listAdminPayments(status?: PaymentStatus) {
  const payments = await prisma.payment.findMany({
    where: status ? { status } : undefined,
    include: {
      package: { select: { name: true } },
      paymentMethod: { select: { name: true } },
      user: { select: { name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return payments.map(publicPayment);
}

export async function reviewPayment(
  paymentId: string,
  reviewerId: string,
  ipAddress: string,
  input: unknown,
) {
  const data = parseOrThrow(
    paymentReviewSchema,
    input,
    "Choose approve or reject and provide a valid review note.",
  );
  return prisma.$transaction(async (tx) => {
    const status = data.action === "approve" ? PaymentStatus.APPROVED : PaymentStatus.REJECTED;
    const updated = await tx.payment.updateMany({
      where: { id: paymentId, status: PaymentStatus.PENDING },
      data: {
        status,
        reviewerNote: data.reviewerNote || null,
        reviewedById: reviewerId,
        reviewedAt: new Date(),
      },
    });
    if (!updated.count) {
      const existing = await tx.payment.findUnique({
        where: { id: paymentId },
        select: { id: true },
      });
      if (!existing) throw new PaymentError(404, "Payment request not found.", "NOT_FOUND");
      throw new PaymentError(409, "This payment request has already been reviewed.", "ALREADY_REVIEWED");
    }

    const payment = await tx.payment.findUnique({
      where: { id: paymentId },
      include: {
        package: { select: { name: true } },
        paymentMethod: { select: { name: true } },
        user: { select: { name: true, email: true } },
      },
    });
    if (!payment) throw new PaymentError(404, "Payment request not found.", "NOT_FOUND");

    if (data.action === "approve") {
      await tx.user.update({
        where: { id: payment.userId },
        data: { creditBalance: { increment: payment.creditsSnapshot } },
      });
      await tx.walletTransaction.create({
        data: {
          userId: payment.userId,
          amount: payment.creditsSnapshot,
          type: WalletTransactionType.PURCHASE,
          referenceType: "PAYMENT",
          referenceId: payment.id,
          paymentId: payment.id,
          idempotencyKey: `payment:${payment.id}:approved`,
          description: `Purchased ${payment.creditsSnapshot.toString()} credits: ${payment.package.name}`.slice(0, 500),
        },
      });
      await qualifyReferralAfterApprovedPurchase(tx, {
        referredUserId: payment.userId,
        paymentId: payment.id,
        reviewerId,
        ipAddress,
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: reviewerId,
        action: data.action === "approve" ? "PAYMENT_APPROVED" : "PAYMENT_REJECTED",
        entityType: "Payment",
        entityId: payment.id,
        ipAddress,
        details: {
          userId: payment.userId,
          status,
          credits: payment.creditsSnapshot.toString(),
          price: payment.priceSnapshot.toString(),
          currency: payment.currencySnapshot,
          note: data.reviewerNote || null,
        },
      },
    });
    return publicPayment(payment);
  });
}

export async function getAdminPaymentReceipt(paymentId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    select: { receiptKey: true },
  });
  if (!payment?.receiptKey) {
    throw new PaymentError(404, "Payment receipt not found.", "RECEIPT_NOT_FOUND");
  }
  return payment.receiptKey;
}
