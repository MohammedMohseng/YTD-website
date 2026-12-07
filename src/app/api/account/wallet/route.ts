import { requireUser } from "@/src/lib/auth";
import { getWalletSummary } from "@/src/app/services/wallet-service";
import { paymentErrorResponse } from "@/src/app/services/payment-errors";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    return Response.json(await getWalletSummary(user.id), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
