import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/types/product";
import { ProductActions } from "./product-actions";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: Readonly<ProductCardProps>) {
  const primaryImage = product.images[0];
  const genuineRating = product.rating !== undefined && product.reviewCount !== undefined && product.reviewCount > 0;

  return (
    <article className="group overflow-hidden rounded-xl border border-sage-light bg-white shadow-[var(--shadow-sm)] transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-md)]">
      <div className="relative aspect-square overflow-hidden bg-cream">
        {product.discountPercent ? (
          <span className="absolute left-3 top-3 z-10 rounded-full bg-gold px-2.5 py-1 text-xs font-bold text-forest-dark">
            {product.discountPercent}% off
          </span>
        ) : null}
        {primaryImage ? (
          <Image
            src={primaryImage}
            alt={`${product.name} botanical product illustration`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : null}
        {product.isNewArrival ? (
          <span className="absolute right-3 bottom-3 z-10 rounded-full bg-forest px-2.5 py-1 text-xs font-bold text-white">
            New Arrival
          </span>
        ) : null}
      </div>

      <div className="p-4">
        <h3 className="min-h-12 text-base font-bold leading-6 text-charcoal">
          <Link href={`/product/${product.slug}`} className="hover:text-forest">
            {product.name}
          </Link>
        </h3>

        {genuineRating ? (
          <p className="mt-1 text-xs text-muted" aria-label={`${product.rating} out of 5 from ${product.reviewCount} reviews`}>
            ★ {product.rating?.toFixed(1)} ({product.reviewCount})
          </p>
        ) : null}

        <div className="mt-3 min-h-12">
          {product.price !== undefined ? (
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-lg font-bold text-forest">PKR {product.price.toLocaleString("en-PK")}</span>
              {product.compareAtPrice !== undefined ? <span className="text-sm text-muted line-through">PKR {product.compareAtPrice.toLocaleString("en-PK")}</span> : null}
            </div>
          ) : (
            <p className="text-sm font-semibold text-muted">Price available soon</p>
          )}
          <p className="mt-1 text-xs text-muted">{product.inventoryTracked === true ? product.stockQuantity !== undefined ? product.stockQuantity > 0 ? (product.lowStockThreshold !== undefined && product.stockQuantity <= product.lowStockThreshold ? `Low stock (${product.stockQuantity} available)` : `In stock (${product.stockQuantity} available)`) : "Out of stock" : "Stock quantity unavailable" : "Stock status unavailable"}</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2">
          <ProductActions product={product} />
          <Link href={`/product/${product.slug}`} className="inline-flex h-10 items-center justify-center text-sm font-bold text-forest hover:underline">
            View Product
          </Link>
        </div>
      </div>
    </article>
  );
}
