import { redirect } from "next/navigation";
import { AppShell } from "@/src/components/app-shell";
import { getCurrentUser } from "@/src/lib/auth";

export default async function AccountLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return (
    <AppShell mode="account" user={user}>
      {children}
    </AppShell>
  );
}
