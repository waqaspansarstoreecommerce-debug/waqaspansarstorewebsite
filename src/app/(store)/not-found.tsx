import type { Metadata } from "next";
import { NotFoundContent } from "@/components/common/not-found-content";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function StoreNotFound() {
  return <NotFoundContent />;
}
