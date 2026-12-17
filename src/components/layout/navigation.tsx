import Link from "next/link";
import { PRIMARY_NAVIGATION } from "@/config/navigation";

export function PrimaryNavigation({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <nav className={className} aria-label="Primary navigation">
      <ul className="flex items-center gap-7">
        {PRIMARY_NAVIGATION.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="text-sm font-semibold text-charcoal transition-colors hover:text-forest">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
