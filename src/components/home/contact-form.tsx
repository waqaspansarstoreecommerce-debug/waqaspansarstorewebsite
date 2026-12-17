"use client";

import { useState, type FormEvent } from "react";

interface FieldErrors {
  fullName?: string[];
  email?: string[];
  phone?: string[];
  subject?: string[];
  message?: string[];
}

export function ContactForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setStatusMessage("");
    setErrors({});

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, phone, subject, message }),
      });

      const result = await response.json() as {
        success?: boolean;
        message?: string;
        error?: string;
        fields?: FieldErrors;
      };

      if (!response.ok) {
        setStatus("error");
        setErrors(result.fields ?? {});
        setStatusMessage(result.error ?? "Please check the highlighted fields.");
        return;
      }

      setStatus("success");
      setStatusMessage(result.message ?? "Your message has been submitted.");
      setFullName("");
      setEmail("");
      setPhone("");
      setSubject("");
      setMessage("");
    } catch {
      setStatus("error");
      setStatusMessage("Unable to submit your message. Please try again.");
    }
  }

  const fieldClass = "h-12 w-full rounded-lg border border-sage bg-white px-4 text-sm text-charcoal placeholder:text-muted";

  return (
    <form onSubmit={handleSubmit} noValidate className="min-w-0 rounded-xl border border-sage-light bg-white p-5 shadow-[var(--shadow-sm)] sm:p-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-1">
          <label htmlFor="contact-full-name" className="mb-2 block text-sm font-semibold text-charcoal">Full Name <span aria-hidden="true">*</span></label>
          <input id="contact-full-name" name="fullName" required value={fullName} onChange={(event) => setFullName(event.target.value)} className={fieldClass} placeholder="Your name" aria-invalid={Boolean(errors.fullName)} />
          {errors.fullName ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{errors.fullName[0]}</p> : null}
        </div>

        <div>
          <label htmlFor="contact-email" className="mb-2 block text-sm font-semibold text-charcoal">Email Address <span aria-hidden="true">*</span></label>
          <input id="contact-email" name="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} placeholder="you@example.com" aria-invalid={Boolean(errors.email)} />
          {errors.email ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{errors.email[0]}</p> : null}
        </div>

        <div>
          <label htmlFor="contact-phone" className="mb-2 block text-sm font-semibold text-charcoal">Phone Number</label>
          <input id="contact-phone" name="phone" type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className={fieldClass} placeholder="03XX XXX XXXX" aria-invalid={Boolean(errors.phone)} />
          {errors.phone ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{errors.phone[0]}</p> : null}
        </div>

        <div>
          <label htmlFor="contact-subject" className="mb-2 block text-sm font-semibold text-charcoal">Subject <span aria-hidden="true">*</span></label>
          <input id="contact-subject" name="subject" required value={subject} onChange={(event) => setSubject(event.target.value)} className={fieldClass} placeholder="How can we help?" aria-invalid={Boolean(errors.subject)} />
          {errors.subject ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{errors.subject[0]}</p> : null}
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="contact-message" className="mb-2 block text-sm font-semibold text-charcoal">Message <span aria-hidden="true">*</span></label>
          <textarea id="contact-message" name="message" required minLength={10} maxLength={3000} value={message} onChange={(event) => setMessage(event.target.value)} className="min-h-36 w-full resize-y rounded-lg border border-sage bg-white px-4 py-3 text-sm text-charcoal placeholder:text-muted" placeholder="Write your message" aria-invalid={Boolean(errors.message)} />
          {errors.message ? <p className="mt-1 text-xs text-[var(--brand-danger)]">{errors.message[0]}</p> : null}
        </div>
      </div>

      <button type="submit" disabled={status === "loading"} className="mt-5 h-12 w-full rounded-lg bg-forest text-sm font-bold text-white transition-colors hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-40">
        {status === "loading" ? "Submitting..." : "Submit Message"}
      </button>

      <p role="status" aria-live="polite" className={`mt-4 min-h-6 text-sm font-semibold ${status === "error" ? "text-[var(--brand-danger)]" : "text-forest"}`}>
        {statusMessage}
      </p>
    </form>
  );
}
