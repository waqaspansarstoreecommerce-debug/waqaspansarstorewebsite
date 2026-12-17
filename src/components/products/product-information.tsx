import type { Product } from "@/types/product";

export function ProductInformation({ product }: Readonly<{ product: Product }>) {
  const sections = [
    { title: "Description", content: product.description },
    { title: "Ingredients", content: product.ingredients },
    { title: "How to Use", content: product.howToUse },
    { title: "Additional Information", content: product.additionalInformation },
  ].filter((section) => Boolean(section.content?.trim()));

  if (sections.length === 0) return null;

  return (
    <section className="mt-10 border-t border-sage-light pt-8" aria-label="Product information">
      {sections.map((section) => (
        <article key={section.title} className="border-b border-sage-light py-5 first:pt-0">
          <h2 className="text-xl font-bold text-forest">{section.title}</h2>
          <p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-7 text-muted sm:text-base">{section.content}</p>
        </article>
      ))}
    </section>
  );
}
