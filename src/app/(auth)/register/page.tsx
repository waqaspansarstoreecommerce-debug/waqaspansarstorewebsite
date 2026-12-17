import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/auth-card";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Register", description: "Create a WAQAS PANSAR STORE customer account." };

export default function RegisterPage() {
  return (
    <AuthCard title="Create Account" description="Register to manage customer features securely.">
      <RegisterForm />
    </AuthCard>
  );
}
