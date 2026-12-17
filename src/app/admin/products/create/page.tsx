import type { Metadata } from "next";
import { AdminProductForm } from "@/components/admin/admin-product-form";

export const metadata: Metadata = { title: "Add Product", robots: { index: false, follow: false } };
export const instant = false;

export default function CreateProductPage() {
  return (
    <div>
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold">Catalog</p>
      <h1 className="mt-2 mb-6 text-3xl font-bold text-forest">Add Product</h1>
      <AdminProductForm />
    </div>
  );
}
