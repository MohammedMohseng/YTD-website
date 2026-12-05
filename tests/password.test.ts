import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "../src/lib/password";

describe("password hashing", () => {
  it("verifies the original password and rejects a different one", async () => {
    const storedHash = await hashPassword("correct horse battery staple");

    await expect(
      verifyPassword("correct horse battery staple", storedHash),
    ).resolves.toBe(true);
    await expect(
      verifyPassword("incorrect password", storedHash),
    ).resolves.toBe(false);
  });

  it("rejects malformed or unsupported password hashes", async () => {
    await expect(verifyPassword("password123", "plaintext")).resolves.toBe(
      false,
    );
    await expect(
      verifyPassword("password123", "scrypt$16384$8$1$not-base64$short"),
    ).resolves.toBe(false);
  });
});
