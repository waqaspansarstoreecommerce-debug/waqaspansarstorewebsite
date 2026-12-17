import type { Metadata } from "next";
import { ContactSection } from "@/components/home/contact-section";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact WAQAS PANSAR STORE for product and customer support enquiries.",
};

export default async function ContactPage() {
  await connection();
  return <ContactSection />;
}
