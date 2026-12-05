import type { ApiErrorCode } from "@/src/shared/api-error";

type Translator = (key: string) => string;

export type ApiErrorPayload = {
  error?: {
    code?: ApiErrorCode;
    message?: string;
  } | string;
};

export function getApiErrorMessage(
  payload: ApiErrorPayload,
  t: Translator,
  fallbackKey = "apiErrors.INTERNAL_ERROR",
): string {
  if (typeof payload.error === "object" && payload.error !== null) {
    if (payload.error.code) {
      const localized = t(`apiErrors.${payload.error.code}`);
      if (localized !== `apiErrors.${payload.error.code}`) return localized;
    }
    if (payload.error.message) return payload.error.message;
  }

  if (typeof payload.error === "string") return payload.error;
  return t(fallbackKey);
}
