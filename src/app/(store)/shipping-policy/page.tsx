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
      ownerConfirmations={[
        "Confirm delivery areas, courier or delivery partners, and any remote-area restrictions.",
        "Confirm current delivery estimates, delivery-attempt procedure, and how delays are communicated.",
        "Confirm delivery charges and free-delivery eligibility match the live store settings.",
      ]}
    >
      <section>
        <h2>Delivery area and timing</h2>
        <p>
          Delivery is available only where the store can arrange service. The
          owner must confirm the current delivery area and the delivery
          providers used. Delivery timing can depend on the destination,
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
          order is submitted. The owner must verify those settings and confirm
          that the displayed amount and any delivery conditions are current.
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
          details need correction, contact the store as soon as possible; the
          owner must confirm whether changes can still be made after dispatch.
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
