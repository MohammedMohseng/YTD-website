import type { Metadata } from "next";
import { AuthPage } from "@/src/components/auth-page";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  return <AuthPage mode="register" />;
}
