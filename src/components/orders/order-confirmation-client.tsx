"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { useRouter } from "next/navigation";
import { OrderConfirmationView } from "@/components/orders/order-confirmation-view";
import type { Order } from "@/types/order";

export function OrderConfirmationClient({ orderId }: Readonly<{ orderId: string }>) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [reason, setReason] = useState<"invalid" | "not-configured" | "unauthorized">("not-configured");
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      queueMicrotask(() => {
        setReason("unauthorized");
        setChecked(true);
      });
      router.replace("/login");
      return;
    }
    if (!/^[A-Za-z0-9_-]{12,128}$/.test(orderId)) {
      queueMicrotask(() => {
        setReason("invalid");
        setChecked(true);
      });
      return;
    }

    let active = true;
    void (async () => {
      try {
        const token = await user.getIdToken();
        const response = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const result = await response.json() as { order?: Order; success?: boolean };
        if (!active) return;
        if (!response.ok || !result.order) {
          setReason(response.status === 404 ? "unauthorized" : "not-configured");
          setChecked(true);
          return;
        }
        setOrder(result.order);
        setChecked(true);
      } catch {
        if (active) {
          setReason("not-configured");
          setChecked(true);
        }
      }
    })();
    return () => { active = false; };
  }, [loading, user, orderId, router]);

  if (!checked) return <p className="py-12 text-center text-sm text-muted" role="status">Loading order confirmation...</p>;
  return <OrderConfirmationView order={order} reason={reason} />;
}
