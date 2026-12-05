import { describe, expect, it } from "vitest";
import { readJsonBody } from "../src/lib/auth-http";

describe("readJsonBody", () => {
  it("keeps the default request limit and allows a larger explicit limit", async () => {
    const body = JSON.stringify({ description: "x".repeat(20_000) });
    const defaultLimitRequest = new Request("http://localhost/api/auth", {
      method: "POST",
      body,
    });
    await expect(readJsonBody(defaultLimitRequest)).rejects.toMatchObject({
      status: 413,
    });

    const applicationRequest = new Request("http://localhost/api/admin/apps", {
      method: "POST",
      body,
    });
    const result = await readJsonBody(applicationRequest, 128 * 1024);
    expect(result).toEqual({ description: "x".repeat(20_000) });
  });
});
