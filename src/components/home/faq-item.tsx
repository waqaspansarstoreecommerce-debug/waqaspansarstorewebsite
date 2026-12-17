"use client";

import type { FAQItem as FAQItemType } from "@/types/faq";

interface FAQItemProps {
  item: FAQItemType;
  isOpen: boolean;
  onToggle: (id: string) => void;
}

export function FAQAccordionItem({ item, isOpen, onToggle }: Readonly<FAQItemProps>) {
  const buttonId = `faq-button-${item.id}`;
  const panelId = `faq-panel-${item.id}`;
  const isUrdu = item.language === "ur";

  return (
    <article className="border-b border-sage-light last:border-b-0">
      <h3>
        <button
          id={buttonId}
          type="button"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onClick={() => onToggle(item.id)}
          className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-bold text-forest sm:text-lg"
        >
          <span className={isUrdu ? "font-urdu text-right" : ""}>{item.question}</span>
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold/50 text-xl leading-none text-gold transition-transform duration-200"
            aria-hidden="true"
          >
            {isOpen ? "−" : "+"}
          </span>
        </button>
      </h3>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
      >
        <div className="overflow-hidden">
          <p
            dir={isUrdu ? "rtl" : "ltr"}
            lang={isUrdu ? "ur" : "en"}
            className={`pb-5 pr-12 text-sm leading-7 text-muted sm:text-base ${isUrdu ? "font-urdu text-right" : ""}`}
          >
            {item.answer}
          </p>
        </div>
      </div>
    </article>
  );
}
