import { z } from "zod";
import { getClientAddress, requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import { savePaymentMethod } from "@/src/app/services/payment-service";
import { PaymentError, paymentErrorResponse } from "@/src/app/services/payment-errors";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminUser();
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new PaymentError(404, "Payment method not found.", "NOT_FOUND");
    }
    const paymentMethod = await savePaymentMethod(
      await readJsonBody(request),
      id,
      { id: admin.id, ipAddress: getClientAddress(request.headers) },
    );
    return Response.json({ paymentMethod });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
