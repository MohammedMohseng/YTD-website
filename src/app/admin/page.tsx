import type { Metadata } from "next";
import { AdminDashboard } from "@/src/components/admin-pages";
import { getAdminDashboardSummary } from "@/src/app/services/admin-dashboard-service";

export const metadata: Metadata = { title: "System overview" };

export default async function AdminHomePage() {
  const summary = await getAdminDashboardSummary();
  return <AdminDashboard summary={summary} />;
}
