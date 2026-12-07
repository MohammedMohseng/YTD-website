import { z } from "zod";
import { getClientAddress, requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import { saveCreditPackage } from "@/src/app/services/payment-service";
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
      throw new PaymentError(404, "Credit package not found.", "NOT_FOUND");
    }
    const creditPackage = await saveCreditPackage(
      await readJsonBody(request),
      id,
      { id: admin.id, ipAddress: getClientAddress(request.headers) },
    );
    return Response.json({ package: creditPackage });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
