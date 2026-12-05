import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { Prisma, UserRole, UserStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { hashPassword, verifyPassword } from "@/src/lib/password";
import type { ApiErrorCode } from "@/src/shared/api-error";

export const SESSION_COOKIE = "digitalhub_session";
export const SESSION_LIFETIME_SECONDS = 7 * 24 * 60 * 60;

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 10;

const signUpSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(320),
  password: z.string().min(8).max(128),
  referralCode: z.string().trim().min(1).max(24).optional(),
});

const signInSchema = z.object({
  email: z.string().trim().email().max(320),
  password: z.string().min(1).max(128),
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(120),
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  creditBalance: string;
  referralCode: string;
};

export class AuthError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;

  constructor(status: number, message: string, code: ApiErrorCode = "INTERNAL_ERROR") {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

function asAuthUser(user: {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  creditBalance: bigint;
  referralCode: string;
}): AuthUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    creditBalance: user.creditBalance.toString(),
    referralCode: user.referralCode,
  };
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function newReferralCode(): string {
  return randomBytes(9).toString("base64url").toUpperCase();
}

function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function getClientAddress(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  const address = forwardedFor?.split(",")[0]?.trim();
  return address || headers.get("x-real-ip")?.trim() || "unknown";
}

export async function enforceAuthRateLimit(
  scope: "login" | "register",
  identifier: string,
  clientAddress: string,
): Promise<void> {
  const bucketKeys = [
    createHash("sha256")
      .update(`${scope}\u0000identifier\u0000${identifier.toLowerCase()}`)
      .digest("hex"),
    createHash("sha256")
      .update(`${scope}\u0000address\u0000${clientAddress}`)
      .digest("hex"),
  ];
  const now = new Date();
  const cutoff = new Date(now.getTime() - RATE_LIMIT_WINDOW_MS);
  const staleBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const buckets = await Promise.all(
    bucketKeys.map(
      (bucketKey) => prisma.$queryRaw<{ attempts: number }[]>`
      INSERT INTO "AuthRateLimitBucket" ("key", "windowStartedAt", "attempts", "updatedAt")
      VALUES (${bucketKey}, ${now}, 1, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "windowStartedAt" = CASE
          WHEN "AuthRateLimitBucket"."windowStartedAt" <= ${cutoff}
            THEN EXCLUDED."windowStartedAt"
          ELSE "AuthRateLimitBucket"."windowStartedAt"
        END,
        "attempts" = CASE
          WHEN "AuthRateLimitBucket"."windowStartedAt" <= ${cutoff}
            THEN 1
          ELSE "AuthRateLimitBucket"."attempts" + 1
        END,
        "updatedAt" = EXCLUDED."updatedAt"
      RETURNING "attempts"
    `,
    ),
  );

  await prisma.authRateLimitBucket.deleteMany({
    where: { windowStartedAt: { lt: staleBefore } },
  });

  if (
    buckets.some(
      (rows) =>
        (rows[0]?.attempts ?? RATE_LIMIT_MAX_ATTEMPTS + 1) >
        RATE_LIMIT_MAX_ATTEMPTS,
    )
  ) {
    throw new AuthError(429, "Too many attempts. Try again in 15 minutes.", "RATE_LIMITED");
  }
}

export async function registerUser(input: unknown): Promise<{
  user: AuthUser;
  sessionToken: string;
}> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success)
    throw new AuthError(400, "Check the name, email, and password.", "VALIDATION_ERROR");

  const name = parsed.data.name;
  const email = normalizeEmail(parsed.data.email);
  const passwordHash = await hashPassword(parsed.data.password);
  const sessionToken = newSessionToken();
  const sessionExpiresAt = new Date(
    Date.now() + SESSION_LIFETIME_SECONDS * 1000,
  );

  try {
    const user = await prisma.$transaction(async (tx) => {
      const setting = await tx.systemSetting.findUnique({
        where: { key: "wallet.signup_bonus_credits" },
        select: { value: true },
      });
      if (
        !setting ||
        typeof setting.value !== "number" ||
        !Number.isSafeInteger(setting.value) ||
        setting.value <= 0
      ) {
        throw new AuthError(503, "Registration is temporarily unavailable.", "SERVICE_UNAVAILABLE");
      }

      const bonus = BigInt(setting.value);
      const referralCodeUsed = parsed.data.referralCode?.toUpperCase();
      const referrer = referralCodeUsed
        ? await tx.user.findUnique({
            where: { referralCode: referralCodeUsed },
            select: { id: true, status: true },
          })
        : null;

      if (
        referralCodeUsed &&
        (!referrer || referrer.status !== UserStatus.ACTIVE)
      ) {
        throw new AuthError(400, "That referral code is not valid.", "INVALID_REFERRAL");
      }

      let referralCode: string | null = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const candidate = newReferralCode();
        const collision = await tx.user.findUnique({
          where: { referralCode: candidate },
          select: { id: true },
        });
        if (!collision) {
          referralCode = candidate;
          break;
        }
      }
      if (!referralCode)
        throw new AuthError(503, "Could not create an account. Try again.", "REGISTRATION_FAILED");

      const createdUser = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
          referralCode,
          creditBalance: bonus,
          referredById: referrer?.id,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          creditBalance: true,
          referralCode: true,
        },
      });

      await tx.walletTransaction.create({
        data: {
          userId: createdUser.id,
          amount: bonus,
          type: "SIGNUP_BONUS",
          referenceType: "USER",
          referenceId: createdUser.id,
          idempotencyKey: `signup:${createdUser.id}`,
          description: "New account registration bonus",
        },
      });

      if (referrer && referralCodeUsed) {
        await tx.referral.create({
          data: {
            referrerId: referrer.id,
            referredUserId: createdUser.id,
            referralCodeUsed,
          },
        });
      }

      await tx.session.create({
        data: {
          tokenHash: hashToken(sessionToken),
          userId: createdUser.id,
          expiresAt: sessionExpiresAt,
        },
      });

      return createdUser;
    });

    return { user: asAuthUser(user), sessionToken };
  } catch (error) {
    if (error instanceof AuthError) throw error;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const target = error.meta?.target;
      const fields = Array.isArray(target)
        ? target.join(",")
        : String(target ?? "");
      if (fields.toLowerCase().includes("email")) {
        throw new AuthError(409, "An account with this email already exists.", "EMAIL_ALREADY_EXISTS");
      }
      throw new AuthError(503, "Could not create an account. Try again.", "REGISTRATION_FAILED");
    }
    throw error;
  }
}

