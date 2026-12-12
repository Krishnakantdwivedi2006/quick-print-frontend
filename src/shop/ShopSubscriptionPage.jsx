import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Check, Sparkles, ShieldCheck, Clock } from "lucide-react";
import CustomHeader from "../styles/CustomHeader.jsx";
import ShopApiClient from "../api/shopAPI.js";
import { openRazorpayCheckout } from "../utils/razorpayCheckout.js";
import { useShopAuth } from "../context/authContext.jsx";

const styles = {
  page: {
    backgroundColor: "var(--bg-page)",
    color: "var(--text-primary)",
  },
  card: {
    backgroundColor: "var(--bg-surface)",
    borderColor: "var(--border-subtle)",
    boxShadow: "var(--shadow-card)",
  },
  featuredCard: {
    backgroundColor: "var(--bg-surface)",
    borderColor: "var(--border-accent)",
    boxShadow: "var(--shadow-card)",
  },
  muted: { color: "var(--text-muted)" },
  secondary: { color: "var(--text-secondary)" },
  accent: { color: "var(--text-accent)" },
  accentSoft: {
    backgroundColor: "var(--bg-accent-soft)",
    borderColor: "var(--border-accent)",
    color: "var(--text-accent)",
  },
  secondarySoft: {
    backgroundColor: "var(--bg-secondary-soft)",
    borderColor: "var(--border-secondary)",
    color: "var(--text-secondary-accent)",
  },
  mutedBtn: {
    backgroundColor: "var(--bg-surface-muted)",
    borderColor: "var(--border-subtle)",
    color: "var(--text-primary)",
  },
};

