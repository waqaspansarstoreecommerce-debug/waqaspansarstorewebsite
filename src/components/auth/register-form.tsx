"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { firebaseAuth, firestore } from "@/lib/firebase/firebase";
import { validateRegistration } from "@/validations/auth";
import { useRouter } from "next/navigation";

export function RegisterForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "success">("idle");
  const [message, setMessage] = useState("");
  const [fields, setFields] = useState<Record<string, string[]>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    const validation = validateRegistration({ fullName, email, phone, password, confirmPassword });
    if (!validation.success) {
      setStatus("error");
      setFields(validation.fields);
      setMessage("Please correct the highlighted fields.");
      return;
    }

    try {
      const credential = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
      await updateProfile(credential.user, { displayName: fullName.trim() });

      await setDoc(doc(firestore, "customers", credential.user.uid), {
        uid: credential.user.uid,
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || null,
        role: "customer",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setStatus("success");
      setMessage("Account created successfully.");
      router.push("/account");
    } catch (error) {
      setStatus("error");
      const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";

      if (code === "auth/email-already-in-use") setMessage("An account with this email already exists.");
      else if (code === "permission-denied") setMessage("Account created, but profile saving was not permitted.");
      else setMessage("Unable to create account. Please try again.");
    }
  }

  const inputClass = "h-12 w-full rounded-lg border border-sage bg-white px-4 text-sm text-charcoal";

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="grid gap-4">
        <div>
          <label htmlFor="register-name" className="mb-2 block text-sm font-semibold">Full Name *</label>
          <input id="register-name" value={fullName} onChange={(event) => setFullName(event.target.value)} className={inputClass} autoComplete="name" />
          {fields.fullName ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.fullName[0]}</p> : null}
        </div>
        <div>
          <label htmlFor="register-email" className="mb-2 block text-sm font-semibold">Email Address *</label>
          <input id="register-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} autoComplete="email" />
          {fields.email ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.email[0]}</p> : null}
        </div>
        <div>
          <label htmlFor="register-phone" className="mb-2 block text-sm font-semibold">Phone Number <span className="text-muted">(optional)</span></label>
          <input id="register-phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className={inputClass} autoComplete="tel" />
          {fields.phone ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.phone[0]}</p> : null}
        </div>
        <div>
          <label htmlFor="register-password" className="mb-2 block text-sm font-semibold">Password *</label>
          <input id="register-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} autoComplete="new-password" />
          {fields.password ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.password[0]}</p> : null}
        </div>
        <div>
          <label htmlFor="register-confirm" className="mb-2 block text-sm font-semibold">Confirm Password *</label>
          <input id="register-confirm" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} autoComplete="new-password" />
          {fields.confirmPassword ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{fields.confirmPassword[0]}</p> : null}
        </div>
      </div>

      <button type="submit" disabled={status === "loading"} className="mt-5 h-12 w-full rounded-lg bg-forest text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60">
        {status === "loading" ? "Creating account..." : "Create Account"}
      </button>

      <p role="status" aria-live="polite" className={`mt-4 text-sm font-semibold ${status === "error" ? "text-[var(--brand-danger)]" : "text-forest"}`}>{message}</p>
      <p className="mt-5 text-center text-sm text-muted">Already have an account? <Link href="/login" className="font-bold text-forest">Sign in</Link></p>
    </form>
  );
}
