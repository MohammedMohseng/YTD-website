import { UserRole, UserStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, prismaMock, cookieStore } = vi.hoisted(() => {
  const transaction = {
    systemSetting: { findUnique: vi.fn() },
    user: { findUnique: vi.fn(), create: vi.fn() },
    walletTransaction: { create: vi.fn() },
    referral: { create: vi.fn() },
    session: { create: vi.fn() },
  };
  const prismaMock = {
    $transaction: vi.fn(
      (
        action:
          | ((tx: typeof transaction) => Promise<unknown>)
          | Promise<unknown>[],
      ) =>
        Array.isArray(action)
          ? Promise.all(action)
          : action(transaction),
    ),
    $queryRaw: vi.fn(),
    authRateLimitBucket: { deleteMany: vi.fn() },
    user: {
      findUnique: transaction.user.findUnique,
      create: transaction.user.create,
      update: vi.fn(),
    },
    session: {
      create: transaction.session.create,
      findUnique: vi.fn(),
      deleteMany: vi.fn(),
    },
  };
  const cookieStore = { get: vi.fn() };
  return { transaction, prismaMock, cookieStore };
});

vi.mock("@/src/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => cookieStore),
}));

import {
  changeUserPassword,
  enforceAuthRateLimit,
  getClientAddress,
  getCurrentUser,
  loginUser,
  registerUser,
  revokeSession,
  updateUserProfile,
} from "../src/lib/auth";
import { hashPassword } from "../src/lib/password";

const userId = "6a686525-1d3c-4e8d-92eb-579ccfd8e195";
const createdUser = {
  id: userId,
  name: "Test User",
  email: "test@example.com",
  role: UserRole.USER,
  status: UserStatus.ACTIVE,
  creditBalance: 100n,
  referralCode: "INVITE-ABC",
};

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    (
      action:
        | ((tx: typeof transaction) => Promise<unknown>)
        | Promise<unknown>[],
    ) =>
      Array.isArray(action)
        ? Promise.all(action)
        : action(transaction),
  );
  prismaMock.$queryRaw.mockResolvedValue([{ attempts: 1 }]);
  prismaMock.user.findUnique.mockResolvedValue(null);
  prismaMock.user.create.mockResolvedValue(createdUser);
  prismaMock.user.update.mockResolvedValue(createdUser);
  prismaMock.session.findUnique.mockResolvedValue(null);
  prismaMock.session.deleteMany.mockResolvedValue({ count: 0 });
  prismaMock.authRateLimitBucket.deleteMany.mockResolvedValue({ count: 0 });
  transaction.systemSetting.findUnique.mockResolvedValue({ value: 100 });
  transaction.user.findUnique.mockResolvedValue(null);
  transaction.user.create.mockResolvedValue(createdUser);
  transaction.walletTransaction.create.mockResolvedValue({});
  transaction.referral.create.mockResolvedValue({});
  transaction.session.create.mockResolvedValue({});
  cookieStore.get.mockReturnValue(undefined);
});

describe("authentication rate limiting", () => {
  it("uses the first forwarded address and falls back to the real IP", () => {
    expect(
      getClientAddress(
        new Headers({ "x-forwarded-for": "203.0.113.10, 10.0.0.1" }),
      ),
    ).toBe("203.0.113.10");
    expect(getClientAddress(new Headers({ "x-real-ip": "203.0.113.20" }))).toBe(
      "203.0.113.20",
    );
    expect(getClientAddress(new Headers())).toBe("unknown");
  });

  it("updates both rate-limit buckets and rejects when either exceeds the limit", async () => {
    await enforceAuthRateLimit("login", "user@example.com", "203.0.113.10");
    expect(prismaMock.$queryRaw).toHaveBeenCalledTimes(2);
    expect(prismaMock.authRateLimitBucket.deleteMany).toHaveBeenCalledOnce();

    prismaMock.$queryRaw
      .mockResolvedValueOnce([{ attempts: 1 }])
      .mockResolvedValueOnce([{ attempts: 11 }]);
    await expect(
      enforceAuthRateLimit("login", "user@example.com", "203.0.113.10"),
    ).rejects.toMatchObject({ status: 429, code: "RATE_LIMITED" });
  });
});

