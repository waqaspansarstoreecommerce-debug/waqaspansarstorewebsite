import type { Metadata } from "next";
import { OrderConfirmationClient } from "@/components/orders/order-confirmation-client";

interface OrderConfirmationPageProps {
  params: Promise<{ orderId: string }>;
}

export async function generateMetadata({ params }: OrderConfirmationPageProps): Promise<Metadata> {
  await params;
  return {
    title: "Order Confirmation",
    description: "Secure WAQAS PANSAR STORE order confirmation information.",
    robots: { index: false, follow: false },
  };
}

export default async function OrderConfirmationPage({ params }: OrderConfirmationPageProps) {
  const { orderId } = await params;
  return <OrderConfirmationClient orderId={orderId} />;
}
