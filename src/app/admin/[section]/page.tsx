import type { Metadata } from "next";
import { AdminSection } from "@/src/components/admin-pages";
import {
  getApplicationAdminOptions,
  listAdminApplications,
  publicReleaseUrl,
} from "@/src/lib/applications";
import { isR2Configured } from "@/src/lib/storage";

const titles: Record<string, string> = {
  "payments-receipts": "Payments & receipts",
  "apps-software": "Apps & software",
  "plans-points": "Plans & points",
  "services-features": "Services & features",
  "users-referrals": "Users & referrals",
  "platform-settings": "Platform settings",
  "audit-log": "Audit log",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  return { title: titles[section] ?? "Admin" };
}

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const applicationData =
    section === "apps-software"
      ? await Promise.all([listAdminApplications(), getApplicationAdminOptions()])
      : null;
  return (
    <AdminSection
      section={section}
      applicationData={
        applicationData
          ? {
              applications: applicationData[0],
              platforms: applicationData[1].platforms,
              downloadsConfigured: publicReleaseUrl("health-check.zip") !== null,
              uploadsConfigured: isR2Configured(),
            }
          : undefined
      }
    />
  );
}
