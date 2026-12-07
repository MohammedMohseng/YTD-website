import { AuthError } from "../src/lib/auth";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { authMocks, paymentMocks, storageMocks } = vi.hoisted(() => ({
  authMocks: {
    requireUser: vi.fn(),
    requireAdminUser: vi.fn(),
    getClientAddress: vi.fn(() => "198.51.100.10"),
  },
  paymentMocks: {
    getPaymentSetup: vi.fn(),
    createPaymentRequest: vi.fn(),
    createPaymentReceiptUpload: vi.fn(),
    reviewPayment: vi.fn(),
    getAdminPaymentReceipt: vi.fn(),
  },
  storageMocks: {
    getPaymentReceiptObject: vi.fn(),
  },
}));

vi.mock("@/src/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/src/lib/auth")>();
  return { ...actual, ...authMocks };
});
vi.mock("@/src/app/services/payment-service", () => paymentMocks);
vi.mock("@/src/lib/storage", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/src/lib/storage")>();
  return { ...actual, ...storageMocks };
});

import {
  GET as getPayments,
  POST as postPayment,
} from "../src/app/api/account/payments/route";
import { POST as postReceiptUpload } from "../src/app/api/account/payments/receipt-upload/route";
import { PATCH as patchPayment } from "../src/app/api/admin/payments/[id]/route";
import { GET as getPaymentReceipt } from "../src/app/api/admin/payments/[id]/receipt/route";

const user = {
  id: "6a686525-1d3c-4e8d-92eb-579ccfd8e195",
  name: "Test User",
  email: "test@example.com",
};

beforeEach(() => {
  vi.clearAllMocks();
  authMocks.requireUser.mockResolvedValue(user);
  authMocks.requireAdminUser.mockResolvedValue({ ...user, id: "admin-1" });
  paymentMocks.getPaymentSetup.mockResolvedValue({ packages: [], payments: [] });
  paymentMocks.createPaymentRequest.mockResolvedValue({ id: "payment-1" });
  paymentMocks.createPaymentReceiptUpload.mockResolvedValue({
    key: "payment-receipts/user/receipt.png",
  });
  paymentMocks.reviewPayment.mockResolvedValue({ id: "payment-1" });
  paymentMocks.getAdminPaymentReceipt.mockResolvedValue(
    "payment-receipts/verified/receipt.png",
  );
  storageMocks.getPaymentReceiptObject.mockResolvedValue({
    Body: {
      transformToWebStream: () =>
        new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array([1, 2, 3]));
            controller.close();
          },
        }),
    },
    ContentType: "image/png",
    ContentLength: 3,
  });
});

describe("account payment routes", () => {
  it("returns private no-store setup for the authenticated account", async () => {
    const response = await getPayments();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(paymentMocks.getPaymentSetup).toHaveBeenCalledWith(user.id);
  });

  it("binds payment requests and receipt uploads to the authenticated user", async () => {
    const body = {
      packageId: "package-id",
      paymentMethodId: "method-id",
      receiptKey: "payment-receipts/user/receipt.png",
    };
    const paymentResponse = await postPayment(
      new Request("http://localhost/api/account/payments", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    );
    const uploadResponse = await postReceiptUpload(
      new Request("http://localhost/api/account/payments/receipt-upload", {
        method: "POST",
        body: JSON.stringify({ contentType: "image/png", fileSize: 100 }),
      }),
    );

    expect(paymentResponse.status).toBe(201);
    expect(paymentMocks.createPaymentRequest).toHaveBeenCalledWith(user.id, body);
    expect(uploadResponse.status).toBe(201);
    expect(paymentMocks.createPaymentReceiptUpload).toHaveBeenCalledWith(
      user.id,
      { contentType: "image/png", fileSize: 100 },
    );
  });

  it("returns authentication errors without calling payment services", async () => {
    authMocks.requireUser.mockRejectedValue(
      new AuthError(401, "Please sign in.", "UNAUTHENTICATED"),
    );

    const response = await getPayments();

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      error: { code: "UNAUTHENTICATED" },
    });
    expect(paymentMocks.getPaymentSetup).not.toHaveBeenCalled();
  });
});

describe("admin payment review route", () => {
  it("requires a UUID and invokes review with the admin identity and client address", async () => {
    const invalid = await patchPayment(
      new Request("http://localhost/api/admin/payments/not-a-uuid", {
        method: "PATCH",
        body: JSON.stringify({ action: "approve" }),
      }),
      { params: Promise.resolve({ id: "not-a-uuid" }) },
    );
    expect(invalid.status).toBe(404);
    expect(paymentMocks.reviewPayment).not.toHaveBeenCalled();

    const paymentId = "9a7ceaa7-dfa9-4ad0-9ec8-0dafabbf5e73";
    const response = await patchPayment(
      new Request(`http://localhost/api/admin/payments/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      }),
      { params: Promise.resolve({ id: paymentId }) },
    );

    expect(response.status).toBe(200);
    expect(paymentMocks.reviewPayment).toHaveBeenCalledWith(
      paymentId,
      "admin-1",
      "198.51.100.10",
      { action: "approve" },
    );
  });

  it("serves receipts only to admins with private non-sniffable response headers", async () => {
    const paymentId = "9a7ceaa7-dfa9-4ad0-9ec8-0dafabbf5e73";
    const request = new Request(
      `http://localhost/api/admin/payments/${paymentId}/receipt`,
    );
    const response = await getPaymentReceipt(request, {
      params: Promise.resolve({ id: paymentId }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(paymentMocks.getAdminPaymentReceipt).toHaveBeenCalledWith(paymentId);
    expect(storageMocks.getPaymentReceiptObject).toHaveBeenCalledWith(
      "payment-receipts/verified/receipt.png",
    );

    authMocks.requireAdminUser.mockRejectedValue(
      new AuthError(401, "Please sign in.", "UNAUTHENTICATED"),
    );
    const unauthorized = await getPaymentReceipt(request, {
      params: Promise.resolve({ id: paymentId }),
    });
    expect(unauthorized.status).toBe(401);
    expect(storageMocks.getPaymentReceiptObject).toHaveBeenCalledOnce();
  });
});
