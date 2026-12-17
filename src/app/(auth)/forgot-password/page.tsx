import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Forgot Password", description: "Request password reset instructions for a WAQAS PANSAR STORE account." };

export default function ForgotPasswordPage() {
  return (
    <AuthCard title="Reset Password" description="Enter your email address to request password reset instructions.">
      <ForgotPasswordForm />
      <Link href="/login" className="mt-5 block text-center text-sm font-bold text-forest">Back to login</Link>
    </AuthCard>
  );
}