describe("registration and login", () => {
  it("creates a referral-linked account, signup ledger, and session atomically", async () => {
    transaction.user.findUnique.mockImplementation(
      async ({ where }: { where: { referralCode: string } }) =>
        where.referralCode === "INVITE-123"
          ? { id: "referrer-1", status: UserStatus.ACTIVE }
          : null,
    );

    const result = await registerUser({
      name: " Test User ",
      email: " Test@Example.com ",
      password: "correct horse battery staple",
      referralCode: "invite-123",
    });

    expect(result.user).toMatchObject({
      id: userId,
      name: "Test User",
      email: "test@example.com",
      creditBalance: "100",
    });
    expect(result.sessionToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(transaction.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "test@example.com",
          referredById: "referrer-1",
          creditBalance: 100n,
        }),
      }),
    );
    expect(transaction.walletTransaction.create).toHaveBeenCalledOnce();
    expect(transaction.referral.create).toHaveBeenCalledWith({
      data: {
        referrerId: "referrer-1",
        referredUserId: userId,
        referralCodeUsed: "INVITE-123",
      },
    });
    expect(transaction.session.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId, tokenHash: expect.any(String) }),
      }),
    );
    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
  });

  it("rejects invalid registration data and invalid referral codes before account creation", async () => {
    await expect(
      registerUser({ name: "A", email: "invalid", password: "short" }),
    ).rejects.toMatchObject({ status: 400, code: "VALIDATION_ERROR" });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();

    transaction.user.findUnique.mockResolvedValue(null);
    await expect(
      registerUser({
        name: "Test User",
        email: "test@example.com",
        password: "correct horse battery staple",
        referralCode: "unknown",
      }),
    ).rejects.toMatchObject({ status: 400, code: "INVALID_REFERRAL" });
    expect(transaction.user.create).not.toHaveBeenCalled();
  });

  it("authenticates active users and rejects wrong passwords or suspended accounts", async () => {
    const passwordHash = await hashPassword("correct horse battery staple");
    prismaMock.user.findUnique.mockResolvedValue({
      ...createdUser,
      passwordHash,
    });

    await expect(
      loginUser({ email: " TEST@example.com ", password: "correct horse battery staple" }),
    ).resolves.toMatchObject({
      user: { id: userId, creditBalance: "100" },
      sessionToken: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
    expect(prismaMock.session.create).toHaveBeenCalledOnce();

    await expect(
      loginUser({ email: "test@example.com", password: "wrong password" }),
    ).rejects.toMatchObject({ status: 401, code: "INVALID_CREDENTIALS" });

    prismaMock.user.findUnique.mockResolvedValue({
      ...createdUser,
      status: UserStatus.SUSPENDED,
      passwordHash,
    });
    await expect(
      loginUser({ email: "test@example.com", password: "correct horse battery staple" }),
    ).rejects.toMatchObject({ status: 403, code: "ACCOUNT_UNAVAILABLE" });
  });
});

describe("session and profile management", () => {
  const token = "A".repeat(43);

  it("returns active session users and deletes expired sessions", async () => {
    cookieStore.get.mockReturnValue({ value: token });
    prismaMock.session.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() + 60_000),
      user: createdUser,
    });

    await expect(getCurrentUser()).resolves.toMatchObject({
      id: userId,
      creditBalance: "100",
    });

    prismaMock.session.findUnique.mockResolvedValue({
      expiresAt: new Date(Date.now() - 1),
      user: createdUser,
    });
    await expect(getCurrentUser()).resolves.toBeNull();
    expect(prismaMock.session.deleteMany).toHaveBeenCalledWith({
      where: { tokenHash: expect.any(String) },
    });
  });

  it("ignores malformed session tokens and revokes valid sessions", async () => {
    cookieStore.get.mockReturnValue({ value: "invalid-token" });
    await expect(getCurrentUser()).resolves.toBeNull();
    expect(prismaMock.session.findUnique).not.toHaveBeenCalled();

    await revokeSession("invalid-token");
    expect(prismaMock.session.deleteMany).not.toHaveBeenCalled();
    await revokeSession(token);
    expect(prismaMock.session.deleteMany).toHaveBeenCalledWith({
      where: { tokenHash: expect.any(String) },
    });
  });

  it("validates and updates profile names and rotates password hashes", async () => {
    prismaMock.user.update.mockResolvedValue({
      ...createdUser,
      name: "User Name",
    });
    await expect(
      updateUserProfile(userId, { name: "  User Name  " }),
    ).resolves.toMatchObject({ name: "User Name", creditBalance: "100" });
    expect(prismaMock.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { name: "User Name" } }),
    );
    await expect(updateUserProfile(userId, { name: "x" })).rejects.toMatchObject({
      status: 400,
      code: "INVALID_PROFILE",
    });

    const currentHash = await hashPassword("current password");
    prismaMock.user.findUnique.mockResolvedValue({ passwordHash: currentHash });
    await changeUserPassword(userId, token, {
      currentPassword: "current password",
      newPassword: "new secure password",
    });
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: { passwordHash: expect.any(String) },
    });
    expect(prismaMock.session.deleteMany).toHaveBeenCalledWith({
      where: { userId, tokenHash: { not: expect.any(String) } },
    });
  });
});
