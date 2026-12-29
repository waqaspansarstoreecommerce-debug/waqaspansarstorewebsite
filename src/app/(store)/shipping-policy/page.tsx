import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policies/policy-page";

export const metadata: Metadata = {
  title: "Shipping and Delivery Policy",
  description: "Delivery information for WAQAS PANSAR STORE orders.",
};

export default function ShippingPolicyPage() {
  return (
    <PolicyPage
      title="Shipping and Delivery Policy"
      description="This page explains how delivery information and charges are presented for WAQAS PANSAR STORE orders."
      currentHref="/shipping-policy"
    >
      <section>
        <h2>Delivery area and timing</h2>
        <p>
          Delivery area aur timing ki maloomat ke liye order se pehle
          WhatsApp karein 03257018470 par. Delivery timing can depend on the destination,
          availability, and delivery provider; no exact delivery timeframe is
          promised by this page. Confirmed estimates should be shown at
          checkout or communicated by the store.
        </p>
      </section>

      <section>
        <h2>Delivery charges</h2>
        <p>
          Any delivery charge or free-delivery eligibility is determined by the
          store&apos;s current settings and is shown during checkout before an
          order is submitted. Delivery charge ke baare mein sawal ho to
          WhatsApp karein 03257018470 par.
        </p>
      </section>

      <section>
        <h2>Cash on Delivery</h2>
        <p>
          The store currently accepts Cash on Delivery (COD) only. Please have
          the order amount shown at checkout available for payment when the
          delivery is made. Payment stays pending until cash is received and
          an Admin confirms receipt; placing an order does not mark it as paid.
        </p>
      </section>

      <section>
        <h2>Delivery details and order status</h2>
        <p>
          Please provide a complete delivery address and a reachable telephone
          number. You can review order information and available tracking
          updates from your account when signed in. If the address or contact
          details need correction, contact the store as soon as possible on
          WhatsApp 03257018470.
        </p>
      </section>

      <section>
        <h2>Questions about delivery</h2>
        <p>
          For delivery questions, use the{" "}
          <Link className="font-semibold text-forest underline" href="/contact">
            Contact page
          </Link>
          . Cancellation requests are covered by the{" "}
          <Link className="font-semibold text-forest underline" href="/return-policy">
            Return, Refund, and Cancellation Policy
          </Link>
          .
        </p>
      </section>
    </PolicyPage>
  );
}
