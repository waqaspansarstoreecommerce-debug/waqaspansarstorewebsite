export type TrustIconName = "leaf" | "shield" | "shopping-bag" | "headset";

export interface TrustItem {
  title: string;
  description: string;
  icon: TrustIconName;
}

export const WHY_CHOOSE_US: readonly TrustItem[] = Object.freeze([
  {
    title: "Carefully Selected Products",
    description: "Explore a collection of herbal ingredients and natural products.",
    icon: "leaf",
  },
  {
    title: "Quality-Focused Selection",
    description: "We aim to provide a thoughtful and quality-focused shopping experience.",
    icon: "shield",
  },
  {
    title: "Easy Online Shopping",
    description: "Browse products and conveniently place your orders online.",
    icon: "shopping-bag",
  },
  {
    title: "Customer Support",
    description: "Get assistance with your questions and product enquiries.",
    icon: "headset",
  },
]);
