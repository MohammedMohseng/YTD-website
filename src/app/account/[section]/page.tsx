import type { Metadata } from "next";
import { AccountSection } from "@/src/components/account-pages";
import { requireUser } from "@/src/lib/auth";

const titles: Record<string, string> = {
  profile: "Profile",
  settings: "Settings",
  "points-wallet": "Points & wallet",
  "payments-receipts": "Payments & receipts",
  "invites-referrals": "Invites & referrals",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  return { title: titles[section] ?? "Account" };
}

export default async function AccountSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const user = await requireUser();
  return <AccountSection section={section} user={user} />;
}
