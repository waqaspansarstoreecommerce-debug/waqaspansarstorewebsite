import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policies/policy-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How WAQAS PANSAR STORE handles account, order, and contact information.",
};

export default function PrivacyPolicyPage() {
  return (
    <PolicyPage
      title="Privacy Policy"
      description="This notice explains how information provided through the WAQAS PANSAR STORE website is used to operate the store and respond to customers."
      currentHref="/privacy-policy"
      ownerConfirmations={[
        "Confirm the legal business identity, privacy contact, applicable jurisdiction, and effective date.",
        "Confirm data-retention periods and the process for access, correction, and deletion requests.",
        "Confirm analytics, cookies, browser storage, third-party sharing, and any sale or other disclosure of customer information.",
      ]}
    >
      <section>
        <h2>Information we receive</h2>
        <p>
          We may receive information you provide when you create an account,
          place an order, contact the store, submit a review, or subscribe to
          store updates. Depending on the action, this can include your name,
          email address, telephone number, delivery address, order details, and
          the contents of your message or review.
        </p>
      </section>

      <section>
        <h2>How information is used</h2>
        <p>
          Information is used to maintain accounts, process and manage orders,
          arrange delivery, respond to questions, administer reviews and
          subscriptions, and protect the website and store from misuse.
        </p>
      </section>

      <section>
        <h2>Cash on Delivery</h2>
        <p>
          The store currently accepts Cash on Delivery (COD) only. The website
          does not offer card or other online payment. An order&apos;s payment
          status remains pending until cash is received and an Admin records
          that it has been received.
        </p>
      </section>

      <section>
        <h2>Service providers and sharing</h2>
        <p>
          The website uses Firebase services for account and store data and
          Cloudinary for store media. Information may be processed by providers
          needed to operate those services. Delivery information should be
          shared with a delivery provider only when needed to fulfill an order;
          the store owner must confirm the providers currently used.
        </p>
        <p>
          Information may also be disclosed where required by applicable law.
        </p>
      </section>

      <section>
        <h2>Storage, security, and retention</h2>
        <p>
          Reasonable technical and organizational measures are used to protect
          store information. No website can promise that transmission or storage
          is completely risk-free. Retention periods and the procedure for
          privacy requests must be confirmed by the store owner before this
          policy is finalized.
        </p>
      </section>

      <section>
        <h2>Cookies and browser storage</h2>
        <p>
          The website may use browser storage or session technologies needed
          for sign-in and shopping-cart features. The owner must confirm whether
          analytics, advertising cookies, or other optional tracking are
          enabled and provide any required choices or notices.
        </p>
      </section>

      <section>
        <h2>Questions or privacy requests</h2>
        <p>
          To ask a question about this notice or request help with your
          information, use the{" "}
          <Link className="font-semibold text-forest underline" href="/contact">
            Contact page
          </Link>
          .
          The store owner must confirm the contact channel and applicable
          response process.
        </p>
      </section>
    </PolicyPage>
  );
}
