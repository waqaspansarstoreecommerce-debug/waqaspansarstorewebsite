import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/types/category";

export function CategoryCard({ category }: Readonly<{ category: Category }>) {
  return (
    <article className="group overflow-hidden rounded-xl border border-sage-light bg-white shadow-[var(--shadow-sm)] transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-md)]">
      <Link href={`/categories/${category.slug}`} className="block" aria-label={`Explore ${category.name}`}>
        <div className="relative aspect-[4/3] overflow-hidden bg-sage-light">
          {category.image ? (
            <Image
              src={category.image}
              alt={category.imageAltText || `${category.name} at WAQAS PANSAR STORE Karachi`}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover transition duration-500 group-hover:scale-[1.04]"
            />
          ) : null}
        </div>
        <div className="p-5">
          <h3 className="text-xl font-bold text-forest">{category.name}</h3>
          {category.description ? <p className="mt-2 min-h-12 text-sm leading-6 text-muted">{category.description}</p> : null}
          <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-gold">
            Explore Products
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
          </span>
        </div>
      </Link>
    </article>
  );
}
