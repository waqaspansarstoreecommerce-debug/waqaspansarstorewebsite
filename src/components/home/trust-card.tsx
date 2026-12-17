import type { TrustItem } from "@/constants/trust";
import { TrustIcon } from "./why-choose-icons";

export function TrustCard({ item }: Readonly<{ item: TrustItem }>) {
  return (
    <article className="group rounded-xl border border-sage-light bg-white px-5 py-7 text-center shadow-[var(--shadow-sm)] transition duration-300 hover:-translate-y-1 hover:border-gold/50 hover:shadow-[var(--shadow-md)]">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-gold/40 bg-cream text-forest transition-colors duration-300 group-hover:bg-forest group-hover:text-gold-light">
        <span className="h-7 w-7">
          <TrustIcon name={item.icon} />
        </span>
      </div>
      <h3 className="mt-5 text-lg font-bold text-forest">{item.title}</h3>
      <p className="mt-3 text-sm leading-6 text-muted">{item.description}</p>
    </article>
  );
}
