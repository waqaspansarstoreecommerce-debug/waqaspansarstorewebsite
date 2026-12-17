"use client";

import { useState } from "react";
import Link from "next/link";
import { BrandMark } from "./brand";
import { PrimaryNavigation } from "./navigation";
import { CartIcon, HeartIcon, MenuIcon, SearchIcon, UserIcon } from "./icons";
import { useCart } from "@/context/cart-context";
import { useWishlist } from "@/context/wishlist-context";
import { useAuth } from "@/context/auth-context";

export function Header({ storeName = "WAQAS PANSAR STORE" }: Readonly<{ storeName?: string }>) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { itemCount } = useCart();
  const { count: wishlistCount } = useWishlist();
  const { user, loading, logout } = useAuth();

  return (
    <header className="border-b border-sage-light bg-white">
      <div className="mx-auto flex h-20 max-w-[1280px] items-center gap-4 px-4 sm:px-6 lg:px-8">
        <BrandMark storeName={storeName} />

        <form action="/search" role="search" className="mx-auto hidden max-w-xl flex-1 md:block">
          <label htmlFor="store-search" className="sr-only">Search the store</label>
          <div className="relative">
            <input id="store-search" name="q" type="search" placeholder="Search herbal and natural products" className="h-11 w-full rounded-full border border-sage bg-cream px-5 pr-12 text-sm text-charcoal placeholder:text-muted" />
            <button type="submit" aria-label="Submit search" className="absolute inset-y-0 right-1 grid w-10 place-items-center text-forest"><SearchIcon /></button>
          </div>
        </form>

        <nav className="ml-auto hidden items-center gap-1 md:flex" aria-label="Customer actions">
          <Link href="/wishlist" aria-label={`Wishlist, ${wishlistCount} items`} className="relative grid h-11 w-11 place-items-center rounded-full text-forest hover:bg-sage-light">
            <HeartIcon />
            <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-forest-dark">
              {wishlistCount}
            </span>
          </Link>
          {loading ? null : user ? (
            <>
              <Link href="/account" aria-label="Customer account" className="grid h-11 w-11 place-items-center rounded-full text-forest hover:bg-sage-light"><UserIcon /></Link>
              <button type="button" onClick={() => void logout()} className="h-11 rounded-lg px-3 text-xs font-bold text-forest hover:bg-sage-light">Logout</button>
            </>
          ) : (
            <Link href="/login" aria-label="Account" className="grid h-11 w-11 place-items-center rounded-full text-forest hover:bg-sage-light"><UserIcon /></Link>
          )}
          <Link href="/cart" aria-label={`Shopping cart, ${itemCount} items`} className="relative grid h-11 w-11 place-items-center rounded-full text-forest hover:bg-sage-light">
            <CartIcon />
            <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-forest-dark">{itemCount}</span>
          </Link>
        </nav>

        <button type="button" aria-label={menuOpen ? "Close mobile menu" : "Open mobile menu"} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen((open) => !open)} className="grid h-11 w-11 place-items-center rounded-lg border border-sage text-forest md:hidden">
          <MenuIcon />
        </button>
      </div>

      <div className="hidden border-t border-sage-light md:block">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <PrimaryNavigation className="py-3" />
        </div>
      </div>

      {menuOpen ? (
        <nav id="mobile-navigation" className="border-t border-sage-light bg-white px-4 py-4 md:hidden" aria-label="Mobile navigation">
          <form action="/search" role="search" className="mb-4">
            <label htmlFor="mobile-store-search" className="sr-only">Search the store</label>
            <input id="mobile-store-search" name="q" type="search" placeholder="Search products" className="h-11 w-full rounded-lg border border-sage bg-cream px-4 text-sm" />
          </form>
          <PrimaryNavigation className="mb-4 [&_ul]:flex-col [&_ul]:items-stretch [&_li]:border-b [&_li]:border-sage-light [&_a]:block [&_a]:py-3" />
          <div className="grid grid-cols-3 gap-2">
            <Link href="/wishlist" className="relative grid h-11 place-items-center rounded-lg border border-sage text-forest" aria-label={`Wishlist, ${wishlistCount} items`}><HeartIcon /><span className="absolute right-2 top-1 text-xs font-bold text-gold">{wishlistCount}</span></Link>
            {loading ? null : user ? (
              <>
                <Link href="/account" className="grid h-11 place-items-center rounded-lg border border-sage text-forest" aria-label="Customer account"><UserIcon /></Link>
                <button type="button" onClick={() => void logout()} className="h-11 rounded-lg border border-sage text-xs font-bold text-forest">Logout</button>
              </>
            ) : (
              <Link href="/login" className="grid h-11 place-items-center rounded-lg border border-sage text-forest" aria-label="Account"><UserIcon /></Link>
            )}
            <Link href="/cart" className="relative grid h-11 place-items-center rounded-lg border border-sage text-forest" aria-label={`Cart, ${itemCount} items`}><CartIcon /><span className="absolute right-2 top-1 text-xs font-bold text-gold">{itemCount}</span></Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
