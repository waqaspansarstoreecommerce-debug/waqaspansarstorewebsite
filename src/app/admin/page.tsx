import type { Metadata } from "next";
import { AdminOverview } from "@/components/admin/admin-overview";

export const metadata: Metadata = {
  title: "Admin Dashboard",
  description: "WAQAS PANSAR STORE administration dashboard.",
  robots: { index: false, follow: false },
};

export const instant = false;

export default function AdminDashboardPage() {
  return <AdminOverview />;
}
