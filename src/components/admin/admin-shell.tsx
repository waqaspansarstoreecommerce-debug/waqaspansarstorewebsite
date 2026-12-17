"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { ADMIN_NAVIGATION } from "./admin-navigation";

export function AdminShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  return (
    <div className="min-h-screen bg-cream">
      <div className="grid min-h-screen lg:grid-cols-[260px_1fr]">
        {menuOpen ? <button type="button" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-40 bg-forest-dark/60 lg:hidden" aria-label="Close admin menu" /> : null}
        <aside className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] overflow-y-auto border-r border-sage-light bg-forest px-4 py-5 text-white shadow-xl transition-transform duration-300 ease-in-out lg:static lg:z-auto lg:w-auto lg:max-w-none lg:translate-x-0 lg:shadow-none ${menuOpen ? "visible translate-x-0" : "invisible -translate-x-full lg:visible"}`}>
          <div className="flex items-center justify-between">
            <Link href="/admin" onClick={() => setMenuOpen(false)} className="flex items-center gap-3 px-2">
            <span className="grid h-11 w-11 place-items-center rounded-full border border-gold text-sm font-bold text-gold">WP</span>
            <span>
              <span className="block text-sm font-bold">WAQAS PANSAR</span>
              <span className="block text-xs text-gold-light">Admin</span>
            </span>
            </Link>
            <button type="button" onClick={() => setMenuOpen(false)} className="grid h-10 w-10 place-items-center rounded-lg border border-white/30 text-xl text-white lg:hidden" aria-label="Close admin menu">×</button>
          </div>

          <nav className="mt-8 grid gap-1" aria-label="Admin navigation">
            {ADMIN_NAVIGATION.map((item) => {
              const active = pathname === item.href || (
                item.href === "/admin/cancellations" && pathname.startsWith(`${item.href}/`)
              );
              return (
                <Link
                  key={item.href}
                  href={item.implemented ? item.href : `${item.href}?section=coming-soon`}
                  onClick={() => setMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${active ? "bg-gold text-forest-dark" : "text-white/85 hover:bg-white/10"}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <button type="button" onClick={() => { setMenuOpen(false); void logout(); }} className="mt-8 h-10 w-full rounded-lg border border-white/30 text-sm font-bold text-white">
            Logout
          </button>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-sage-light bg-white px-4 sm:px-6">
            <button type="button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} className="grid h-10 w-10 place-items-center rounded-lg border border-sage text-forest lg:hidden" aria-label="Toggle admin menu">
              ☰
            </button>
            <p className="hidden text-sm font-bold text-forest sm:block">Admin Dashboard</p>
            <div className="text-right">
              <p className="text-sm font-bold text-charcoal">{user?.displayName || "Administrator"}</p>
              <p className="text-xs text-muted">{user?.email || ""}</p>
            </div>
          </header>

          <main className="p-4 sm:p-6 lg:p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
