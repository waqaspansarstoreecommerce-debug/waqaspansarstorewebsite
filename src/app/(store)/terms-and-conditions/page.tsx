import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policies/policy-page";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: "Terms for browsing and ordering from WAQAS PANSAR STORE.",
};

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms and Conditions"
      description="These terms describe the basic rules for using the WAQAS PANSAR STORE website and submitting an order."
      currentHref="/terms-and-conditions"
      ownerConfirmations={[
        "Confirm the legal business identity, service area, governing jurisdiction, and effective date.",
        "Confirm how and when an order is considered accepted and how customers are notified.",
        "Have the final terms reviewed for the laws that apply to the store and its customers.",
      ]}
    >
      <section>
        <h2>Using the website</h2>
        <p>
          Please provide accurate account, contact, and delivery information
          and use the website lawfully. Do not attempt to interfere with the
          website, access another person&apos;s account or order, or submit
          misleading or abusive content.
        </p>
      </section>

      <section>
        <h2>Products, prices, and availability</h2>
        <p>
          Product information, prices, and availability are presented on the
          website and may change. The price, any applicable delivery charge, and
          any discount calculated for your order are shown during checkout
          before you submit it. If information appears incorrect, contact the
          store before relying on it.
        </p>
        <p>
          Product descriptions are provided for general product information;
          they are not a substitute for advice from a qualified health
          professional.
        </p>
      </section>

      <section>
        <h2>Orders and payment</h2>
        <p>
          The store currently accepts Cash on Delivery (COD) only. No online
          payment method is offered. Orders are recorded with a pending order
          status. Payment remains pending until cash is received and an Admin
          confirms receipt in the store system.
        </p>
        <p>
          Submitting an order does not make an online payment or mark cash as
          received. The store may contact you if order details need
          clarification. The owner must confirm the store&apos;s order
          acceptance and customer-notification process.
        </p>
      </section>

      <section>
        <h2>Cancellation and delivery</h2>
        <p>
          Cancellation requests are handled as described in the{" "}
          <Link className="font-semibold text-forest underline" href="/return-policy">
            Return, Refund, and Cancellation Policy
          </Link>
          . Delivery arrangements and any applicable charges are described in
          the{" "}
          <Link className="font-semibold text-forest underline" href="/shipping-policy">
            Shipping and Delivery Policy
          </Link>
          .
        </p>
      </section>

      <section>
        <h2>Changes and contact</h2>
        <p>
          The store may update website information or these terms. The owner
          must confirm how changes will be dated and communicated. Questions
          about these terms can be sent through the{" "}
          <Link className="font-semibold text-forest underline" href="/contact">
            Contact page
          </Link>
          .
        </p>
      </section>
    </PolicyPage>
  );
}
