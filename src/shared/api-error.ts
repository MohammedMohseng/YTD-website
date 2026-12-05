export const API_ERROR_CODES = [
  "RATE_LIMITED",
  "VALIDATION_ERROR",
  "SERVICE_UNAVAILABLE",
  "INVALID_REFERRAL",
  "REGISTRATION_FAILED",
  "EMAIL_ALREADY_EXISTS",
  "INVALID_CREDENTIALS",
  "ACCOUNT_UNAVAILABLE",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "INVALID_PROFILE",
  "INVALID_PASSWORD",
  "INVALID_CURRENT_PASSWORD",
  "BODY_TOO_LARGE",
  "INVALID_JSON",
  "BAD_REQUEST",
  "NOT_FOUND",
  "CONFLICT",
  "INTERNAL_ERROR",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ApiErrorResponse = {
  error: {
    code: ApiErrorCode;
    message: string;
  };
};
