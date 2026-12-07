import { getClientAddress, requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import {
  listAdminPaymentMethods,
  savePaymentMethod,
} from "@/src/app/services/payment-service";
import { paymentErrorResponse } from "@/src/app/services/payment-errors";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAdminUser();
    return Response.json(
      { paymentMethods: await listAdminPaymentMethods() },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return paymentErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdminUser();
    const paymentMethod = await savePaymentMethod(
      await readJsonBody(request),
      undefined,
      { id: admin.id, ipAddress: getClientAddress(request.headers) },
    );
    return Response.json({ paymentMethod }, { status: 201 });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
