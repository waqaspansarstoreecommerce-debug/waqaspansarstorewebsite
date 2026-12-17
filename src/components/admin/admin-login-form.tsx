"use client";

import {
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { firebaseAuth } from "@/lib/firebase/firebase";
import { validateEmail } from "@/validations/auth";

type AdminSessionResponse = {
  authorized?: boolean;
  reason?: "unauthenticated" | "admin-configuration-unavailable" | "access-denied" | "invalid-session";
};

export function AdminLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "success">("idle");
  const [message, setMessage] = useState("");
  const router = useRouter();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    if (!validateEmail(email)) {
      setStatus("error");
      setMessage("Enter a valid email address.");
      return;
    }

    if (!password) {
      setStatus("error");
      setMessage("Password is required.");
      return;
    }

    let signedIn = false;
    let verificationEmailSent = false;
    let operation: "sign-in" | "send-verification" | "verify-admin" = "sign-in";

    try {
      const credential = await signInWithEmailAndPassword(
        firebaseAuth,
        email.trim(),
        password,
      );
      signedIn = true;

      if (!credential.user.emailVerified) {
        operation = "send-verification";
        await sendEmailVerification(credential.user);
        verificationEmailSent = true;
        await signOut(firebaseAuth);
        signedIn = false;
        setPassword("");
        setStatus("success");
        setMessage(
          "Verification email sent. Check your inbox and spam folder, verify your email, then sign in again.",
        );
        return;
      }

      operation = "verify-admin";
      const token = await credential.user.getIdToken(true);
      const response = await fetch("/api/admin/session", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const result = (await response.json()) as AdminSessionResponse;

      if (response.ok && result.authorized) {
        setStatus("success");
        setMessage("Admin access verified. Opening the dashboard...");
        router.replace("/admin");
        router.refresh();
        return;
      }

      await signOut(firebaseAuth);
      signedIn = false;
      setStatus("error");

      if (response.status === 503 || result.reason === "admin-configuration-unavailable") {
        setMessage("Admin verification is not configured on the server yet.");
      } else if (response.status === 403 || result.reason === "access-denied") {
        setMessage("This account does not have the required Admin access.");
      } else {
        setMessage("Admin session verification failed. Please sign in again.");
      }
    } catch (error) {
      if (signedIn) {
        try {
          await signOut(firebaseAuth);
        } catch {
          setStatus("error");
          setMessage(
            verificationEmailSent
              ? "Verification email was sent, but sign-out could not complete. Please sign out before continuing."
              : "Admin verification failed and sign-out could not complete. Please sign out and retry.",
          );
          return;
        }
      }

      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String(error.code)
          : "";

      if (verificationEmailSent) {
        setMessage(
          "Verification email was sent, but sign-out did not complete. Please sign out before continuing.",
        );
      } else if (operation === "send-verification" && code === "auth/too-many-requests") {
        setMessage("Too many verification emails were requested. Please try again later.");
      } else if (operation === "send-verification") {
        setMessage("Unable to send the verification email. Check Firebase Auth settings and try again.");
      } else if (
        operation === "sign-in" &&
        (code === "auth/invalid-credential" ||
          code === "auth/user-not-found" ||
          code === "auth/wrong-password")
      ) {
        setMessage("Email or password is incorrect.");
      } else if (operation === "sign-in" && code === "auth/too-many-requests") {
        setMessage("Too many login attempts. Please try again later.");
      } else {
        setMessage("Unable to verify Admin access. Check the server configuration and try again.");
      }
      setStatus("error");
    }
  }

  const inputClass =
    "h-12 w-full rounded-lg border border-sage bg-white px-4 text-sm text-charcoal";

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-4">
        <div>
          <label htmlFor="admin-login-email" className="mb-2 block text-sm font-semibold">
            Email Address
          </label>
          <input
            id="admin-login-email"
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClass}
            autoComplete="username"
          />
        </div>
        <div>
          <label htmlFor="admin-login-password" className="mb-2 block text-sm font-semibold">
            Password
          </label>
          <input
            id="admin-login-password"
            type="password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className={inputClass}
            autoComplete="current-password"
          />
        </div>
      </div>

      <div className="mt-4 text-right text-sm">
        <Link href="/forgot-password" className="font-semibold text-forest">
          Forgot password?
        </Link>
      </div>

      <button
        type="submit"
        disabled={status === "loading"}
        className="mt-5 h-12 w-full rounded-lg bg-forest text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        {status === "loading" ? "Verifying Admin..." : "Sign In to Admin"}
      </button>

      <p
        role="status"
        aria-live="polite"
        className={`mt-4 text-sm font-semibold ${status === "error" ? "text-[var(--brand-danger)]" : "text-forest"}`}
      >
        {message}
      </p>
    </form>
  );
}
