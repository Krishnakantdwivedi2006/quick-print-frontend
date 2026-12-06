import LegalPage from "../components/LegalPage.jsx";

export default function Contact() {
  return (
    <LegalPage title="Contact Us" intro="Have questions about your print order, file upload, or payment? Reach out to our team using the details below.">
      <section className="space-y-3">
        <h2 className="text-lg font-bold">QuickPrint Support</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div><dt className="font-semibold">Business / Trade Name</dt><dd>QuickPrint (Operated by Krishna Kant Dwivedi)</dd></div>
          <div><dt className="font-semibold">Operational Address</dt><dd>[Shop/Building Number, Street Name], Indore, Madhya Pradesh - [PIN Code], India</dd></div>
          <div><dt className="font-semibold">Email Support</dt><dd><a className="underline" href="mailto:godkrishnakant@gmail.com">godkrishnakant@gmail.com</a></dd></div>
          <div><dt className="font-semibold">Phone / WhatsApp</dt><dd><a className="underline" href="tel:+919424319324">+91 9424319324</a></dd></div>
          <div><dt className="font-semibold">Support Hours</dt><dd>Monday to Saturday, 9:00 AM – 8:00 PM IST</dd></div>
        </dl>
      </section>
      <p>For order-related queries, please include your <strong>Order ID</strong> and registered email address so we can assist you faster.</p>
    </LegalPage>
  );
}