export async function loginUser(input: unknown): Promise<{
  user: AuthUser;
  sessionToken: string;
}> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success)
    throw new AuthError(400, "Enter a valid email and password.", "VALIDATION_ERROR");

  const user = await prisma.user.findUnique({
    where: { email: normalizeEmail(parsed.data.email) },
  });
  if (
    !user?.passwordHash ||
    !(await verifyPassword(parsed.data.password, user.passwordHash))
  ) {
    throw new AuthError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }
  if (user.status !== UserStatus.ACTIVE) {
    throw new AuthError(403, "This account is currently unavailable.", "ACCOUNT_UNAVAILABLE");
  }

  const sessionToken = newSessionToken();
  await prisma.session.create({
    data: {
      tokenHash: hashToken(sessionToken),
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_LIFETIME_SECONDS * 1000),
    },
  });

  return { user: asAuthUser(user), sessionToken };
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;

  const tokenHash = hashToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          creditBalance: true,
          referralCode: true,
        },
      },
    },
  });

  if (!session) return null;
  if (
    session.expiresAt <= new Date() ||
    session.user.status !== UserStatus.ACTIVE
  ) {
    await prisma.session.deleteMany({ where: { tokenHash } });
    return null;
  }

  return asAuthUser(session.user);
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthError(401, "Sign in to continue.", "UNAUTHENTICATED");
  return user;
}

export async function requireAdminUser(): Promise<AuthUser> {
  const user = await requireUser();
  if (user.role !== UserRole.ADMIN)
    throw new AuthError(403, "Administrator access is required.", "FORBIDDEN");
  return user;
}

export async function revokeSession(token: string): Promise<void> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export async function updateUserProfile(
  userId: string,
  input: unknown,
): Promise<AuthUser> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success)
    throw new AuthError(400, "Enter a name between 2 and 120 characters.", "INVALID_PROFILE");

  const user = await prisma.user.update({
    where: { id: userId },
    data: { name: parsed.data.name },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      creditBalance: true,
      referralCode: true,
    },
  });
  return asAuthUser(user);
}

export async function changeUserPassword(
  userId: string,
  sessionToken: string,
  input: unknown,
): Promise<void> {
  const parsed = passwordChangeSchema.safeParse(input);
  if (!parsed.success) {
    throw new AuthError(
      400,
      "The new password must be between 8 and 128 characters.",
      "INVALID_PASSWORD",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (
    !user?.passwordHash ||
    !(await verifyPassword(parsed.data.currentPassword, user.passwordHash))
  ) {
    throw new AuthError(400, "The current password is incorrect.", "INVALID_CURRENT_PASSWORD");
  }

  const passwordHash = await hashPassword(parsed.data.newPassword);
  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.session.deleteMany({
      where: { userId, tokenHash: { not: hashToken(sessionToken) } },
    }),
  ]);
}
