import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout/checkout-view";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Provide delivery information for your WAQAS PANSAR STORE order.",
};

export default function CheckoutPage() {
  return <CheckoutView />;
}
