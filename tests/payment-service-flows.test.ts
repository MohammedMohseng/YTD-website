import { PaymentStatus, Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, prismaMock, storageMock } = vi.hoisted(() => {
  const transaction = {
    creditPackage: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    paymentMethod: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    payment: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      create: vi.fn(),
    },
    paymentReceiptUpload: {
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    auditLog: { create: vi.fn() },
  };
  const prismaMock = {
    $transaction: vi.fn(
      (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
    paymentReceiptUpload: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
    },
    creditPackage: { findMany: vi.fn() },
    paymentMethod: { findMany: vi.fn() },
    payment: { findMany: vi.fn(), findUnique: vi.fn() },
  };
  const storageMock = {
    applicationStorage: { getPublicUrl: vi.fn(() => "https://cdn.test/logo.png") },
    createPaymentReceiptUploadUrl: vi.fn(async () => ({
      uploadUrl: "https://storage.test/upload",
      headers: { "Content-Type": "image/png" },
    })),
    finalizePaymentReceiptUpload: vi.fn(async () => undefined),
    deletePaymentReceiptObject: vi.fn(async () => undefined),
    getPaymentReceiptMetadata: vi.fn(
      async (): Promise<{ contentType: string | null; contentLength: number | null }> => ({
      contentType: "image/png",
      contentLength: 1024,
      }),
    ),
    getPaymentReceiptHeader: vi.fn(async () =>
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ),
    isPrivatePaymentReceiptStorageConfigured: vi.fn(() => true),
    PAYMENT_RECEIPT_MAX_BYTES: 10 * 1024 * 1024,
    R2_UPLOAD_URL_TTL_SECONDS: 900,
    storageKeySchema: {
      safeParse: (input: unknown) => ({
        success:
          typeof input === "string" &&
          /^[A-Za-z0-9._/-]+$/.test(input) &&
          !input.split("/").some((part) => part === "." || part === ".."),
      }),
    },
  };
  return { transaction, prismaMock, storageMock };
});

vi.mock("@/src/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/src/lib/storage", () => storageMock);
vi.mock("../src/app/services/referral-service", () => ({
  qualifyReferralAfterApprovedPurchase: vi.fn(),
}));

import {
  cleanupTemporaryPaymentReceiptUploads,
  createPaymentReceiptUpload,
  createPaymentRequest,
  getAdminPaymentReceipt,
  getPaymentSetup,
  listAdminCreditPackages,
  listAdminPaymentMethods,
  listAdminPayments,
  saveCreditPackage,
  savePaymentMethod,
} from "../src/app/services/payment-service";

const userId = "6a686525-1d3c-4e8d-92eb-579ccfd8e195";
const packageId = "9a7ceaa7-dfa9-4ad0-9ec8-0dafabbf5e73";
const methodId = "30a2e8fa-5bb6-4f66-807d-4301e95c7b1d";
const receiptKey = `payment-receipts/${userId}/receipt.png`;

function packageRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: packageId,
    name: "Starter",
    description: "Starting credits",
    credits: 300n,
    price: new Prisma.Decimal("4.25"),
    currency: "USD",
    isActive: true,
    sortOrder: 0,
    ...overrides,
  };
}

function methodRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: methodId,
    name: "Bank transfer",
    logoKey: "logos/bank.png",
    transferDetails: { account: "123456" },
    instructions: "Transfer the exact amount.",
    isActive: true,
    sortOrder: 0,
    ...overrides,
  };
}

function paymentRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: "payment-1",
    status: PaymentStatus.PENDING,
    creditsSnapshot: 300n,
    priceSnapshot: new Prisma.Decimal("4.25"),
    currencySnapshot: "USD",
    customerNote: "Please confirm",
    reviewerNote: null,
    receiptKey,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    reviewedAt: null,
    package: { name: "Starter" },
    paymentMethod: { name: "Bank transfer" },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    (callback: (tx: typeof transaction) => Promise<unknown>) =>
      callback(transaction),
  );
  storageMock.isPrivatePaymentReceiptStorageConfigured.mockReturnValue(true);
  storageMock.getPaymentReceiptMetadata.mockResolvedValue({
    contentType: "image/png",
    contentLength: 1024,
  });
  storageMock.getPaymentReceiptHeader.mockResolvedValue(
    Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  );
  prismaMock.paymentReceiptUpload.create.mockResolvedValue({});
  prismaMock.paymentReceiptUpload.findMany.mockResolvedValue([]);
  prismaMock.paymentReceiptUpload.deleteMany.mockResolvedValue({ count: 1 });
  prismaMock.paymentReceiptUpload.findUnique.mockResolvedValue({
    key: receiptKey,
    userId,
    contentType: "image/png",
    fileSize: 1024,
    expiresAt: new Date(Date.now() + 60_000),
    consumedAt: null,
  });
  transaction.paymentReceiptUpload.updateMany.mockResolvedValue({ count: 1 });
  transaction.paymentReceiptUpload.update.mockResolvedValue({});
  transaction.creditPackage.findUnique.mockResolvedValue(packageRecord());
  transaction.paymentMethod.findUnique.mockResolvedValue(methodRecord());
  transaction.payment.findFirst.mockResolvedValue(null);
});

describe("payment setup and receipt uploads", () => {
  it("cleans expired and consumed temporary receipt objects in a bounded batch", async () => {
    prismaMock.paymentReceiptUpload.findMany.mockResolvedValue([
      { key: "payment-receipts/expired/upload.png" },
      { key: "payment-receipts/consumed/upload.pdf" },
    ]);

    await expect(cleanupTemporaryPaymentReceiptUploads()).resolves.toBe(2);

    expect(prismaMock.paymentReceiptUpload.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { consumedAt: { not: null } },
            { expiresAt: { lte: expect.any(Date) } },
          ],
        },
        take: 25,
      }),
    );
    expect(storageMock.deletePaymentReceiptObject).toHaveBeenCalledTimes(2);
    expect(prismaMock.paymentReceiptUpload.deleteMany).toHaveBeenCalledTimes(2);
  });

  it("retains cleanup records when temporary receipt deletion fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    prismaMock.paymentReceiptUpload.findMany.mockResolvedValue([
      { key: "payment-receipts/expired/upload.png" },
    ]);
    storageMock.deletePaymentReceiptObject.mockRejectedValueOnce(
      new Error("Storage unavailable"),
    );

    await expect(cleanupTemporaryPaymentReceiptUploads()).resolves.toBe(0);

    expect(prismaMock.paymentReceiptUpload.deleteMany).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledOnce();
    errorSpy.mockRestore();
  });

  it("maps account payment setup to public values and excludes receipt keys", async () => {
    prismaMock.creditPackage.findMany.mockResolvedValue([packageRecord()]);
    prismaMock.paymentMethod.findMany.mockResolvedValue([methodRecord()]);
    prismaMock.payment.findMany.mockResolvedValue([paymentRecord()]);

    await expect(getPaymentSetup(userId)).resolves.toMatchObject({
      packages: [{ credits: "300", price: "4.25" }],
      paymentMethods: [{ logoUrl: "https://cdn.test/logo.png" }],
      payments: [{ hasReceipt: true, credits: "300", price: "4.25" }],
      receiptStorageAvailable: true,
    });
    expect(prismaMock.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId }, take: 50 }),
    );
    const setup = await getPaymentSetup(userId);
    expect(setup.payments[0]).not.toHaveProperty("receiptKey");
  });

  it("creates private receipt upload URLs only for supported files", async () => {
    await expect(
      createPaymentReceiptUpload(userId, {
        contentType: "image/png",
        fileSize: 1024,
      }),
    ).resolves.toMatchObject({
      key: expect.stringMatching(
        new RegExp(`^payment-receipts/${userId}/[0-9a-f-]+\\.png$`),
      ),
      expiresIn: 900,
      maxBytes: 10 * 1024 * 1024,
    });
    expect(storageMock.createPaymentReceiptUploadUrl).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(`^payment-receipts/${userId}/`)),
      "image/png",
    );
    expect(prismaMock.paymentReceiptUpload.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId,
        contentType: "image/png",
        fileSize: 1024,
        expiresAt: expect.any(Date),
      }),
    });

    await expect(
      createPaymentReceiptUpload(userId, {
        contentType: "image/svg+xml",
        fileSize: 100,
      }),
    ).rejects.toMatchObject({ status: 400, code: "BAD_REQUEST" });
    expect(storageMock.createPaymentReceiptUploadUrl).toHaveBeenCalledOnce();
  });

  it("reports unavailable private storage before issuing an upload", async () => {
    storageMock.isPrivatePaymentReceiptStorageConfigured.mockReturnValue(false);

    await expect(
      createPaymentReceiptUpload(userId, {
        contentType: "image/png",
        fileSize: 1024,
      }),
    ).rejects.toMatchObject({ status: 503, code: "STORAGE_UNAVAILABLE" });
    expect(storageMock.createPaymentReceiptUploadUrl).not.toHaveBeenCalled();
  });
});

