import { randomBytes } from "node:crypto";
import nextEnv from "@next/env";
import { PrismaClient, UserRole } from "@prisma/client";
import { hashPassword } from "../src/lib/password.ts";

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd());

const name = process.env.INITIAL_ADMIN_NAME?.trim();
const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.INITIAL_ADMIN_PASSWORD;

if (!name || name.length < 2 || name.length > 120) {
  throw new Error("Set INITIAL_ADMIN_NAME to a name between 2 and 120 characters.");
}
if (!email || email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  throw new Error("Set INITIAL_ADMIN_EMAIL to a valid email address.");
}
if (!password || password.length < 8 || password.length > 128) {
  throw new Error("Set INITIAL_ADMIN_PASSWORD to a password between 8 and 128 characters.");
}

const prisma = new PrismaClient();

try {
  const passwordHash = await hashPassword(password);
  const referralCode = randomBytes(9).toString("base64url").toUpperCase();
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      WITH admin_lock AS MATERIALIZED (
        SELECT pg_advisory_xact_lock(721893442)
      )
      SELECT 1::integer FROM admin_lock
    `;
    const existingAdmin = await tx.user.findFirst({
      where: { role: UserRole.ADMIN },
      select: { id: true },
    });
    if (existingAdmin) {
      throw new Error("An administrator already exists. Refusing to provision another.");
    }

    await tx.user.create({
      data: {
        name,
        email,
        passwordHash,
        referralCode,
        role: UserRole.ADMIN,
      },
      select: { id: true },
    });
  });

  console.info("Initial administrator created.");
} finally {
  await prisma.$disconnect();
}
