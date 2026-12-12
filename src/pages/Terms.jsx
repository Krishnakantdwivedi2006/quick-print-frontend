import LegalPage from "../components/LegalPage.jsx";

const email = "godkrishnakant@gmail.com";

export default function Terms() {
  return (
    <LegalPage
      title="Terms & Conditions"
      intro="Effective Date: December 6, 2026. Welcome to QuickPrint. By accessing or using our web application—whether as a customer placing a print order or as a photocopy shop partner onboarding your business—you agree to be bound by these Terms & Conditions."
    >
      <section>
        <h2 className="text-lg font-bold">1. Platform Role &amp; Service Overview</h2>
        <p>
          QuickPrint operates an online technology marketplace that connects customers seeking printing and photocopy services with independent, third-party print shops. Customers can discover nearby onboarded shops from home or scan a shop’s QuickPrint QR code in-store to upload documents, configure print settings, and pay online. QuickPrint acts solely as an intermediary platform and does not own, operate, or control the independent print shops listed on the Service.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">2. User Accounts &amp; Acceptable Content</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            You must provide accurate contact information (such as your email address and phone number) for OTP verification, order receipts, and pickup coordination.
          </li>
          <li>
            You represent and warrant that you own the copyright or hold valid legal authorization to reproduce and print every document or image you upload.
          </li>
          <li>
            You agree not to upload or print content that is illegal, defamatory, obscene, infringes third-party intellectual property rights, or violates any applicable Indian law (including the Copyright Act, 1957 and the Information Technology Act, 2000).
          </li>
          <li>
            Both QuickPrint and onboarded shop partners reserve the right to reject or cancel any order containing prohibited, unlawful, or corrupted files.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">3. Shop-Set Pricing, Page Counts &amp; Orders</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Dynamic Shop Pricing:</strong> Each onboarded shop sets its own per-page rates for black-and-white printing, color printing, single/double-sided pages, paper types, and finishing options. Total order prices are calculated automatically based on the selected shop’s rate card, detected page count, copy quantity, and applicable platform fees or taxes.
          </li>
          <li>
            <strong>Order Verification:</strong> Customers are solely responsible for verifying that they have selected the intended shop (whether via map/nearby search or in-store QR scan) and reviewing the file preview, page count, and print settings before completing payment.
          </li>
          <li>
            <strong>Confirmation:</strong> An order is confirmed and transmitted to the selected shop only after successful payment verification via our payment gateway.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">4. Order Fulfillment, Pickup &amp; Cancellations</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Estimated turnaround times depend on the selected shop’s live queue and operating hours.
          </li>
          <li>
            Orders marked <strong>Ready for Pickup</strong> must be collected in person from the selected shop during its operating hours by presenting your Order ID, pickup PIN, or registered contact verification.
          </li>
          <li>
            <strong>Cancellations &amp; Refunds:</strong> Because print jobs are customized and sent immediately to the shop’s queue, orders cannot be cancelled once a shop has accepted or started printing the job. If a shop rejects an order, is closed unexpectedly, or fails to fulfill a paid order, a full refund will be initiated to your original payment method.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">5. Terms for Onboarded Shop Owners</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Registration &amp; Accuracy:</strong> Shop owners must provide truthful business details, accurate shop address/GPS coordinates, valid bank account or UPI details for settlements, and accurate pricing configurations.
          </li>
          <li>
            <strong>Fulfillment &amp; Quality Standards:</strong> By accepting an order on QuickPrint, you commit to printing the customer’s documents accurately according to their selected specifications and within reasonable turnaround times.
          </li>
          <li>
            <strong>Strict Document Confidentiality:</strong> Customer files transmitted via QuickPrint are strictly confidential. Shop owners must use uploaded documents exclusively to fulfill the paid print order and are strictly prohibited from saving, copying, viewing unnecessarily, printing extra copies, or sharing customer files with any third party. Violation will result in immediate account termination and legal liability.
          </li>
          <li>
            <strong>Payouts &amp; Commission:</strong> Earnings from completed orders—net of QuickPrint’s applicable platform commission, payment gateway charges, and statutory taxes (such as TDS/GST, where applicable)—are settled to your registered bank account according to our payout schedule. QuickPrint is not liable for settlement delays caused by incorrect bank details entered by the shop owner or banking network downtime.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">6. Limitation of Liability</h2>
        <p>
          To the maximum extent permitted by applicable law, QuickPrint’s aggregate liability for any claim arising out of a print order or platform transaction is strictly limited to the amount paid for that specific order. QuickPrint is not liable for print quality variations caused by low-resolution user files, selection of the wrong shop by a customer, shop equipment downtime, internet outages, or force majeure events.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">7. Governing Law, Dispute Resolution &amp; Contact</h2>
        <p>
          These Terms &amp; Conditions are governed by the laws of India. Any disputes arising out of or relating to QuickPrint shall be subject to the exclusive jurisdiction of the courts in Indore, Madhya Pradesh. For support, refund requests, or legal notices, contact us at{" "}
          <a className="underline" href={`mailto:${email}`}>
            {email}
          </a>
          .
        </p>
      </section>
    </LegalPage>
  );
}