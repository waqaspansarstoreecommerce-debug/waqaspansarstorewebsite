import type { ReactNode } from "react";

export function ProductGrid({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-5 xl:grid-cols-4">
      {children}
    </div>
  );
}
