"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { signInWithEmailAndPassword } from "firebase/auth";
import { firebaseAuth } from "@/lib/firebase/firebase";
import { validateEmail } from "@/validations/auth";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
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

    try {
      await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      setStatus("success");
      setMessage("Login successful. Redirecting to your account...");
      const returnTo = new URLSearchParams(window.location.search).get("returnTo");
      router.push(returnTo === "/checkout" ? "/checkout" : "/account");
    } catch (error) {
      setStatus("error");
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";

      if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") {
        setMessage("Email or password is incorrect.");
      } else if (code === "auth/too-many-requests") {
        setMessage("Too many login attempts. Please try again later.");
      } else {
        setMessage("Unable to sign in. Please try again.");
      }
    }
  }

  const inputClass = "h-12 w-full rounded-lg border border-sage bg-white px-4 text-sm text-charcoal";

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-4">
        <div>
          <label htmlFor="login-email" className="mb-2 block text-sm font-semibold">Email Address *</label>
          <input id="login-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} autoComplete="email" />
        </div>
        <div>
          <label htmlFor="login-password" className="mb-2 block text-sm font-semibold">Password *</label>
          <input id="login-password" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} autoComplete="current-password" />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 text-sm">
        <label className="flex items-center gap-2 text-muted"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} /> Remember me</label>
        <Link href="/forgot-password" className="font-semibold text-forest">Forgot password?</Link>
      </div>

      <button type="submit" disabled={status === "loading"} className="mt-5 h-12 w-full rounded-lg bg-forest text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60">
        {status === "loading" ? "Signing in..." : "Sign In"}
      </button>

      <p role="status" aria-live="polite" className={`mt-4 text-sm font-semibold ${status === "error" ? "text-[var(--brand-danger)]" : "text-forest"}`}>{message}</p>

      <p className="mt-5 text-center text-sm text-muted">New customer? <Link href="/register" className="font-bold text-forest">Create an account</Link></p>
    </form>
  );
}
