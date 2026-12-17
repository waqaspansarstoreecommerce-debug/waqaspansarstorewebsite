import type { Metadata } from "next";
import { WishlistView } from "@/components/wishlist/wishlist-view";

export const metadata: Metadata = {
  title: "My Wishlist",
  description: "View and manage your saved WAQAS PANSAR STORE products.",
};

export default function WishlistPage() {
  return <WishlistView />;
}
