import type { ReactNode } from "react";

interface BadgeProps {
  children: ReactNode;
  tone?: "forest" | "gold" | "sage" | "neutral";
}

const tones = {
  forest: "bg-forest text-white",
  gold: "bg-gold-light text-forest-dark",
  sage: "bg-sage-light text-forest-dark",
  neutral: "bg-zinc-100 text-charcoal",
};

export function Badge({ children, tone = "sage" }: Readonly<BadgeProps>) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold ${tones[tone]}`}>{children}</span>;
}