describe("payment requests", () => {
  it("uses the current package snapshot and stores only an owned uploaded receipt", async () => {
    transaction.payment.create.mockResolvedValue(paymentRecord());

    await expect(
      createPaymentRequest(userId, {
        packageId,
        paymentMethodId: methodId,
        receiptKey,
        customerNote: "  Please confirm  ",
      }),
    ).resolves.toMatchObject({
      id: "payment-1",
      hasReceipt: true,
      credits: "300",
      price: "4.25",
      customerNote: "Please confirm",
    });
    expect(transaction.payment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId,
          packageId,
          paymentMethodId: methodId,
          creditsSnapshot: 300n,
          priceSnapshot: expect.any(Prisma.Decimal),
          currencySnapshot: "USD",
          receiptKey: expect.stringMatching(/^payment-receipts\/verified\//),
          customerNote: "Please confirm",
        }),
      }),
    );
    expect(storageMock.finalizePaymentReceiptUpload).toHaveBeenCalledWith(
      receiptKey,
      expect.stringMatching(/^payment-receipts\/verified\//),
      "image/png",
    );
    expect(transaction.paymentReceiptUpload.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ key: receiptKey, userId }),
      }),
    );
    expect(storageMock.deletePaymentReceiptObject).toHaveBeenCalledWith(receiptKey);
    expect(prismaMock.paymentReceiptUpload.deleteMany).toHaveBeenCalledWith({
      where: { key: receiptKey, paymentId: "payment-1" },
    });
  });

  it("keeps a successful payment and retries temporary cleanup after a storage deletion error", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    transaction.payment.create.mockResolvedValue(paymentRecord());
    storageMock.deletePaymentReceiptObject.mockRejectedValueOnce(
      new Error("Storage temporarily unavailable"),
    );

    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).resolves.toMatchObject({ id: "payment-1", hasReceipt: true });

    expect(transaction.payment.create).toHaveBeenCalledOnce();
    expect(prismaMock.paymentReceiptUpload.deleteMany).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledOnce();

    prismaMock.paymentReceiptUpload.findMany.mockResolvedValueOnce([
      { key: receiptKey },
    ]);
    await expect(cleanupTemporaryPaymentReceiptUploads()).resolves.toBe(1);
    expect(prismaMock.paymentReceiptUpload.deleteMany).toHaveBeenCalledWith({
      where: { key: receiptKey },
    });
    errorSpy.mockRestore();
  });

  it("rejects malformed or another user's receipt before reading storage", async () => {
    await expect(
      createPaymentRequest(userId, {
        packageId,
        paymentMethodId: methodId,
        receiptKey: `payment-receipts/another-user/receipt.png`,
      }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_RECEIPT" });
    expect(storageMock.getPaymentReceiptMetadata).not.toHaveBeenCalled();
  });

  it("rejects receipt bytes whose signature does not match the issued content type", async () => {
    storageMock.getPaymentReceiptHeader.mockResolvedValueOnce(
      Uint8Array.from([0x00, 0x01, 0x02, 0x03]),
    );

    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_RECEIPT" });

    expect(transaction.payment.create).not.toHaveBeenCalled();
    expect(storageMock.deletePaymentReceiptObject).toHaveBeenCalledWith(
      expect.stringMatching(/^payment-receipts\/verified\//),
    );
  });

  it("rejects receipts that were not issued or belong to another user", async () => {
    prismaMock.paymentReceiptUpload.findUnique.mockResolvedValueOnce(null);
    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_RECEIPT" });
    expect(storageMock.getPaymentReceiptMetadata).not.toHaveBeenCalled();

    prismaMock.paymentReceiptUpload.findUnique.mockResolvedValueOnce({
      key: receiptKey,
      userId: "another-user",
      contentType: "image/png",
      fileSize: 1024,
      expiresAt: new Date(Date.now() + 60_000),
      consumedAt: null,
    });

    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_RECEIPT" });

    expect(storageMock.getPaymentReceiptMetadata).not.toHaveBeenCalled();
  });

  it("rejects missing, oversized, and unsupported uploaded receipt metadata", async () => {
    storageMock.getPaymentReceiptMetadata.mockResolvedValueOnce({
      contentType: "image/png",
      contentLength: null,
    });
    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).rejects.toMatchObject({ code: "INVALID_RECEIPT" });

    storageMock.getPaymentReceiptMetadata.mockResolvedValueOnce({
      contentType: "image/png",
      contentLength: 10 * 1024 * 1024 + 1,
    });
    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).rejects.toMatchObject({ code: "INVALID_RECEIPT" });

    storageMock.getPaymentReceiptMetadata.mockResolvedValueOnce({
      contentType: "image/svg+xml",
      contentLength: 1024,
    });
    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).rejects.toMatchObject({ code: "INVALID_RECEIPT" });
    expect(transaction.payment.create).not.toHaveBeenCalled();
  });

  it("maps missing uploaded objects and rejects inactive packages or reused receipts", async () => {
    storageMock.getPaymentReceiptMetadata.mockRejectedValueOnce(
      Object.assign(new Error("not found"), {
        $metadata: { httpStatusCode: 404 },
      }),
    );
    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).rejects.toMatchObject({ code: "RECEIPT_NOT_FOUND" });

    transaction.creditPackage.findUnique.mockResolvedValueOnce(
      packageRecord({ isActive: false }),
    );
    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).rejects.toMatchObject({ status: 404, code: "PACKAGE_NOT_FOUND" });

    transaction.paymentReceiptUpload.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      createPaymentRequest(userId, { packageId, paymentMethodId: methodId, receiptKey }),
    ).rejects.toMatchObject({ status: 409, code: "RECEIPT_ALREADY_USED" });
  });
});

