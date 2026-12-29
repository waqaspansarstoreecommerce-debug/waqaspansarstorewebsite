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
      description="Order cancellation, returns aur refunds ke baare mein maloomat. Koi sawal ho to WhatsApp karein 03257018470 par."
      currentHref="/return-policy"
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
. Cancellation ke baare mein mazeed maloomat ke liye WhatsApp karein
          03257018470 par.
        </p>
      </section>

      <section>
        <h2>Returns</h2>
        <p>
          Return ke baare mein maloomat ke liye pehle WhatsApp karein
          03257018470 par. Baghair rabta kiye koi item wapas na bhejein, store
          aap ko tareeqa bata dega.
        </p>
      </section>

      <section>
        <h2>Refunds</h2>
        <p>
          The store currently accepts Cash on Delivery (COD) only and does not
          offer online payment. Refund ke baare mein koi sawal ho to WhatsApp
          karein 03257018470 par, store aap ko tafseel bata dega.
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
