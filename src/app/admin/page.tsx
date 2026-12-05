import type { Metadata } from "next";
import { AdminDashboard } from "@/src/components/admin-pages";

export const metadata: Metadata = { title: "System overview" };

export default function AdminHomePage() {
  return <AdminDashboard />;
}
