import { redirect } from "next/navigation";
import { AppShell } from "@/src/components/app-shell";
import { getCurrentUser } from "@/src/lib/auth";

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/account/profile");
  return (
    <AppShell mode="admin" user={user}>
      {children}
    </AppShell>
  );
}
