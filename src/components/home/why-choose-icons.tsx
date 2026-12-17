import type { TrustIconName } from "@/constants/trust";

interface TrustIconProps {
  name: TrustIconName;
}

export function TrustIcon({ name }: Readonly<TrustIconProps>) {
  if (name === "leaf") {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M20.5 3.5C12 4 5.5 8.5 5.5 15c0 3 2.2 5.5 5.5 5.5 6.5 0 9.5-7.5 9.5-17Z"/><path d="M4 21c3-6 7-9 13-13"/></svg>;
  }

  if (name === "shield") {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M12 3 20 6v5c0 5.5-3.4 8.8-8 10-4.6-1.2-8-4.5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>;
  }

  if (name === "shopping-bag") {
    return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/><path d="M9.5 13.5h5"/></svg>;
  }

  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 13v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="12" width="4" height="7" rx="2"/><rect x="17" y="12" width="4" height="7" rx="2"/><path d="M17 19c-1 2-3 2.5-5 2.5"/></svg>;
}
