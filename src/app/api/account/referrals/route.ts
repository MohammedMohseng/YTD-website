import { requireUser } from "@/src/lib/auth";
import { paymentErrorResponse } from "@/src/app/services/payment-errors";
import { getReferralDashboard } from "@/src/app/services/referral-service";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    return Response.json(await getReferralDashboard(user.id), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
