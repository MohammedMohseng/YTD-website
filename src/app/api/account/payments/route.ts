import { requireUser } from "@/src/lib/auth";
import { readJsonBody, authErrorResponse } from "@/src/lib/auth-http";
import {
  createPaymentRequest,
  getPaymentSetup,
} from "@/src/app/services/payment-service";
import { paymentErrorResponse } from "@/src/app/services/payment-errors";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    return Response.json(await getPaymentSetup(user.id), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const payment = await createPaymentRequest(
      user.id,
      await readJsonBody(request),
    );
    return Response.json({ payment }, { status: 201 });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
