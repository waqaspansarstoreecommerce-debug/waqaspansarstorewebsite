import type { ReactNode } from "react";
import { AdminAuthShell } from "@/components/admin/admin-auth-shell";
import { AdminShell } from "@/components/admin/admin-shell";

export const instant = false;

export default function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AdminAuthShell>
      <AdminShell>{children}</AdminShell>
    </AdminAuthShell>
  );
}
