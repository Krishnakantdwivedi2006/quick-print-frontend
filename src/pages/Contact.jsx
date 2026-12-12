import { useState } from "react";
import LegalPage from "../components/LegalPage.jsx";
import ShopApiClient from "../api/shopAPI.js";

export default function Contact() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    inquiryType: "General Enquiry",
    shopName: "",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError("");
    try {
      await ShopApiClient.submitInquiry(formData);
      setSubmitted(true);
      setFormData({
        name: "",
        email: "",
        phone: "",
        inquiryType: "General Enquiry",
        shopName: "",
        message: "",
      });
    } catch (error) {
      setSubmitError(error?.message || "Could not send your enquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LegalPage
      title="Contact Us"
      intro="Have a general question, partnership idea, or want to onboard your print shop with QuickPrint? Send us an enquiry below."
    >
      {/* Contact Details Section */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold">QuickPrint Support & Partnerships</h2>
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="font-semibold">Business / Trade Name</dt>
            <dd>QuickPrint (Operated by Krishna Kant Dwivedi)</dd>
          </div>
          <div>
            <dt className="font-semibold">Operational Address</dt>
            <dd>Medanta Road, Vijaynagar, Indore, Madhya Pradesh - 452001, India</dd>
          </div>
          <div>
            <dt className="font-semibold">Email Support</dt>
            <dd>
              <a className="underline hover:text-blue-600" href="mailto:godkrishnakant@gmail.com">
                godkrishnakant@gmail.com
              </a>
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Phone / WhatsApp</dt>
            <dd>
              <a className="underline hover:text-blue-600" href="tel:+919424319324">
                +91 9424319324
              </a>
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-semibold">Support Hours</dt>
            <dd>Monday to Saturday, 9:00 AM – 8:00 PM IST</dd>
          </div>
        </dl>
      </section>

      <hr className="my-6 border-gray-200" />

      {/* Responsive General & Shop Onboarding Enquiry Form */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold">Send an Enquiry</h2>
          <p className="text-sm text-gray-600">
            Select your topic below—whether you are onboarding a print shop, exploring partnerships, or asking a general question.
          </p>
        </div>

        {submitted ? (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-semibold">Thank you for your enquiry!</p>
            <p className="mt-1 text-sm">
              Our team has received your details and will respond during support hours (Monday – Saturday, 9:00 AM – 8:00 PM IST).
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="mt-3 text-sm font-medium underline hover:text-green-950"
            >
              Submit another enquiry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {submitError && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">{submitError}</p>}
            {/* Name & Email */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="block text-sm font-medium">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={120}
                  id="name"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                />
              </div>

              <div>
                <label htmlFor="email" className="block text-sm font-medium">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  maxLength={180}
                  id="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                />
              </div>
            </div>

            {/* Phone / WhatsApp & Enquiry Type */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="phone" className="block text-sm font-medium">
                  Phone / WhatsApp Number
                </label>
                <input
                  type="tel"
                  maxLength={40}
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="+91 98765 43210"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                />
              </div>

              <div>
                <label htmlFor="inquiryType" className="block text-sm font-medium">
                  Enquiry Type <span className="text-red-500">*</span>
                </label>
                <select
                  id="inquiryType"
                  name="inquiryType"
                  required
                  value={formData.inquiryType}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                >
                  <option value="General Enquiry">General Enquiry</option>
                  <option value="Shop Onboarding">Shop Onboarding</option>
                  <option value="Business / Partnership">Business / Partnership</option>
                  <option value="Feedback / Other">Feedback / Other</option>
                </select>
              </div>
            </div>

            {/* Conditional Shop Name / Location when onboarding */}
            {formData.inquiryType === "Shop Onboarding" && (
              <div>
                <label htmlFor="shopName" className="block text-sm font-medium">
                  Shop Name & City / Area <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={180}
                  id="shopName"
                  name="shopName"
                  required
                  value={formData.shopName}
                  onChange={handleChange}
                  placeholder="e.g., City Digital Press, Vijaynagar, Indore"
                  className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
                />
              </div>
            )}

            {/* Message */}
            <div>
              <label htmlFor="message" className="block text-sm font-medium">
                Message / Enquiry Details <span className="text-red-500">*</span>
              </label>
              <textarea
                id="message"
                name="message"
                rows={4}
                maxLength={4000}
                required
                value={formData.message}
                onChange={handleChange}
                placeholder="Tell us about your shop setup, services offered, or how we can help..."
                className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-black focus:outline-none focus:ring-1 focus:ring-black"
              />
            </div>

            <div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-md bg-black px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-gray-800 sm:w-auto"
              >
                {submitting ? "Sending…" : "Submit Enquiry"}
              </button>
            </div>
          </form>
        )}
      </section>
    </LegalPage>
  );
}
