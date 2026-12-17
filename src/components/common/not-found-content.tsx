import Link from "next/link";

export function NotFoundContent() {
  return (
    <main className="flex min-h-[50vh] items-center justify-center px-6 py-12 text-center">
      <div className="max-w-xl">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-gold">
          WAQAS PANSAR STORE
        </p>
        <p className="mt-6 text-sm font-bold text-forest">404</p>
        <h1 className="mt-2 text-3xl font-bold text-forest sm:text-4xl">
          Page not found
        </h1>
        <p className="mt-4 leading-7 text-muted">
          This page may have moved, or the item may no longer be available.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-lg border border-sage px-5 py-2 font-semibold text-forest hover:bg-cream"
          >
            Go to home
          </Link>
          <Link
            href="/shop"
            className="inline-flex min-h-11 items-center rounded-lg bg-forest px-5 py-2 font-semibold text-white hover:bg-forest-dark"
          >
            Browse the shop
          </Link>
        </div>
      </div>
    </main>
  );
}
