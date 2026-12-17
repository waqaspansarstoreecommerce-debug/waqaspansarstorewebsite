import { getPublicActiveCategories } from "@/services/public-catalog.service";
import { CategoryCard } from "@/components/products/category-card/category-card";

export async function FeaturedCategories() {
  const categories = await getPublicActiveCategories();

  if (categories.length === 0) return null;

  return (
    <section className="mt-16 sm:mt-20" aria-labelledby="featured-categories-title">
      <header className="mx-auto max-w-2xl text-center">
        <div className="mb-3 flex items-center justify-center gap-3 text-gold" aria-hidden="true">
          <span className="h-px w-10 bg-gold/60" />
          <span className="text-xl">❧</span>
          <span className="h-px w-10 bg-gold/60" />
        </div>
        <h2 id="featured-categories-title" className="text-balance text-3xl font-bold tracking-tight text-forest sm:text-4xl">
          Explore Our Categories
        </h2>
        <p className="mt-3 text-base leading-7 text-muted">
          Discover our collection of herbal ingredients and natural products.
        </p>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((category) => (
          <CategoryCard key={category.id} category={category} />
        ))}
      </div>
    </section>
  );
}
