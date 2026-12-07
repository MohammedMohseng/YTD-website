import { requireAdminUser } from "@/src/lib/auth";
import { z } from "zod";
import {
  getPaymentReceiptObject,
} from "@/src/lib/storage";
import {
  getAdminPaymentReceipt,
} from "@/src/app/services/payment-service";
import {
  PaymentError,
  paymentErrorResponse,
} from "@/src/app/services/payment-errors";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminUser();
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new PaymentError(404, "Payment receipt not found.", "RECEIPT_NOT_FOUND");
    }
    const key = await getAdminPaymentReceipt(id);
    const object = await getPaymentReceiptObject(key);
    if (!object.Body) {
      throw new PaymentError(404, "Payment receipt not found.", "RECEIPT_NOT_FOUND");
    }

    return new Response(object.Body.transformToWebStream(), {
      headers: {
        "Content-Type": object.ContentType ?? "application/octet-stream",
        ...(object.ContentLength !== undefined
          ? { "Content-Length": String(object.ContentLength) }
          : {}),
        "Content-Disposition": "inline; filename=\"payment-receipt\"",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
