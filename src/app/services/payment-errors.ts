import { AuthError } from "@/src/lib/auth";
import { authErrorResponse } from "@/src/lib/auth-http";

export class PaymentError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = "PAYMENT_ERROR",
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

export function paymentErrorResponse(error: unknown): Response {
  if (error instanceof AuthError) return authErrorResponse(error);
  if (error instanceof PaymentError) {
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status },
    );
  }

  console.error("Wallet or payment request failed.", error);
  return Response.json(
    { error: { code: "INTERNAL_ERROR", message: "The request could not be completed." } },
    { status: 500 },
  );
}
