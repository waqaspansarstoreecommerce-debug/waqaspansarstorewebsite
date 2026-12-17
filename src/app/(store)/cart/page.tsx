import type { Metadata } from "next";
import { CartView } from "@/components/cart/cart-view";

export const metadata: Metadata = {
  title: "Shopping Cart",
  description: "Review products in your WAQAS PANSAR STORE shopping cart.",
};

export default function CartPage() {
  return <CartView />;
}
