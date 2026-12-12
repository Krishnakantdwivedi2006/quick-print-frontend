import LegalPage from "../components/LegalPage.jsx";

const email = "godkrishnakant@gmail.com";

export default function PrivacyPolicy() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro="Effective Date: December 6, 2026. QuickPrint (we, our, or us) operates a platform connecting customers seeking printing and photocopy services with independent local print shop partners (the Service). We respect your privacy and are committed to protecting the personal data, business records, and documents shared on our platform."
    >
      <section>
        <h2 className="text-lg font-bold">1. Information We Collect</h2>
        <p className="mb-2">
          We collect different types of information depending on whether you use QuickPrint as a customer or as an onboarded shop owner:
        </p>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Customer Account &amp; Contact Information:</strong> Your name, email address (used for OTP verification and order receipts), and phone number.
          </li>
          <li>
            <strong>Location &amp; QR Scan Data:</strong> With your device permission, we collect approximate or precise GPS location data to help you discover nearby QuickPrint-partnered shops when ordering from home. If you walk into a store and scan a QuickPrint QR code, we record the shop identifier associated with that QR code to route your print job directly to that vendor.
          </li>
          <li>
            <strong>Uploaded Files &amp; Print Specifications:</strong> Documents and images you upload for printing (such as PDF, DOC, DOCX, PPT, PPTX, JPG, and PNG files), along with page counts and print preferences (color or black-and-white, single or double-sided, paper size, binding/finishing options, and copy quantity).
          </li>
          <li>
            <strong>Shop Owner Onboarding &amp; Payout Information:</strong> If you register as a print shop partner, we collect your name, business/shop name, physical shop address, GPS coordinates, contact details, custom pricing configurations, tax/KYC details (such as GSTIN or PAN, where applicable), and bank account details (Account Holder Name, Account Number, IFSC Code, or UPI ID) required to settle your order payouts.
          </li>
          <li>
            <strong>Transaction &amp; Order Data:</strong> Order IDs, selected shop details, payment status, payout logs, timestamps, and transaction references. We do not store your credit/debit card numbers, CVV, UPI PINs, or net banking passwords.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">2. How We Use Your Information</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Order Fulfillment &amp; Routing:</strong> To verify your identity via OTP, calculate accurate print costs based on the selected shop’s pricing, and transmit your uploaded documents to your chosen print shop (whether selected online from home or via an in-store QR scan).
          </li>
          <li>
            <strong>Shop Discovery:</strong> To display nearby onboarded photocopy shops, distances, operating hours, and per-page pricing to customers.
          </li>
          <li>
            <strong>Shop Management &amp; Payouts:</strong> To enable shop owners to manage incoming print queues, update order statuses, configure pricing, and receive automated or scheduled bank settlements for completed orders.
          </li>
          <li>
            <strong>Notifications &amp; Support:</strong> To send real-time order updates (e.g., Received, Printing, Ready for Pickup) and resolve payment, payout, or print quality disputes.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">3. Sharing Data with Print Shop Partners</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Order Transmission:</strong> When you place an order with a specific shop, your uploaded documents, print specifications, order ID, and display name/phone number (solely for pickup verification) are made accessible to that specific shop owner through their QuickPrint dashboard.
          </li>
          <li>
            <strong>Shop Owner Obligations:</strong> All onboarded shop partners are contractually bound by our Partner Terms to treat customer files as strictly confidential, use them solely to fulfill your print request, and refrain from downloading, copying, retaining, or sharing your files outside the print workflow.
          </li>
          <li>
            <strong>No Third-Party Selling:</strong> We never sell, rent, index, or distribute customer documents or personal data to advertisers or unrelated third parties.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">4. File Storage, Confidentiality &amp; Retention</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Uploaded documents are transmitted over encrypted HTTPS/TLS connections and stored securely on access-controlled cloud storage solely for order fulfillment.
          </li>
          <li>
            <strong>Automatic Deletion:</strong> To protect sensitive personal, academic, or business documents, uploaded files are automatically and permanently purged from our active storage servers within <strong>[24 hours / 7 days — select your preferred window]</strong> after an order is marked as completed or cancelled.
          </li>
          <li>
            Account metadata, invoice records, and shop payout logs are retained as required under applicable Indian tax and accounting laws.
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">5. Payment &amp; Settlement Processing</h2>
        <p>
          All online customer payments and shop owner bank settlements are processed securely through Razorpay (or our designated RBI-authorized payment gateway partner) in compliance with PCI-DSS and applicable Reserve Bank of India (RBI) guidelines. Your payment credentials and banking details are encrypted and handled in accordance with our payment processor’s security standards and Privacy Policy.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">6. Cookies &amp; Local Storage</h2>
        <p>
          We use essential cookies and browser local storage to keep you logged in, remember your active cart or selected print shop, and maintain session security. You can control cookies through your browser settings, though disabling essential storage may affect core app functionality.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold">7. Data Security &amp; Your Rights</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            We implement industry-standard technical and organizational safeguards, including role-based access controls and encryption in transit and at rest, to protect your account, banking details, and documents against unauthorized access.
          </li>
          <li>
            In accordance with applicable Indian data protection laws (including the Digital Personal Data Protection Act, 2023), you have the right to access, update, or request deletion of your personal data, withdraw location permissions via your device settings, or request immediate deletion of your uploaded files by contacting us at{" "}
            <a className="underline" href={`mailto:${email}`}>
              {email}
            </a>
            .
          </li>
        </ul>
      </section>

      <section>
        <h2 className="text-lg font-bold">8. Contact &amp; Grievance Officer</h2>
        <p>
          If you have questions about this Privacy Policy, wish to exercise your data rights, or need to report a privacy concern, please contact our Grievance Officer, Krishna Kant Dwivedi, at{" "}
          <a className="underline" href={`mailto:${email}`}>
            {email}
          </a>{" "}
          or at Medanta Road, Vijaynagar, Indore, Madhya Pradesh - 452001, India.
        </p>
      </section>
    </LegalPage>
  );
}