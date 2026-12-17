import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policies/policy-page";

export const metadata: Metadata = {
  title: "Return, Refund, and Cancellation Policy",
  description: "How order cancellation, returns, and refunds are handled by WAQAS PANSAR STORE.",
};

export default function ReturnPolicyPage() {
  return (
    <PolicyPage
      title="Return, Refund, and Cancellation Policy"
      description="This page explains the cancellation request currently supported by the website and identifies return and refund details that the store owner must confirm."
      currentHref="/return-policy"
      ownerConfirmations={[
        "Confirm whether returns are accepted, the eligible products and condition, the return window, and the request process.",
        "Confirm how return delivery costs, inspection, and refund timing are handled.",
        "Confirm the refund method for an order paid by COD and the contact channel for return requests.",
      ]}
    >
      <section>
        <h2>Order cancellation requests</h2>
        <p>
          A signed-in customer can submit a cancellation request for an order
          whose current status is Pending, Confirmed, or Processing. Submitting
          a request does not cancel the order automatically: it remains pending
          until an Admin reviews it. A request may no longer be eligible if the
          order status changes before review.
        </p>
        <p>
          You can submit an available request from the order details in your
          account. If the option is not available, use the{" "}
          <Link className="font-semibold text-forest underline" href="/contact">
            Contact page
          </Link>
          . The owner must confirm any cancellation cutoff or additional
          conditions before publication.
        </p>
      </section>

      <section>
        <h2>Returns</h2>
        <p>
          The website does not currently provide an online return-request
          workflow. The store owner must confirm whether returns are accepted,
          which items qualify, the applicable time window, item-condition
          requirements, and how a customer should request a return. Until those
          details are confirmed, contact the store for instructions before
          sending an item back.
        </p>
      </section>

      <section>
        <h2>Refunds</h2>
        <p>
          The store currently accepts Cash on Delivery (COD) only and does not
          offer online payment. The website does not define a COD refund
          method or timeline. The owner must confirm how any approved refund is
          arranged and communicate those details to the customer before this
          policy is treated as final.
        </p>
      </section>

      <section>
        <h2>Payment status</h2>
        <p>
          An order paid by COD remains marked as pending until cash is received
          and an Admin records confirmation. Submitting a cancellation request
          does not itself confirm payment or determine whether a refund is due.
        </p>
      </section>

      <section>
        <h2>Related information</h2>
        <p>
          See the{" "}
          <Link className="font-semibold text-forest underline" href="/shipping-policy">
            Shipping and Delivery Policy
          </Link>{" "}
          for delivery information and the{" "}
          <Link className="font-semibold text-forest underline" href="/terms-and-conditions">
            Terms and Conditions
          </Link>{" "}
          for general order terms.
        </p>
      </section>
    </PolicyPage>
  );
}
