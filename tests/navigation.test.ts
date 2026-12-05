import { describe, expect, it } from "vitest";
import { accountNavigation, adminNavigation } from "../src/lib/navigation";

describe("navigation configuration", () => {
  it("contains unique admin and account paths", () => {
    const adminPaths = adminNavigation.flatMap((group) =>
      group.items.map((item) => item.href),
    );
    const accountPaths = accountNavigation.flatMap((group) =>
      group.items.map((item) => item.href),
    );

    expect(adminPaths).toContain("/admin");
    expect(adminPaths).toContain("/admin/payments-receipts");
    expect(new Set(adminPaths).size).toBe(adminPaths.length);
    expect(accountPaths).toContain("/account/profile");
    expect(new Set(accountPaths).size).toBe(accountPaths.length);
  });
});
