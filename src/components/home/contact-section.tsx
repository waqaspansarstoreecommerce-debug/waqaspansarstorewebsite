import { ContactForm } from "./contact-form";
import { ContactIcon } from "./contact-icons";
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

function telephoneUrl(value: string): string | null {
  const digits = value.replace(/[^0-9+]/g, "").replace(/^\+/, "");
  if (!digits) return null;
  return `tel:+${digits}`;
}

function whatsappUrl(value: string): string | null {
  let digits = value.replace(/[^0-9]/g, "");
  if (!digits) return null;
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  return `https://wa.me/${digits}`;
}

export async function ContactSection() {
  const settings = await getPublicStoreSettings();
  const address = [
    settings.address.shopNumber ? (settings.address.shopNumber.startsWith("Shop") ? settings.address.shopNumber : `Shop #${settings.address.shopNumber}`) : "",
    settings.address.market,
    settings.address.area,
    settings.address.city,
    settings.address.country,
  ].filter(Boolean).join(", ").trim();

  const mapUrl = address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : null;
  const mapEmbedUrl = address ? `https://www.google.com/maps?q=${encodeURIComponent(address)}&output=embed` : null;
  const websiteUrl = safeHttpUrl(settings.general.websiteUrl);

  type ContactItem = {
    type: "location" | "phone" | "whatsapp" | "email" | "website";
    label: string;
    value: string;
    href: string;
  };

  const contactItems: ContactItem[] = [];
  if (address && mapUrl) contactItems.push({ type: "location", label: "Address", value: address, href: mapUrl });
  const phoneHref = telephoneUrl(settings.contact.businessPhone);
  if (settings.contact.businessPhone && phoneHref) contactItems.push({ type: "phone", label: "Phone", value: settings.contact.businessPhone, href: phoneHref });
  const whatsAppHref = whatsappUrl(settings.contact.whatsappNumber);
  if (settings.contact.whatsappNumber && whatsAppHref) contactItems.push({ type: "whatsapp", label: "WhatsApp", value: "Chat with us", href: whatsAppHref });
  if (settings.contact.businessEmail) contactItems.push({ type: "email", label: "Email", value: settings.contact.businessEmail, href: `mailto:${settings.contact.businessEmail}` });
  if (websiteUrl) contactItems.push({ type: "website", label: "Website", value: settings.general.websiteUrl, href: websiteUrl });

  return (
    <section className="mt-16 sm:mt-20" aria-labelledby="contact-title">
      <header className="mx-auto max-w-2xl text-center">
        <p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-gold">Contact Us</p>
        <h2 id="contact-title" className="text-balance text-3xl font-bold tracking-tight text-forest sm:text-4xl">Get in Touch</h2>
        <p className="mt-3 text-base leading-7 text-muted">Our team is available to help with product enquiries and customer support questions.</p>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-[0.72fr_1.28fr]">
        <aside className="min-w-0 rounded-xl bg-cream p-5 sm:p-7" aria-label="Business contact information">
          <h3 className="text-xl font-bold text-forest">{settings.general.storeName}</h3>
          <p className="mt-2 text-sm text-muted">Shop and customer support information</p>

          <address className="mt-6 grid gap-4 not-italic">
            {contactItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                target={item.type === "location" || item.type === "whatsapp" || item.type === "website" ? "_blank" : undefined}
                rel={item.type === "location" || item.type === "whatsapp" || item.type === "website" ? "noopener noreferrer" : undefined}
                className="group flex min-w-0 items-start gap-3 rounded-lg border border-transparent p-2 transition-colors hover:border-gold/30 hover:bg-white"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-forest shadow-[var(--shadow-sm)]">
                  <span className="h-5 w-5"><ContactIcon type={item.type} /></span>
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-bold uppercase tracking-wide text-gold">{item.label}</span>
                  <span className="mt-1 block break-words text-sm leading-6 text-charcoal group-hover:text-forest">{item.value}</span>
                </span>
              </a>
            ))}
          </address>

          {mapEmbedUrl ? <div className="mt-6 overflow-hidden rounded-xl border border-sage-light bg-white">
            <iframe
              title={`${settings.general.storeName} location`}
              src={mapEmbedUrl}
              className="h-56 w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              aria-label={`Map showing the ${settings.general.storeName} business address`}
            />
          </div> : null}
        </aside>

        <ContactForm />
      </div>

      <p className="mt-4 text-xs leading-5 text-muted">
        Jaldi jawab ke liye WhatsApp karein: 03257018470. WAQAS PANSAR STORE, Shop #128, Babar Market, Landhi, Karachi.
      </p>
    </section>
  );
}
