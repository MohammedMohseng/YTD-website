import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const settings = [
  {
    key: "wallet.signup_bonus_credits",
    value: 100,
    isPublic: false,
  },
  {
    key: "referrals.referrer_reward_credits",
    value: 100,
    isPublic: false,
  },
  {
    key: "referrals.qualification_policy",
    value: "FIRST_APPROVED_PURCHASE",
    isPublic: false,
  },
];

const platforms = [
  { code: "ANDROID", name: "Android" },
  { code: "WINDOWS", name: "Windows" },
  { code: "LINUX", name: "Linux" },
];

const services = [
  {
    name: "YouTube video download",
    slug: "video-downloader",
    description: "Download videos only from configured authorized YouTube channels.",
    category: "VIDEO",
    pointsCost: 20n,
  },
];

try {
  await prisma.$transaction([
    ...settings.map((setting) =>
      prisma.systemSetting.upsert({
        where: { key: setting.key },
        update: {},
        create: setting,
      }),
    ),
    ...platforms.map((platform) =>
      prisma.platform.upsert({
        where: { code: platform.code },
        update: {},
        create: platform,
      }),
    ),
    ...services.map((service) =>
      prisma.service.upsert({
        where: { slug: service.slug },
        update: {},
        create: service,
      }),
    ),
  ]);
} finally {
  await prisma.$disconnect();
}
