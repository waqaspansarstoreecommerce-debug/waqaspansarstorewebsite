"use client";

import { useState, type FormEvent } from "react";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("loading");
    setMessage("");

    try {
      const response = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, consent }),
      });

      const result = await response.json() as {
        success?: boolean;
        message?: string;
        error?: string;
        fields?: Record<string, string[]>;
      };

      if (!response.ok) {
        setStatus("error");
        setMessage(result.fields?.email?.[0] ?? result.fields?.consent?.[0] ?? result.error ?? "Unable to subscribe.");
        return;
      }

      setStatus("success");
      setMessage(result.message ?? "Subscription saved successfully.");
      setEmail("");
      setConsent(false);
    } catch {
      setStatus("error");
      setMessage("Unable to connect. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto mt-7 max-w-2xl">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="newsletter-email" className="sr-only">Email address</label>
        <div className="relative flex-1">
          <span className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-forest" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>
          </span>
          <input
            id="newsletter-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Enter your email address"
            className="h-12 w-full rounded-lg border border-sage bg-white pl-12 pr-4 text-sm text-charcoal placeholder:text-muted"
            aria-describedby="newsletter-status"
          />
        </div>
        <button
          type="submit"
          disabled={status === "loading"}
          className="h-12 rounded-lg bg-gold px-7 text-sm font-bold text-forest-dark transition-colors hover:bg-gold-light disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === "loading" ? "Subscribing..." : "Subscribe"}
        </button>
      </div>

      <label className="mx-auto mt-4 flex max-w-xl items-start gap-3 text-left text-xs leading-5 text-muted">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-forest"
          required
        />
        <span>By subscribing, you agree to receive updates from WAQAS PANSAR STORE. You can unsubscribe at any time.</span>
      </label>

      <p id="newsletter-status" aria-live="polite" className={`mt-4 min-h-6 text-sm font-semibold ${status === "error" ? "text-[var(--brand-danger)]" : "text-forest"}`}>
        {message}
      </p>
    </form>
  );
}
