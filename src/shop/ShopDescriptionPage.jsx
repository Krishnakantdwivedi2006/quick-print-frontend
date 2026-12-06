import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ShopApiClient from "../api/shopAPI.js";
import { useShopAuth } from "../context/authContext.jsx";
import ShopHeader from "./ShopHeader.jsx";

const themeStyles = {
  page: { backgroundColor: "var(--bg-page)", color: "var(--text-primary)" },
  surface: { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", boxShadow: "var(--shadow-card)" },
  mutedSurface: { backgroundColor: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)" },
  muted: { color: "var(--text-muted)" },
  secondary: { color: "var(--text-secondary)" },
  accent: { color: "var(--text-accent)" },
  accentSoft: { backgroundColor: "var(--bg-accent-soft)", borderColor: "var(--border-accent)", color: "var(--text-accent)" },
  secondarySoft: { backgroundColor: "var(--bg-secondary-soft)", borderColor: "var(--border-secondary)", color: "var(--text-secondary-accent)" },
  dangerSoft: { backgroundColor: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" },
  border: { borderColor: "var(--border-subtle)" },
  overlay: { backgroundColor: "rgba(0, 0, 0, 0.58)" },
};

const RATE_FIELDS = [
  { key: "bw_per_page", label: "Black and white · per page", step: "0.5" },
  { key: "color_per_page", label: "Color · per page", step: "0.5" },
  { key: "file_binding_fee", label: "Stick file binding · per copy", step: "1" },
  { key: "spiral_binding_fee", label: "Spiral binding · per copy", step: "1" },
];

const CAPABILITY_FIELDS = [
  { key: "color_available", title: "Color printing", description: "Let customers choose color printing." },
  { key: "spiral_available", title: "Spiral binding", description: "Offer spiral binding for supported files." },
  { key: "file_binding_available", title: "Stick file binding", description: "Offer stick file binding for supported files." },
  { key: "duplex_available", title: "Double-sided printing", description: "Let customers choose duplex printing." },
];

export default function ShopDescriptionPage({ shopSlug: propSlug }) {
  const navigate = useNavigate();
  const { shopSlug: routeSlug } = useParams();
  const { user, isAuthenticated, clearToken } = useShopAuth();
  const shopSlug = routeSlug || propSlug || user?.shopSlug || "";
  const [shopName, setShopName] = useState("");
  const [rates, setRates] = useState(null);
  const [savedRates, setSavedRates] = useState(null);
  const [capabilities, setCapabilities] = useState(null);
  const [savedCapabilities, setSavedCapabilities] = useState(null);
  const [autoPrintEnabled, setAutoPrintEnabled] = useState(false);
  const [savedAutoPrintEnabled, setSavedAutoPrintEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState({ type: "", text: "" });
  const [confirmAutoPrintOpen, setConfirmAutoPrintOpen] = useState(false);
  const [pendingAutoPrintValue, setPendingAutoPrintValue] = useState(false);

  useEffect(() => {
    let active = true;
    if (!isAuthenticated || !shopSlug) {
      navigate("/shop/login", { replace: true });
      return () => { active = false; };
    }

    async function loadPricing() {
      setIsLoading(true);
      setStatus({ type: "", text: "" });
      try {
        const settings = await ShopApiClient.getShopPricing();
        if (!active) return;
        setShopName(settings.shopName || "");
        setRates(settings.rates);
        setSavedRates(settings.rates);
        setCapabilities(settings.capabilities);
        setSavedCapabilities(settings.capabilities);
        setAutoPrintEnabled(Boolean(settings.auto_print_enabled));
        setSavedAutoPrintEnabled(Boolean(settings.auto_print_enabled));
      } catch (error) {
        if (!active) return;
        if (error?.status === 401 || error?.status === 403) {
          clearToken();
          navigate("/shop/login", { replace: true });
          return;
        }
        setStatus({ type: "error", text: error?.message || "Could not load shop pricing." });
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadPricing();
    return () => { active = false; };
  }, [clearToken, isAuthenticated, navigate, shopSlug]);

  const handleRateChange = (key, value) => {
    setRates((current) => ({ ...current, [key]: value }));
    setStatus({ type: "", text: "" });
  };

  const handleToggleCapability = (key) => {
    setCapabilities((current) => ({ ...current, [key]: !current[key] }));
    setStatus({ type: "", text: "" });
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!rates || !capabilities) return;

    const cleanRates = {};
    for (const { key, label } of RATE_FIELDS) {
      const value = Number(rates[key]);
      if (!Number.isFinite(value) || value < 0) {
        setStatus({ type: "error", text: `Enter a valid non-negative amount for ${label.toLowerCase()}.` });
        return;
      }
      cleanRates[key] = value;
    }

    setIsSaving(true);
    setStatus({ type: "", text: "" });
    try {
      const settings = await ShopApiClient.updateShopPricing({
        rates: cleanRates,
        capabilities,
        auto_print_enabled: autoPrintEnabled,
      });
      setShopName(settings.shopName || shopName);
      setRates(settings.rates);
      setSavedRates(settings.rates);
      setCapabilities(settings.capabilities);
      setSavedCapabilities(settings.capabilities);
      setAutoPrintEnabled(Boolean(settings.auto_print_enabled));
      setSavedAutoPrintEnabled(Boolean(settings.auto_print_enabled));
      setStatus({ type: "success", text: "Pricing and shop options saved." });
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setStatus({ type: "error", text: error?.message || "Could not save pricing changes." });
    } finally {
      setIsSaving(false);
    }
  };

  const hasPricingChanges = Boolean(rates && savedRates && capabilities && savedCapabilities)
    && (RATE_FIELDS.some(({ key }) => String(rates[key] ?? "").trim() === "" || Number(rates[key]) !== Number(savedRates[key]))
      || CAPABILITY_FIELDS.some(({ key }) => Boolean(capabilities[key]) !== Boolean(savedCapabilities[key]))
      || autoPrintEnabled !== savedAutoPrintEnabled);

  if (!isAuthenticated) return null;

  if (isLoading) {
    return <main className="qp-page flex min-h-screen items-center justify-center p-6" style={themeStyles.page}><p className="rounded-2xl border p-5 text-sm font-semibold" style={themeStyles.surface}>Loading pricing and shop options…</p></main>;
  }

  if (!rates || !capabilities) {
    return (
      <main className="qp-page flex min-h-screen items-center justify-center p-6" style={themeStyles.page}>
        <section className="w-full max-w-md rounded-2xl border p-6" style={themeStyles.surface}>
          <h1 className="text-xl font-extrabold">Pricing settings unavailable</h1>
          <p className="mt-2 text-sm" style={themeStyles.secondary}>{status.text || "Shop settings could not be loaded."}</p>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => window.location.reload()} className="qp-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold">Try again</button>
            <button type="button" onClick={() => navigate(`/shop/${shopSlug}/dashboard`)} className="rounded-xl border px-4 py-2.5 text-sm font-bold" style={themeStyles.border}>Dashboard</button>
          </div>
        </section>
      </main>
    );
  }

  // <p className="mb-2 inline-flex rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-widest" style={themeStyles.secondarySoft}>Step 2 of 3 · Shop details</p>

  return (
    <div className="qp-page flex min-h-screen flex-col" style={themeStyles.page}>
      <ShopHeader title={shopName} subtitle={` Pricing & options`} shopSlug={shopSlug}
        actions={<button type="button" onClick={() => navigate(`/shop/${shopSlug}/dashboard`)} className="rounded-xl border px-3 py-2 text-xs font-bold" style={themeStyles.border}>Dashboard</button>} />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <div className="mb-6">
          <p className="mb-2 inline-flex rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-widest" style={themeStyles.secondarySoft}>Step 3 of 3 · Pricing & options</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Manage print rates and services</h1>
          <p className="mt-2 text-sm" style={themeStyles.secondary}>Set the prices and print options customers can choose for this shop.</p>
        </div>

        {status.text && <div role="status" className="mb-5 rounded-2xl border px-4 py-3 text-sm font-semibold" style={status.type === "success" ? themeStyles.accentSoft : themeStyles.dangerSoft}>{status.text}</div>}

        <form onSubmit={handleSave} className="space-y-7 rounded-2xl border p-5 sm:p-7" style={themeStyles.surface}>
          <section className="space-y-4">
            <div>
              <h2 className="text-base font-extrabold">Print and binding rates</h2>
              <p className="mt-1 text-xs" style={themeStyles.muted}>Amounts are in Indian rupees. Existing customer orders keep their saved price.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {RATE_FIELDS.map((field) => (
                <label key={field.key} htmlFor={field.key} className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={themeStyles.muted}>{field.label}</span>
                  <span className="relative block">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold" style={themeStyles.muted}>₹</span>
                    <input id={field.key} type="number" min="0" step={field.step} required value={rates[field.key] ?? ""} onChange={(event) => handleRateChange(field.key, event.target.value)} className="qp-input w-full rounded-xl border py-2.5 pl-8 pr-3.5 text-sm font-semibold" />
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="space-y-3 border-t pt-5" style={themeStyles.border}>
            <div>
              <h2 className="text-base font-extrabold">Services available to customers</h2>
              <p className="mt-1 text-xs" style={themeStyles.muted}>Turn off options that your shop cannot currently provide.</p>
            </div>
            {CAPABILITY_FIELDS.map((field) => (
              <SettingToggle key={field.key} title={field.title} description={field.description} checked={Boolean(capabilities[field.key])} onChange={() => handleToggleCapability(field.key)} />
            ))}
          </section>

          <section className="space-y-3 border-t pt-5" style={themeStyles.border}>
            <div>
              <h2 className="text-base font-extrabold">Print workflow preference</h2>
              <p className="mt-1 text-xs" style={themeStyles.muted}>This setting is saved with your shop. Automatic printing requires a connected print workflow.</p>
            </div>
            <SettingToggle title="Auto-print paid orders" description="Save the preference for your connected print workflow." checked={autoPrintEnabled} onChange={() => { setPendingAutoPrintValue(!autoPrintEnabled); setConfirmAutoPrintOpen(true); }} accent="secondary" />
          </section>

          <div className="flex flex-col-reverse justify-between gap-3 border-t pt-5 sm:flex-row sm:items-center" style={themeStyles.border}>
            <button type="submit" disabled={isSaving || !hasPricingChanges} className="qp-btn-primary rounded-xl px-6 py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">{isSaving ? "Saving…" : "Save pricing and options"}</button>
            {status.type === "success" && <button type="button" onClick={() => navigate(`/shop/${shopSlug}/dashboard`)} className="qp-btn-secondary rounded-xl px-5 py-3 text-sm font-bold">Finish setup</button>}
          </div>
        </form>
      </main>

      {confirmAutoPrintOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={themeStyles.overlay} role="dialog" aria-modal="true" aria-labelledby="autoprint-title">
          <section className="w-full max-w-md space-y-4 rounded-2xl border p-6" style={themeStyles.surface}>
            <h2 id="autoprint-title" className="text-lg font-extrabold">{pendingAutoPrintValue ? "Enable auto-print preference?" : "Disable auto-print preference?"}</h2>
            <p className="text-sm" style={themeStyles.secondary}>This changes the saved shop preference. A connected print workflow is needed to print orders automatically.</p>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setConfirmAutoPrintOpen(false)} className="rounded-xl border px-4 py-2.5 text-sm font-bold" style={themeStyles.border}>Cancel</button>
              <button type="button" onClick={() => { setAutoPrintEnabled(pendingAutoPrintValue); setConfirmAutoPrintOpen(false); setStatus({ type: "", text: "Preference changed. Save pricing and options to apply it." }); }} className="qp-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold">Confirm</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function SettingToggle({ title, description, checked, onChange, accent = "primary" }) {
  const backgroundColor = checked
    ? (accent === "secondary" ? "var(--bg-secondary)" : "var(--bg-accent)")
    : "var(--border-strong)";
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3" style={themeStyles.mutedSurface}>
      <div>
        <p className="text-sm font-bold">{title}</p>
        <p className="text-xs" style={themeStyles.muted}>{description}</p>
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={title} onClick={onChange} className="relative inline-flex h-7 w-12 shrink-0 rounded-full transition-colors" style={{ backgroundColor }}>
        <span className="absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform" style={{ transform: checked ? "translateX(1.5rem)" : "translateX(0.125rem)" }} />
      </button>
    </div>
  );
}
