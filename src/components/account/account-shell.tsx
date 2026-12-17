"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/context/auth-context";

const accountNavigation = [
  { label: "Dashboard", href: "/account" },
  { label: "My Orders", href: "/account/orders" },
  { label: "My Wishlist", href: "/wishlist" },
  { label: "Profile Settings", href: "/account/profile" },
];

export function AccountShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading) {
    return <p className="py-12 text-center text-sm text-muted" role="status">Loading account...</p>;
  }

  if (!user) {
    return <p className="py-12 text-center text-sm text-muted" role="status">Redirecting to login...</p>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <aside className="h-fit rounded-xl border border-sage-light bg-cream p-4 lg:sticky lg:top-24">
        <p className="text-sm font-bold text-forest">{user.displayName || "Customer Account"}</p>
        <p className="mt-1 truncate text-xs text-muted">{user.email}</p>

        <nav className="mt-5 grid gap-1" aria-label="Customer account navigation">
          {accountNavigation.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${active ? "bg-forest text-white" : "text-charcoal hover:bg-white"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => void logout().then(() => router.replace("/login"))}
          className="mt-5 h-10 w-full rounded-lg border border-sage bg-white text-sm font-bold text-forest"
        >
          Logout
        </button>
      </aside>

      <main className="min-w-0">{children}</main>
    </div>
  );
}
