import { z } from "zod";
import { requireAdminUser, getClientAddress } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import {
  PaymentError,
  paymentErrorResponse,
} from "@/src/app/services/payment-errors";
import { reviewPayment } from "@/src/app/services/payment-service";

export const runtime = "nodejs";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const reviewer = await requireAdminUser();
    const { id } = await params;
    if (!z.string().uuid().safeParse(id).success) {
      throw new PaymentError(404, "Payment request not found.", "NOT_FOUND");
    }
    const payment = await reviewPayment(
      id,
      reviewer.id,
      getClientAddress(request.headers),
      await readJsonBody(request),
    );
    return Response.json({ payment });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
