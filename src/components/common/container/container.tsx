import type { ReactNode } from "react";

export function Container({ children, className = "" }: Readonly<{ children: ReactNode; className?: string }>) {
  return <div className={`mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8 ${className}`}>{children}</div>;
}
