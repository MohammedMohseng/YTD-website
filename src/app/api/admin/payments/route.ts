import { PaymentStatus } from "@prisma/client";
import { requireAdminUser } from "@/src/lib/auth";
import { paymentErrorResponse, PaymentError } from "@/src/app/services/payment-errors";
import { listAdminPayments } from "@/src/app/services/payment-service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    await requireAdminUser();
    const status = new URL(request.url).searchParams.get("status");
    if (status && !Object.values(PaymentStatus).includes(status as PaymentStatus)) {
      throw new PaymentError(400, "Invalid payment status filter.", "BAD_REQUEST");
    }
    return Response.json(
      { payments: await listAdminPayments(status as PaymentStatus | undefined) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
