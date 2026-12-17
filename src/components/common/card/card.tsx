import type { HTMLAttributes, ReactNode } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function Card({ children, className = "", ...props }: CardProps) {
  return (
    <div className={`rounded-xl border border-sage-light bg-white p-5 shadow-[var(--shadow-sm)] ${className}`} {...props}>
      {children}
    </div>
  );
}
