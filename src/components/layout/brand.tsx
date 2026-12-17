import Link from "next/link";

export function BrandMark({ compact = false, storeName = "WAQAS PANSAR STORE" }: Readonly<{ compact?: boolean; storeName?: string }>) {
  return (
    <Link href="/" aria-label={`${storeName} home`} className="flex items-center gap-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold bg-forest text-sm font-bold tracking-widest text-gold" aria-hidden="true">
        WP
      </span>
      {!compact ? (
        <span className="leading-tight">
          <span className="block text-base font-bold tracking-[0.08em] text-forest">{storeName.split(" ").slice(0, -1).join(" ") || storeName}</span>
          <span className="block text-xs font-semibold tracking-[0.16em] text-gold">{storeName.split(" ").slice(-1)[0] || "STORE"}</span>
        </span>
      ) : null}
    </Link>
  );
}
