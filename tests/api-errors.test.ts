import { describe, expect, it } from "vitest";
import arabic from "../public/langs/ar.json";
import english from "../public/langs/en.json";
import { getApiErrorMessage } from "../src/lib/api-errors";
import { API_ERROR_CODES } from "../src/shared/api-error";

const arabicMessages: Record<string, string> = arabic;
const englishMessages: Record<string, string> = english;

describe("getApiErrorMessage", () => {
  it("keeps translation files aligned", () => {
    expect(Object.keys(arabic).sort()).toEqual(Object.keys(english).sort());
  });

  it("provides an English and Arabic message for every API error code", () => {
    for (const code of API_ERROR_CODES) {
      expect(english[`apiErrors.${code}`]).toBeTruthy();
      expect(arabic[`apiErrors.${code}`]).toBeTruthy();
    }
  });

  it("translates a normalized API error code with the selected language", () => {
    const payload = {
      error: {
        code: "INVALID_CREDENTIALS" as const,
        message: "Invalid email or password.",
      },
    };

    expect(getApiErrorMessage(payload, (key) => arabicMessages[key] ?? key)).toBe(
      arabic["apiErrors.INVALID_CREDENTIALS"],
    );
    expect(getApiErrorMessage(payload, (key) => englishMessages[key] ?? key)).toBe(
      english["apiErrors.INVALID_CREDENTIALS"],
    );
  });

  it("uses a localized fallback when the API response is not an error object", () => {
    expect(
      getApiErrorMessage({}, (key) => arabicMessages[key] ?? key, "apiErrors.BAD_REQUEST"),
    ).toBe(arabic["apiErrors.BAD_REQUEST"]);
  });
});
