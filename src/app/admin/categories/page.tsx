import type { Metadata } from "next";
import { AdminCategoryList } from "@/components/admin/admin-category-list";

export const metadata: Metadata = { title: "Admin Categories", robots: { index: false, follow: false } };

export default function AdminCategoriesPage() {
  return <AdminCategoryList />;
}
