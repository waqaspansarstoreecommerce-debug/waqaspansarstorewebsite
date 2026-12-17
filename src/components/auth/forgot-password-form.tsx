"use client";

import { useState, type FormEvent } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { firebaseAuth } from "@/lib/firebase/firebase";
import { validateEmail } from "@/validations/auth";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    if (!validateEmail(email)) {
      setStatus("error");
      setMessage("Enter a valid email address.");
      return;
    }

    try {
      await sendPasswordResetEmail(firebaseAuth, email.trim());
      setStatus("success");
      setMessage("If a matching account exists, password reset instructions will be sent.");
    } catch (error) {
      setStatus("error");
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";

      if (code === "auth/invalid-email") setMessage("Enter a valid email address.");
      else if (code === "auth/too-many-requests") setMessage("Too many requests. Please try again later.");
      else setMessage("Unable to start the password reset process. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label htmlFor="reset-email" className="mb-2 block text-sm font-semibold">Email Address *</label>
      <input id="reset-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full rounded-lg border border-sage bg-white px-4 text-sm" autoComplete="email" />
      <button type="submit" disabled={status === "loading"} className="mt-5 h-12 w-full rounded-lg bg-forest text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60">
        {status === "loading" ? "Sending..." : "Send Reset Instructions"}
      </button>
      <p role="status" aria-live="polite" className={`mt-4 text-sm font-semibold ${status === "error" ? "text-[var(--brand-danger)]" : "text-forest"}`}>{message}</p>
    </form>
  );
}
