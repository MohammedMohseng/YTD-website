import { getClientAddress, requireAdminUser } from "@/src/lib/auth";
import { readJsonBody } from "@/src/lib/auth-http";
import {
  listAdminCreditPackages,
  saveCreditPackage,
} from "@/src/app/services/payment-service";
import { paymentErrorResponse } from "@/src/app/services/payment-errors";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAdminUser();
    return Response.json(
      { packages: await listAdminCreditPackages() },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return paymentErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdminUser();
    const savedPackage = await saveCreditPackage(
      await readJsonBody(request),
      undefined,
      { id: admin.id, ipAddress: getClientAddress(request.headers) },
    );
    return Response.json({ package: savedPackage }, { status: 201 });
  } catch (error) {
    return paymentErrorResponse(error);
  }
}
