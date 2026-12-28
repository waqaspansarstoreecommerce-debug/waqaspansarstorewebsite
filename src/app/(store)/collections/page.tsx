import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import Image from "next/image";
import { getPublicActiveCollections } from "@/services/public-catalog.service";

export const metadata: Metadata = {
  title: "Herbal Product Collections in Karachi",
  description: "Explore Hair & Beauty, Herbal Seeds, Herbal Herbs, Roots & Barks, Gond & Minerals, Powders & Spices, Churan & Majoon, Arq & Oils and Sharbat & Murabba collections at WAQAS PANSAR STORE, Landhi, Karachi.",
  keywords: ["herbal collections Karachi", "jadi bootiyan", "pansari store Landhi", "WAQAS PANSAR STORE"],
  alternates: { canonical: "/collections" },
  robots: { index: true, follow: true },
  openGraph: { title: "Herbal Product Collections | WAQAS PANSAR STORE", description: "Herbal hair care, seeds, jadi bootiyan, gond, powders, churan, arq, sharbat and murabba in Landhi, Karachi.", type: "website", url: "/collections" },
};

export default async function CollectionsPage() {
  await connection();
  const collections = await getPublicActiveCollections();
  return <div>
    <header className="mb-8 max-w-2xl"><p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Browse</p><h1 className="mt-2 text-4xl font-bold text-forest">Collections</h1><p className="mt-3 text-base leading-7 text-muted">Explore active product collections.</p></header>
    {collections.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{collections.map((collection) => <article key={collection.id} className="overflow-hidden rounded-xl border border-sage-light bg-white"><Link href={`/collections/${collection.slug}`}><div className="relative aspect-[4/3] bg-cream">{collection.image ? <Image src={collection.image} alt={collection.imageAltText || collection.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" /> : null}</div><div className="p-5"><h2 className="text-xl font-bold text-forest">{collection.name}</h2>{collection.description ? <p className="mt-2 text-sm leading-6 text-muted">{collection.description}</p> : null}</div></Link></article>)}</div> : <section className="rounded-xl border border-sage-light bg-cream px-6 py-12 text-center"><h2 className="text-xl font-bold text-forest">No collections available</h2><p className="mt-2 text-sm text-muted">There are no active product collections at this time.</p></section>}
  </div>;
}
