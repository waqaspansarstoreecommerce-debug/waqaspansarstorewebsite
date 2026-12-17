"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/auth-context";

interface AdminAuthShellProps {
  children: React.ReactNode;
}

type AuthorizationState = "loading" | "authorized" | "unauthenticated" | "access-denied" | "configuration-unavailable" | "invalid-session";

export function AdminAuthShell({ children }: Readonly<AdminAuthShellProps>) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<AuthorizationState>("loading");

  useEffect(() => {
    let active = true;

    async function verifyAdmin() {
      if (authLoading) return;

      if (!user) {
        setState("unauthenticated");
        router.replace("/admin/login");
        return;
      }

      try {
        const token = await user.getIdToken();
        const response = await fetch("/api/admin/session", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as {
          authorized?: boolean;
          reason?: "unauthenticated" | "admin-configuration-unavailable" | "access-denied" | "invalid-session";
        };

        if (!active) return;

        if (response.status === 503 || result.reason === "admin-configuration-unavailable") {
          setState("configuration-unavailable");
        } else if (response.status === 403 || result.reason === "access-denied") {
          setState("access-denied");
        } else if (response.status === 401) {
          setState(result.reason === "invalid-session" ? "invalid-session" : "unauthenticated");
          if (result.reason === "unauthenticated") router.replace("/admin/login");
        } else if (response.ok && result.authorized) {
          setState("authorized");
        } else {
          setState("invalid-session");
        }
      } catch {
        if (active) setState("invalid-session");
      }
    }

    void verifyAdmin();
    return () => {
      active = false;
    };
  }, [authLoading, user, router]);

  if (state === "loading") {
    return <main className="grid min-h-screen place-items-center bg-cream px-6"><p className="text-sm font-semibold text-forest">Verifying admin access...</p></main>;
  }

  if (state === "configuration-unavailable") {
    return (
      <main className="grid min-h-screen place-items-center bg-cream px-6">
        <section className="max-w-xl rounded-xl border border-sage-light bg-white p-8 text-center shadow-[var(--shadow-sm)]">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Admin Configuration</p>
          <h1 className="mt-3 text-3xl font-bold text-forest">Admin Dashboard Unavailable</h1>
          <p className="mt-4 text-sm leading-7 text-muted">
            Firebase Admin credentials or server configuration are unavailable. Set FIREBASE_ADMIN_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS to a server-side service-account JSON file, or set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY. Never expose these values with a NEXT_PUBLIC_ prefix.
          </p>
          <Link href="/" className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-forest px-5 text-sm font-bold text-white">Return to Website</Link>
        </section>
      </main>
    );
  }

  if (state === "access-denied") {
    return (
      <main className="grid min-h-screen place-items-center bg-cream px-6">
        <section className="max-w-xl rounded-xl border border-sage-light bg-white p-8 text-center">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Access Denied</p>
          <h1 className="mt-3 text-3xl font-bold text-forest">Administrator Access Required</h1>
          <p className="mt-4 text-sm leading-7 text-muted">This account does not have the required Firebase <strong>admin: true</strong> custom claim.</p>
          <Link href="/admin/login" className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-forest px-5 text-sm font-bold text-white">Admin Sign In</Link>
        </section>
      </main>
    );
  }

  if (state === "unauthenticated") {
    return null;
  }

  if (state === "invalid-session") {
    return (
      <main className="grid min-h-screen place-items-center bg-cream px-6">
        <section className="max-w-xl rounded-xl border border-sage-light bg-white p-8 text-center">
          <h1 className="text-3xl font-bold text-forest">Session Verification Failed</h1>
          <p className="mt-4 text-sm text-muted">Sign in again before requesting admin access.</p>
          <Link href="/admin/login" className="mt-6 inline-flex h-11 items-center justify-center rounded-lg bg-forest px-5 text-sm font-bold text-white">Admin Sign In</Link>
        </section>
      </main>
    );
  }

  return <>{children}</>;
}
