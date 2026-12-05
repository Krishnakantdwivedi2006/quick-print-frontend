import { useNavigate, useParams } from "react-router-dom";
import ShopHeader from "./ShopHeader.jsx";
import { useState } from "react";
import ShopApiClient from "../api/shopAPI.js";
import { openRazorpayCheckout } from "../utils/razorpayCheckout.js";

const plans = [
  { type: "monthly", label: "Monthly", price: 299, duration: "1 month" },
  { type: "quarterly", label: "Quarterly", price: 850, duration: "3 months" },
  { type: "yearly", label: "Yearly", price: 3000, duration: "12 months", featured: true },
];

const surface = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", boxShadow: "var(--shadow-card)" };

export default function ShopSubscriptionPage() {
  const navigate = useNavigate();
  const { shopSlug } = useParams();
  const [busyPlan, setBusyPlan] = useState("");
  const [message, setMessage] = useState("");

  const startSubscription = async (plan) => {
    setBusyPlan(plan.type); setMessage("");
    try {
      const checkout = await ShopApiClient.createSubscriptionCheckout(plan.type);
      const response = await openRazorpayCheckout({
        key: checkout.keyId, orderId: checkout.orderId, amount: checkout.amount, currency: checkout.currency,
        name: "QuickPrint", description: `${plan.label} online order subscription`,
      });
      await ShopApiClient.verifySubscriptionPayment({ subscriptionId: checkout.subscriptionId, ...response });
      setMessage("Payment received. Your subscription is active.");
      window.setTimeout(() => navigate(`/shop/${shopSlug}/dashboard`, { replace: true }), 900);
    } catch (error) { setMessage(error?.message || "Could not complete subscription payment."); }
    finally { setBusyPlan(""); }
  };

  return (
    <div className="qp-page flex min-h-screen flex-col" style={{ backgroundColor: "var(--bg-page)", color: "var(--text-primary)" }}>
      <ShopHeader title="Online order subscription" subtitle={`/${shopSlug} · Subscription and renewal`} shopSlug={shopSlug}
        actions={<button type="button" onClick={() => navigate(`/shop/${shopSlug}/dashboard`)} className="rounded-xl border px-3 py-2 text-xs font-bold" style={{ borderColor: "var(--border-subtle)" }}>Dashboard</button>} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-accent)" }}>Keep receiving online print orders</p>
        <h1 className="mt-2 text-3xl font-extrabold">Choose a subscription</h1>
        <p className="mt-2 max-w-2xl text-sm" style={{ color: "var(--text-secondary)" }}>Your shop receives 5 free online orders each day. A subscription removes that daily limit.</p>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          {plans.map((plan) => (
            <article key={plan.type} className="rounded-2xl border p-5" style={surface}>
              {plan.featured && <p className="text-xs font-extrabold uppercase tracking-wider" style={{ color: "var(--text-accent)" }}>Best value</p>}
              <h2 className="mt-2 text-xl font-extrabold">{plan.label}</h2>
              <p className="mt-4 text-3xl font-black">₹{plan.price}<span className="ml-1 text-sm font-semibold" style={{ color: "var(--text-muted)" }}>/{plan.duration}</span></p>
              <p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>Unlimited online print orders for {plan.duration}.</p>
              <button type="button" disabled={Boolean(busyPlan)} onClick={() => void startSubscription(plan)} className="qp-btn-primary mt-5 w-full rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-50">{busyPlan === plan.type ? "Opening secure checkout…" : "Subscribe"}</button>
            </article>
          ))}
        </div>
        {message && <div role="status" className="mt-6 rounded-2xl border p-4 text-sm" style={{ backgroundColor: "var(--bg-accent-soft)", color: "var(--text-accent)", borderColor: "var(--border-accent)" }}>{message}</div>}
        <button type="button" onClick={() => navigate(`/shop/${shopSlug}/dashboard`)} className="mt-5 rounded-xl border px-4 py-2.5 text-sm font-bold" style={{ borderColor: "var(--border-subtle)" }}>Return to dashboard</button>
      </main>
    </div>
  );
}
