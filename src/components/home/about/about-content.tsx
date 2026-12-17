import Link from "next/link";
import { BUSINESS_CONFIG } from "@/config/business";

const values = [
	{
		title: "Customer Satisfaction",
		description:
			"We focus on helping customers find useful product information and support.",
	},
	{
		title: "Product Information",
		description:
			"We aim to present clear and accessible information for available products.",
	},
	{
		title: "Quality-Focused Selection",
		description:
			"We are committed to a thoughtful and quality-focused product selection.",
	},
	{
		title: "Convenient Shopping",
		description:
			"We make exploring herbal products simple through an accessible online experience.",
	},
	{
		title: "Customer Support",
		description: "We provide direct assistance for questions and product enquiries.",
	},
];

export function AboutContent() {
	return (
		<>
			<section
				className="mt-16 grid gap-8 lg:grid-cols-2 lg:gap-12 sm:mt-20"
				aria-labelledby="our-story-title"
			>
				<div>
					<p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
						About Our Store
					</p>
					<h2
						id="our-story-title"
						className="mt-3 text-3xl font-bold tracking-tight text-forest sm:text-4xl"
					>
						Our Story
					</h2>
					<p className="mt-5 text-base leading-8 text-muted">
						WAQAS PANSAR STORE is a pansar and herbal-products store serving
						customers through its physical shop and online presence. Our store
						brings together herbal ingredients and natural products so customers
						can explore them through a convenient and customer-friendly experience.
					</p>
				</div>

				<div
					className="rounded-xl border border-sage-light bg-cream p-6 sm:p-8"
					aria-labelledby="our-mission-title"
				>
					<p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
						Purpose
					</p>
					<h2
						id="our-mission-title"
						className="mt-3 text-3xl font-bold tracking-tight text-forest"
					>
						Our Mission
					</h2>
					<p className="mt-5 text-base leading-8 text-muted">
						Our mission is to make herbal products and natural ingredients
						accessible through a convenient, customer-friendly shopping
						experience.
					</p>
				</div>
			</section>

			<section
				className="mt-16 sm:mt-20"
				aria-labelledby="our-values-title"
			>
				<header className="max-w-2xl">
					<p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">
						What Guides Us
					</p>
					<h2
						id="our-values-title"
						className="mt-3 text-3xl font-bold tracking-tight text-forest sm:text-4xl"
					>
						Our Values
					</h2>
				</header>

				<div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
					{values.map((value, index) => (
						<article
							key={value.title}
							className="rounded-xl border border-sage-light bg-white p-6 shadow-[var(--shadow-sm)] transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-md)]"
						>
							<span
								className="grid h-10 w-10 place-items-center rounded-full bg-sage-light text-sm font-bold text-forest"
								aria-hidden="true"
							>
								{String(index + 1).padStart(2, "0")}
							</span>
							<h3 className="mt-5 text-lg font-bold text-forest">
								{value.title}
							</h3>
							<p className="mt-3 text-sm leading-6 text-muted">
								{value.description}
							</p>
						</article>
					))}
				</div>
			</section>

			<section
				className="mt-16 rounded-xl bg-forest px-5 py-8 text-white sm:px-8 sm:mt-20"
				aria-labelledby="store-information-title"
			>
				<div className="grid gap-8 lg:grid-cols-[0.65fr_1.35fr] lg:items-center">
					<div>
						<p className="text-sm font-bold uppercase tracking-[0.18em] text-gold-light">
							Store Information
						</p>
						<h2
							id="store-information-title"
							className="mt-3 text-3xl font-bold"
						>
							Visit & Connect
						</h2>
					</div>

					<address className="grid gap-3 not-italic text-sm leading-7 text-white/85 sm:grid-cols-2">
						<p>
							<strong className="block text-gold-light">Business Name</strong>
							{BUSINESS_CONFIG.brand}
						</p>
						<p>
							<strong className="block text-gold-light">Address</strong>
							{BUSINESS_CONFIG.address}
						</p>
						<p>
							<strong className="block text-gold-light">Website</strong>
							<a
								className="underline underline-offset-4"
								href={BUSINESS_CONFIG.website}
								target="_blank"
								rel="noopener noreferrer"
							>
								waqaspansar.store
							</a>
						</p>
						<p>
							<strong className="block text-gold-light">Email</strong>
							<a
								className="underline underline-offset-4"
								href={`mailto:${BUSINESS_CONFIG.email}`}
							>
								{BUSINESS_CONFIG.email}
							</a>
						</p>
						<p>
							<strong className="block text-gold-light">Phone / WhatsApp</strong>
							<a
								className="underline underline-offset-4"
								href={`tel:+${BUSINESS_CONFIG.phoneInternational}`}
							>
								{BUSINESS_CONFIG.phoneDisplay}
							</a>
						</p>
					</address>
				</div>

				<div className="mt-8 flex flex-col gap-3 sm:flex-row">
					<Link
						href="/shop"
						className="inline-flex h-12 items-center justify-center rounded-lg bg-gold px-7 text-sm font-bold text-forest-dark hover:bg-gold-light"
					>
						Explore Our Products
					</Link>
					<Link
						href="/contact"
						className="inline-flex h-12 items-center justify-center rounded-lg border border-white/50 px-7 text-sm font-bold text-white hover:bg-white hover:text-forest"
					>
						Contact Us
					</Link>
				</div>
			</section>
		</>
	);
}
