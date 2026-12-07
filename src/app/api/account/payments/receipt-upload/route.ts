import { requireUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import { createPaymentReceiptUpload } from "@/src/app/services/payment-service";
import { paymentErrorResponse } from "@/src/app/services/payment-errors";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const upload = await createPaymentReceiptUpload(
      user.id,
      await readJsonBody(request),
    );
    return Response.json({ upload }, { status: 201 });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
