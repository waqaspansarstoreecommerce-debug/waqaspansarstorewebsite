import type { Metadata } from "next";
import { AdminCollections } from "@/components/admin/admin-collections";

export const metadata: Metadata = { title: "Admin Collections", robots: { index: false, follow: false } };

export default function AdminCollectionsPage() {
  return <AdminCollections />;
}
