import Link from "next/link";
import { BrandMark } from "./brand";
import { POLICY_NAVIGATION, PRIMARY_NAVIGATION } from "@/config/navigation";
import { getPublicStoreSettings } from "@/services/public-store-settings.service";

function safeHttpUrl(value: string): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export async function Footer() {
  const settings = await getPublicStoreSettings();
  const socialLinks = [
    { label: "Facebook", href: safeHttpUrl(settings.social.facebook) },
    { label: "Instagram", href: safeHttpUrl(settings.social.instagram) },
    { label: "TikTok", href: safeHttpUrl(settings.social.tiktok) },
    { label: "YouTube", href: safeHttpUrl(settings.social.youtube) },
    { label: "Pinterest", href: safeHttpUrl(settings.social.pinterest) },
    { label: "LinkedIn", href: safeHttpUrl(settings.social.linkedin) },
    { label: "Threads", href: safeHttpUrl(settings.social.threads) },
  ].filter((social): social is { label: string; href: string } => Boolean(social.href));

  const address = [
    settings.address.shopNumber ? (settings.address.shopNumber.startsWith("Shop") ? settings.address.shopNumber : `Shop #${settings.address.shopNumber}`) : "",
    settings.address.market,
    settings.address.area,
    settings.address.city,
    settings.address.country,
  ].filter(Boolean).join(" ").trim();

  return (
    <footer className="mt-auto bg-forest-dark text-white">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="mb-5 [&_span]:text-white [&_span:last-child]:text-gold-light">
            <BrandMark storeName={settings.general.storeName} />
          </div>
          <p className="max-w-xs text-sm leading-7 text-white/75">
            {settings.general.storeDescription || "Premium herbal, natural and pansar products selected for everyday wellness."}
          </p>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold tracking-[0.14em] text-gold-light">Quick Links</h2>
          <ul className="grid gap-3 text-sm text-white/80">
            {PRIMARY_NAVIGATION.map((item) => <li key={item.href}><Link className="hover:text-gold-light" href={item.href}>{item.label}</Link></li>)}
          </ul>
        </div>

        <div>
          <h2 className="mb-4 text-sm font-bold tracking-[0.14em] text-gold-light">Customer Service</h2>
          <ul className="grid gap-3 text-sm text-white/80">
            {POLICY_NAVIGATION.map((item) => <li key={item.href}><Link className="hover:text-gold-light" href={item.href}>{item.label}</Link></li>)}
            <li><Link className="hover:text-gold-light" href="/contact">Contact Us</Link></li>
          </ul>
        </div>

        <div className="min-w-0">
          <h2 className="mb-4 text-sm font-bold tracking-[0.14em] text-gold-light">Contact</h2>
          <address className="grid min-w-0 gap-3 not-italic text-sm leading-6 text-white/80 [overflow-wrap:anywhere]">
            {address ? <span>{address}</span> : null}
            {settings.contact.businessEmail ? <a className="hover:text-gold-light" href={`mailto:${settings.contact.businessEmail}`}>{settings.contact.businessEmail}</a> : null}
            {settings.contact.businessPhone ? <a className="hover:text-gold-light" href={`tel:+${settings.contact.businessPhone.replace(/[^0-9]/g, "")}`}>{settings.contact.businessPhone}</a> : null}
            {safeHttpUrl(settings.general.websiteUrl) ? <a className="hover:text-gold-light" href={safeHttpUrl(settings.general.websiteUrl) || "/"}>{settings.general.websiteUrl}</a> : null}
          </address>
          <ul className="mt-5 flex flex-wrap gap-3" aria-label="Social media">
            {socialLinks.map((social) => (
              <li key={social.label}><a className="text-xs text-gold-light underline-offset-4 hover:underline" href={social.href} target="_blank" rel="noopener noreferrer">{social.label}</a></li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2 px-4 py-5 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="flex items-center gap-2">
            © 2027 {settings.general.storeName}. All rights reserved.
            <Link
              href="/admin/login"
              aria-label="Admin login"
              title="Admin login"
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-gold-light transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-light"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                className="h-4 w-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3 19 6v5c0 4.7-3 8-7 10-4-2-7-5.3-7-10V6l7-3Z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m9 12 2 2 4-4"
                />
              </svg>
            </Link>
          </p>
          <p>Natural wellness. Trusted care.</p>
        </div>
      </div>
    </footer>
  );
}