function formatExpiry(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ShopSubscriptionPage() {
  const navigate = useNavigate();
  const { shopSlug } = useParams();
  const { user, isAuthenticated, clearToken } = useShopAuth();

  const [plans, setPlans] = useState([]);
  const [shopMeta, setShopMeta] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState("");
  const [banner, setBanner] = useState({ type: "", text: "" });

  const loadSubscriptionData = useCallback(
    async (signalActiveRef) => {
      if (!isAuthenticated || !shopSlug) {
        navigate("/shop/login", { replace: true });
        return;
      }

      setIsLoading(true);
      setBanner({ type: "", text: "" });

      try {
        const data = await ShopApiClient.getSubscriptionOverview(shopSlug);
        if (signalActiveRef && !signalActiveRef.current) return;

        setShopMeta(data?.shop || null);
        setPlans(Array.isArray(data?.plans) ? data.plans : []);
      } catch (error) {
        if (signalActiveRef && !signalActiveRef.current) return;
        if (error?.status === 401 || error?.status === 403) {
          clearToken();
          navigate("/shop/login", { replace: true });
          return;
        }
        setBanner({
          type: "error",
          text: error?.message || "Could not load subscription plans from the server.",
        });
      } finally {
        if (!signalActiveRef || signalActiveRef.current) {
          setIsLoading(false);
        }
      }
    },
    [clearToken, isAuthenticated, navigate, shopSlug]
  );

  useEffect(() => {
    const activeRef = { current: true };
    void loadSubscriptionData(activeRef);
    return () => {
      activeRef.current = false;
    };
  }, [loadSubscriptionData]);

  const startSubscription = useCallback(
    async (plan) => {
      if (!plan?.code || busyPlan) return;
      setBusyPlan(plan.code);
      setBanner({ type: "", text: "" });

      try {
        const checkout = await ShopApiClient.createSubscriptionCheckout(plan.code, shopSlug);

        const paymentResponse = await openRazorpayCheckout({
          key: checkout.keyId,
          orderId: checkout.orderId,
          amount: checkout.amount,
          currency: checkout.currency || "INR",
          name: "QuickPrint",
          description: `${plan.name} plan (${plan.durationDays} days) — Unlimited online orders`,
          prefill: {
            name: user?.ownerName || user?.owner_name || "",
            email: user?.email || "",
          },
        });

        await ShopApiClient.verifySubscriptionPayment(
          {
            subscriptionId: checkout.subscriptionId,
            ...paymentResponse,
          },
          shopSlug
        );

        setBanner({
          type: "success",
          text: `Payment verified! Your ${plan.name} subscription is now active.`,
        });

        await loadSubscriptionData();
        window.setTimeout(() => {
          navigate(`/shop/${shopSlug}/dashboard`, { replace: true });
        }, 900);
      } catch (error) {
        const isCancelled =
          error?.code === "PAYMENT_CANCELLED" ||
          /cancel/i.test(String(error?.message || ""));

        setBanner({
          type: isCancelled ? "info" : "error",
          text: isCancelled
            ? "Payment was cancelled. Your daily free limit remains unchanged until you complete checkout."
            : error?.message || "Could not complete subscription payment.",
        });
      } finally {
        setBusyPlan("");
      }
    },
    [busyPlan, loadSubscriptionData, navigate, shopSlug, user]
  );

  const headerTitle = useMemo(
    () => shopMeta?.shopName || user?.shopName || user?.shop_name || shopSlug || "Shop setup",
    [shopMeta?.shopName, shopSlug, user]
  );

  const activeBadge = useMemo(() => {
    if (!shopMeta?.isSubscribed) return null;
    const expiry = formatExpiry(shopMeta.subscriptionEndsAt);
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
        style={styles.accentSoft}
      >
        <Sparkles className="h-3.5 w-3.5" />
        <span>
          {shopMeta.planType ? `${shopMeta.planType.toUpperCase()} Active` : "Active Plan"}
          {expiry ? ` · Until ${expiry}` : ""}
        </span>
      </span>
    );
  }, [shopMeta]);

  return (
    <div className="qp-page flex min-h-screen flex-col" style={styles.page}>
      <CustomHeader
        title={headerTitle}
        subtitle="Subscription & renewal"
        shopSlug={shopSlug}
        onBack
        backLabel="Back"
        actions={activeBadge}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-extrabold uppercase tracking-widest" style={styles.accent}>
            Plans that grow with your print counter
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
            Choose a subscription
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed sm:text-base" style={styles.secondary}>
            Your free plan gets 5 daily orders.
          </p>
        </div>

        {banner.text && (
          <div
            role={banner.type === "error" ? "alert" : "status"}
            className="mt-6 flex items-center justify-between gap-4 rounded-2xl border px-4 py-3.5 text-sm font-semibold"
            style={
              banner.type === "success"
                ? styles.accentSoft
                : banner.type === "info"
                  ? styles.secondarySoft
                  : {
                      backgroundColor: "var(--bg-danger-soft, #fff1f2)",
                      borderColor: "var(--text-danger, #e11d48)",
                      color: "var(--text-danger, #e11d48)",
                    }
            }
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner({ type: "", text: "" })}
              className="cursor-pointer text-xs font-bold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-[30rem] animate-pulse rounded-3xl border p-6"
                style={styles.card}
              />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <div className="mt-8 rounded-3xl border p-8 text-center" style={styles.card}>
            <p className="text-base font-bold">No active subscription plans are configured right now.</p>
            <p className="mt-1 text-sm" style={styles.muted}>
              Please check back shortly or return to your shop dashboard.
            </p>
          </div>
        ) : (
          <div className="mt-8 grid items-stretch gap-5 md:grid-cols-3">
            {plans.map((plan) => {
              const isCurrentPlan =
                Boolean(shopMeta?.isSubscribed) && shopMeta?.planType === plan.code;
              const isBusy = busyPlan === plan.code;

              return (
                <article
                  key={plan.code}
                  className="flex flex-col rounded-3xl border p-6 transition-transform duration-150"
                  style={plan.featured ? styles.featuredCard : styles.card}
                >
                  {/* 1. Plan Title + Badge (aligned at top) */}
                  <div className="flex min-h-[2rem] items-start justify-between gap-2">
                    <h2 className="text-xl font-extrabold tracking-tight">{plan.name}</h2>
                    {plan.badgeText && (
                      <span
                        className="shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold"
                        style={plan.featured ? styles.accentSoft : styles.secondarySoft}
                      >
                        {plan.badgeText}
                      </span>
                    )}
                  </div>

                  {/* 2. Tagline slot (fixed min-height so price & button never shift) */}
                  <p
                    className="mt-1.5 flex min-h-[2.75rem] items-start text-xs leading-relaxed sm:text-sm"
                    style={styles.secondary}
                  >
                    {plan.tagline}
                  </p>

                  {/* 3. Price slot (aligned across all columns) */}
                  <div className="mt-4 flex min-h-[3.5rem] flex-wrap items-baseline gap-2">
                    <span className="text-3xl font-black tracking-tight sm:text-4xl">
                      ₹{plan.priceInr.toLocaleString("en-IN")}
                    </span>
                    {plan.compareAtInr && plan.compareAtInr > plan.priceInr && (
                      <span
                        className="text-sm font-semibold line-through"
                        style={styles.muted}
                      >
                        ₹{plan.compareAtInr.toLocaleString("en-IN")}
                      </span>
                    )}
                    <span className="text-xs font-semibold" style={styles.muted}>
                      {plan.billingLabel}
                    </span>
                  </div>

                  {/* 4. CTA Button + Summary Note (on the exact same horizontal row across all cards) */}
                  <div className="mt-4">
                    <button
                      type="button"
                      disabled={Boolean(busyPlan) || isCurrentPlan}
                      onClick={() => void startSubscription(plan)}
                      className={`w-full cursor-pointer rounded-xl px-4 py-3 text-sm font-bold transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                        plan.featured ? "qp-btn-primary" : "qp-btn-secondary"
                      }`}
                    >
                      {isBusy
                        ? "Opening secure checkout…"
                        : isCurrentPlan
                          ? "Current active plan"
                          : `Get ${plan.name} plan`}
                    </button>

                    <p
                      className="mt-2 flex min-h-[1rem] items-center justify-center text-center text-[11px] font-medium"
                      style={styles.muted}
                    >
                      {plan.summaryNote || "\u00A0"}
                    </p>
                  </div>

                  <div
                    className="my-5 border-t"
                    style={{ borderColor: "var(--border-subtle)" }}
                  />

                  {/* 5. Inheritance & Feature List */}
                  <div className="flex-1">
                    {plan.inheritsFromText && (
                      <p className="mb-3 text-xs font-bold" style={styles.secondary}>
                        {plan.inheritsFromText}
                      </p>
                    )}

                    <ul className="space-y-2.5">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2.5 text-xs sm:text-sm">
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0"
                            style={styles.accent}
                          />
                          <span style={styles.secondary}>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div
          className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 text-xs sm:text-sm"
          style={styles.card}
        >
          <div className="flex flex-wrap items-center gap-5" style={styles.secondary}>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0" style={styles.accent} />
              Payments processed securely via Razorpay
            </span>
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0" style={styles.accent} />
              Validity extends cleanly from your current expiry if renewed early
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/shop/${shopSlug}/dashboard`)}
            className="cursor-pointer rounded-xl border px-4 py-2 text-xs font-bold transition-colors hover:opacity-85 sm:text-sm"
            style={styles.mutedBtn}
          >
            Return to dashboard
          </button>
        </div>
      </main>
    </div>
  );
}