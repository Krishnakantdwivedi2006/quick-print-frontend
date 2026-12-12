import LegalPage from "../components/LegalPage.jsx";

const email = "godkrishnakant@gmail.com";
const phone = "+919424319324";

export default function RefundPolicy() {
  return (
    <LegalPage
      title="Refund & Cancellation Policy"
      intro="Effective Date: December 6, 2026. QuickPrint connects customers with independent onboarded photocopy shops for personalized, on-demand printing. Because every print order is custom-produced and shop subscriptions unlock immediate platform tools, please review our cancellation and refund terms for both customers and shop partners below."
    >
      <section>
        <h2 className="text-lg font-bold">1. Customer Order Cancellation</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Before Printing Starts:</strong> You may cancel your order for a full refund only if the assigned shop has not yet accepted the job or moved the status to <strong>“Printing”</strong> or <strong>“Completed”</strong>. You can cancel directly from your live order tracker (if available) or immediately contact us at{" "}
            <a className="underline" href={`mailto:${email}`}>
              {email}
            </a>{" "}
            or{" "}
            <a className="underline" href={`tel:${phone}`}>
              +91 94243 19324
            </a>{" "}
            with your Order ID.
          </li>
          <li>
            <strong>After Printing Starts:</strong> Once the selected print shop initiates printing, the order cannot be cancelled or refunded.
          </li>
          <li>
            <strong>Shop Rejection or Unavailability:</strong> If an onboarded shop rejects your order, is unexpectedly closed during listed hours, or fails to fulfill your order within a reasonable timeframe, your order will be automatically cancelled and a <strong>100% refund</strong> will be issued.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">2. Non-Refundable Customer Orders</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Completed print orders are non-refundable if the error originated from the customer’s side, including uploading the wrong file, low-resolution images, formatting glitches in the source document, or selecting incorrect print preferences (such as black-and-white vs. color, single vs. double-sided, or copy count).
          </li>
          <li>
            Orders placed at the wrong shop location (whether via nearby shop search or QR scan) cannot be refunded once the shop has started printing the document.
          </li>
          <li>
            Orders left uncollected at the shop beyond the shop’s retention window are not eligible for a refund.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">3. Eligible Customer Refunds &amp; Reprints</h2>
        <p className="mb-2">
          You are eligible for a <strong>free reprint</strong> from the fulfilling shop or a <strong>100% refund</strong> if:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Your printed order suffers from a verified physical defect caused by the shop’s equipment (e.g., severe ink smudging, missing pages, torn sheets, or major print misalignment).
          </li>
          <li>
            The shop printed your order in the wrong configuration compared to your confirmed order receipt (e.g., black-and-white printed instead of paid color, or wrong paper size).
          </li>
          <li>
            To claim a reprint or refund, report the issue within <strong>24 hours</strong> of order pickup with clear photos of the defect and your Order ID.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">4. Shop Owner Subscriptions &amp; Partner Terms</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Non-Refundable Shop Subscriptions:</strong> Any subscription plan, onboarding fee, featured listing boost, or software tier purchased by a shop owner on QuickPrint is <strong>strictly non-refundable and non-reversible</strong> once activated, regardless of order volume or early account termination.
          </li>
          <li>
            <strong>Subscription Cancellation:</strong> Shop owners may cancel auto-renewal (if applicable) at any time prior to the next billing cycle to avoid future charges. You will continue to have access to your subscription benefits until the end of your current paid billing period, with no partial or pro-rata refunds for unused days.
          </li>
          <li>
            <strong>Shop-Caused Order Refunds &amp; Payout Deductions:</strong> If an order is refunded to a customer due to a verified shop error (such as printing the wrong settings, missing pages, poor print quality, or failing to hand over a marked-complete order), the order payout will not be credited to the shop—or, if already settled, will be adjusted against upcoming shop payouts.
          </li>
          <li>
            <strong>Account Suspension for Policy Violations:</strong> If a shop account is suspended or terminated due to breach of confidentiality (such as saving or misusing customer files), repeated order rejections, or fraudulent activity, any active subscription fees paid are forfeited and non-refundable.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">5. Failed or Duplicate Payments</h2>
        <p>
          If funds are debited from a customer’s or shop owner’s bank account or UPI app due to a network error without generating a confirmed order or active subscription, or if a duplicate charge occurs for the same transaction, the excess amount will be refunded automatically upon gateway reconciliation.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">6. Refund Processing Timeline</h2>
        <p>
          Approved refunds are initiated within <strong>24–48 hours</strong> via Razorpay back to the original payment method (UPI, Debit/Credit Card, or NetBanking). Depending on your bank or payment provider, the refunded amount typically reflects in your account within <strong>5–7 working days</strong>.
        </p>
      </section>
    </LegalPage>
  );
}