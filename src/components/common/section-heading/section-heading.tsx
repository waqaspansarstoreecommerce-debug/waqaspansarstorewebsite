interface SectionHeadingProps {
  title: string;
  eyebrow?: string;
  description?: string;
  align?: "left" | "center";
}

export function SectionHeading({ title, eyebrow, description, align = "left" }: Readonly<SectionHeadingProps>) {
  return (
    <header className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow ? <p className="mb-2 text-sm font-bold uppercase tracking-[0.18em] text-gold">{eyebrow}</p> : null}
      <h2 className="text-balance text-3xl font-bold tracking-tight text-charcoal sm:text-4xl">{title}</h2>
      {description ? <p className="mt-3 text-base leading-7 text-muted">{description}</p> : null}
    </header>
  );
}
