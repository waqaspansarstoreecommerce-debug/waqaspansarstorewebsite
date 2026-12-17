import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { AdminLoginForm } from "@/components/admin/admin-login-form";

export const metadata: Metadata = {
  title: "Admin Login",
  description: "Secure sign-in for WAQAS PANSAR STORE administrators.",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <AuthCard
      title="Admin Login"
      description="Sign in with your authorized administrator account."
    >
      <AdminLoginForm />
    </AuthCard>
  );
}
