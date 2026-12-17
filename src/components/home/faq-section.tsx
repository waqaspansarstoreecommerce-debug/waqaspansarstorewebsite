"use client";

import { useState } from "react";
import Link from "next/link";
import { FAQ_ITEMS } from "@/constants/faq";
import { BUSINESS_CONFIG } from "@/config/business";
import { FAQAccordionItem } from "./faq-item";

export function FAQSection() {
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  function handleToggle(id: string) {
    setOpenId((current) => (current === id ? null : id));
  }

  return (
    <section className="mt-16 sm:mt-20" aria-labelledby="faq-title">
      <div className="grid gap-8 lg:grid-cols-[0.35fr_0.65fr] lg:gap-12">
        <header>
          <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-gold">
            Frequently Asked Questions
          </p>
          <h2 id="faq-title" className="text-balance text-3xl font-bold tracking-tight text-forest sm:text-4xl">
            Questions Customers Ask
          </h2>
          <p className="mt-4 max-w-md text-base leading-7 text-muted">
            Find clear information about shopping, products and customer support.
          </p>
          <Link
            href="/contact"
            className="mt-5 inline-flex text-sm font-bold text-forest underline decoration-gold decoration-2 underline-offset-8"
          >
            Contact Customer Support
          </Link>
          <a
            href={`mailto:${BUSINESS_CONFIG.email}`}
            className="mt-3 block text-sm text-muted hover:text-forest"
          >
            {BUSINESS_CONFIG.email}
          </a>
        </header>

        <div className="overflow-hidden rounded-xl border border-sage-light bg-white px-5 shadow-[var(--shadow-sm)] sm:px-6">
          {FAQ_ITEMS.map((item) => (
            <FAQAccordionItem
              key={item.id}
              item={item}
              isOpen={openId === item.id}
              onToggle={handleToggle}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
