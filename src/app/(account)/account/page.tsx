import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Customer Dashboard",
  description: "Manage your WAQAS PANSAR STORE customer account.",
};

export default function AccountPage() {
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
        Customer Dashboard
      </p>
      <h1 className="mt-2 text-3xl font-bold text-forest">My Account</h1>
      <p className="mt-3 text-sm leading-7 text-muted">
        No customer orders or account statistics are available until saved order
        records exist.
      </p>

      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          href="/account/orders"
          className="rounded-xl border border-sage-light bg-cream p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]"
        >
          <p className="text-sm font-semibold text-muted">My Orders</p>
          <p className="mt-2 text-lg font-bold text-forest">View orders</p>
        </Link>
        <Link
          href="/wishlist"
          className="rounded-xl border border-sage-light bg-cream p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]"
        >
          <p className="text-sm font-semibold text-muted">Wishlist</p>
          <p className="mt-2 text-lg font-bold text-forest">View saved products</p>
        </Link>
        <Link
          href="/account/profile"
          className="rounded-xl border border-sage-light bg-cream p-5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)]"
        >
          <p className="text-sm font-semibold text-muted">Profile Settings</p>
          <p className="mt-2 text-lg font-bold text-forest">Update details</p>
        </Link>
      </div>
    </div>
  );
}