describe("admin payment catalog", () => {
  const actor = { id: "admin-1", ipAddress: "127.0.0.1" };

  it("validates and saves credit packages with normalized currency and audit details", async () => {
    transaction.creditPackage.create.mockResolvedValue(packageRecord());
    await expect(
      saveCreditPackage(
        {
          name: " Starter ",
          credits: "300",
          price: "4.25",
          currency: "usd",
        },
        undefined,
        actor,
      ),
    ).resolves.toMatchObject({ credits: "300", price: "4.25" });
    expect(transaction.creditPackage.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: "Starter",
        credits: 300n,
        price: expect.any(Prisma.Decimal),
        currency: "USD",
        isActive: true,
        sortOrder: 0,
      }),
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorId: actor.id,
          action: "CREDIT_PACKAGE_CREATED",
          entityId: packageId,
          ipAddress: actor.ipAddress,
        }),
      }),
    );
  });

  it("updates packages and refuses malformed credit or price values", async () => {
    transaction.creditPackage.update.mockResolvedValue(packageRecord());
    await saveCreditPackage(
      {
        name: "Starter",
        credits: "300",
        price: "4.25",
        currency: "USD",
        isActive: false,
        sortOrder: 2,
      },
      packageId,
      actor,
    );
    expect(transaction.creditPackage.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: packageId } }),
    );
    expect(transaction.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ action: "CREDIT_PACKAGE_UPDATED" }),
      }),
    );

    await expect(
      saveCreditPackage(
        { name: "Bad", credits: "0", price: "-1", currency: "USD" },
        undefined,
        actor,
      ),
    ).rejects.toMatchObject({ status: 400, code: "BAD_REQUEST" });
    expect(transaction.creditPackage.create).not.toHaveBeenCalled();
  });

  it("saves payment methods and audits only the transfer-detail field names", async () => {
    transaction.paymentMethod.create.mockResolvedValue(methodRecord());
    await savePaymentMethod(
      {
        name: "Bank transfer",
        logoKey: "logos/bank.png",
        transferDetails: { account: "123456", reference: "Order ID" },
        instructions: "Transfer the exact amount.",
      },
      undefined,
      actor,
    );

    expect(transaction.paymentMethod.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        name: "Bank transfer",
        logoKey: "logos/bank.png",
        transferDetails: { account: "123456", reference: "Order ID" },
      }),
    });
    expect(transaction.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "PAYMENT_METHOD_CREATED",
          details: expect.objectContaining({
            transferDetailFields: ["account", "reference"],
          }),
        }),
      }),
    );
    expect(transaction.auditLog.create.mock.calls[0]?.[0].data.details).not.toHaveProperty(
      "transferDetails",
    );
  });

  it("rejects unsafe logo keys and lists public payment data without private receipt keys", async () => {
    await expect(
      savePaymentMethod(
        {
          name: "Bank transfer",
          logoKey: "../secret.png",
          transferDetails: { account: "123456" },
          instructions: "Transfer.",
        },
        undefined,
        actor,
      ),
    ).rejects.toMatchObject({ status: 400, code: "BAD_REQUEST" });

    prismaMock.payment.findMany.mockResolvedValue([paymentRecord()]);
    await expect(listAdminPayments(PaymentStatus.PENDING)).resolves.toMatchObject([
      { hasReceipt: true, packageName: "Starter" },
    ]);
    expect(prismaMock.payment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { status: PaymentStatus.PENDING }, take: 100 }),
    );
  });

  it("maps package counts, method counts, and returns receipt keys only to the admin lookup", async () => {
    prismaMock.creditPackage.findMany.mockResolvedValue([
      { ...packageRecord(), _count: { payments: 7 } },
    ]);
    prismaMock.paymentMethod.findMany.mockResolvedValue([
      { ...methodRecord(), _count: { payments: 4 } },
    ]);
    prismaMock.payment.findUnique.mockResolvedValue({ receiptKey });

    await expect(listAdminCreditPackages()).resolves.toMatchObject([
      { purchases: 7, credits: "300" },
    ]);
    await expect(listAdminPaymentMethods()).resolves.toMatchObject([
      { purchases: 4, logoUrl: "https://cdn.test/logo.png" },
    ]);
    await expect(getAdminPaymentReceipt("payment-1")).resolves.toBe(receiptKey);

    prismaMock.payment.findUnique.mockResolvedValue({ receiptKey: null });
    await expect(getAdminPaymentReceipt("missing")).rejects.toMatchObject({
      status: 404,
      code: "RECEIPT_NOT_FOUND",
    });
  });
});
