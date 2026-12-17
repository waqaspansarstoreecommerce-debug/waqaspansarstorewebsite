import type { Metadata } from "next";
import { AdminCategoryForm } from "@/components/admin/admin-category-form";

export const metadata: Metadata = { title: "Add Category", robots: { index: false, follow: false } };

export default function CreateCategoryPage() {
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Catalog</p>
      <h1 className="mt-2 mb-6 text-3xl font-bold text-forest">Add Category</h1>
      <AdminCategoryForm />
    </div>
  );
}
