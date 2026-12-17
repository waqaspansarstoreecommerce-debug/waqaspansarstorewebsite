import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = { title: "Login", description: "Sign in to your WAQAS PANSAR STORE customer account." };

export default function LoginPage() {
  return (
    <AuthCard title="Customer Login" description="Sign in to access your account and customer features.">
      <LoginForm />
    </AuthCard>
  );
}
