import type { ReactNode } from "react";
import Link from "next/link";
import { POLICY_NAVIGATION } from "@/config/navigation";

interface PolicyPageProps {
  title: string;
  description: string;
  currentHref: string;
  ownerConfirmations: string[];
  children: ReactNode;
}

export function PolicyPage({
  title,
  description,
  currentHref,
  ownerConfirmations,
  children,
}: Readonly<PolicyPageProps>) {
  return (
    <main className="mx-auto w-full max-w-4xl py-2">
      <header className="mb-8">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-gold">
          WAQAS PANSAR STORE
        </p>
        <h1 className="mt-2 text-3xl font-bold leading-tight text-forest sm:text-4xl">
          {title}
        </h1>
        <p className="mt-4 text-base leading-7 text-muted">{description}</p>
      </header>

      <aside
        aria-labelledby="policy-owner-confirmations"
        className="mb-8 rounded-xl border border-amber-300 bg-amber-50 p-5 text-amber-950"
      >
        <h2 id="policy-owner-confirmations" className="text-base font-bold">
          Owner confirmation required before publication
        </h2>
        <p className="mt-2 text-sm leading-6">
          The items below are business-specific and have not yet been confirmed.
          Please complete them before treating this policy as final.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-6">
          {ownerConfirmations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </aside>

      <article className="space-y-8 text-base leading-7 text-muted [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:leading-snug [&_h2]:text-forest [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_li]:pl-1">
        {children}
      </article>

      <nav
        aria-label="Customer policies"
        className="mt-12 border-t border-sage-light pt-6"
      >
        <h2 className="text-lg font-bold text-forest">Related policies</h2>
        <ul className="mt-4 flex flex-wrap gap-3">
          {POLICY_NAVIGATION.map((policy) => (
            <li key={policy.href}>
              <Link
                href={policy.href}
                aria-current={policy.href === currentHref ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-full border px-4 py-2 text-sm font-semibold transition ${
                  policy.href === currentHref
                    ? "border-forest bg-forest text-white"
                    : "border-sage text-forest hover:bg-cream"
                }`}
              >
                {policy.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
