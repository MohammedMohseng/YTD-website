import { z } from "zod";
import { prisma } from "@/src/lib/prisma";
import { AdminError } from "./admin-errors";

const REWARD_SETTING = "referrals.referrer_reward_credits";
const SIGNUP_SETTING = "wallet.signup_bonus_credits";
const POLICY_SETTING = "referrals.qualification_policy";
const SETTING_KEYS = [SIGNUP_SETTING, REWARD_SETTING, POLICY_SETTING] as const;
const editableSettingKeys = [SIGNUP_SETTING, REWARD_SETTING] as const;

const updateSettingSchema = z.object({
  key: z.enum(editableSettingKeys),
  value: z.string().regex(/^[1-9]\d{0,8}$/),
});

type AdminActor = { id: string; ipAddress: string };

export async function listAdminPlatformSettings() {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: [...SETTING_KEYS] } },
    select: { key: true, value: true },
  });
  const values = new Map(rows.map((row) => [row.key, row.value]));
  return SETTING_KEYS.map((key) => ({
    key,
    value: values.get(key) ?? null,
    editable: key !== POLICY_SETTING,
  }));
}

export async function updateAdminPlatformSetting(
  input: unknown,
  actor: AdminActor,
) {
  const parsed = updateSettingSchema.safeParse(input);
  if (!parsed.success) {
    throw new AdminError(400, "Enter a valid platform setting value.", "BAD_REQUEST");
  }
  const value = Number(parsed.data.value);

  return prisma.$transaction(async (tx) => {
    const previous = await tx.systemSetting.findUnique({
      where: { key: parsed.data.key },
      select: { value: true },
    });
    await tx.systemSetting.upsert({
      where: { key: parsed.data.key },
      update: { value },
      create: { key: parsed.data.key, value, isPublic: false },
    });
    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "PLATFORM_SETTING_UPDATED",
        entityType: "SystemSetting",
        entityId: parsed.data.key,
        ipAddress: actor.ipAddress,
        details: {
          key: parsed.data.key,
          previousValue: previous?.value ?? null,
          value,
        },
      },
    });
    return { key: parsed.data.key, value };
  });
}
