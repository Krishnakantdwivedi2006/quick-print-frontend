import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  overlay: { backgroundColor: "rgba(0, 0, 0, 0.58)" },
  dangerSoft: { backgroundColor: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" },
  border: { borderColor: "var(--border-subtle)" },
};

const EMPTY_ACCOUNT = {
  account_holder_name: "",
  upi_id: "",
  bank_name: "",
  ifsc_code: "",
};

export default function AccountDetail() {
  const navigate = useNavigate();
  const { user, isAuthenticated, clearToken } = useShopAuth();
  const shopSlug = user?.shopSlug || "";
  const shopName = user?.shopName || "";
  const [account, setAccount] = useState(EMPTY_ACCOUNT);
  const [savedAccount, setSavedAccount] = useState(EMPTY_ACCOUNT);
  const [accountNumber, setAccountNumber] = useState("");
  const [confirmAccountNumber, setConfirmAccountNumber] = useState("");
  const [maskedAccountNumber, setMaskedAccountNumber] = useState("");
  const [pricingAlreadySet, setPricingAlreadySet] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [onlinePaymentsEnabled, setOnlinePaymentsEnabled] = useState(false);
  const [removeDialogOpen, setRemoveDialogOpen] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);

  useEffect(() => {
    let active = true;
    if (!isAuthenticated || !shopSlug) {
      navigate("/shop/login", { replace: true });
      return () => { active = false; };
    }

    async function loadAccount() {
      setIsLoading(true);
      setError("");
      try {
        const [result, pricing] = await Promise.all([
          ShopApiClient.getShopPaymentAccount(),
          ShopApiClient.getShopPricing().catch(() => ({ pricingConfigured: true })),
        ]);
        if (!active) return;
        const loadedAccount = {
          account_holder_name: result.account_holder_name || "",
          upi_id: result.upi_id || "",
          bank_name: result.bank_name || "",
          ifsc_code: result.ifsc_code || "",
        };
        setAccount(loadedAccount);
        setSavedAccount(loadedAccount);
        setMaskedAccountNumber(result.masked_account_number || "");
        setPricingAlreadySet(Boolean(pricing.pricingConfigured));
        setOnlinePaymentsEnabled(Boolean(result.online_payments_enabled));
      } catch (loadError) {
        if (!active) return;
        if (loadError?.status === 401 || loadError?.status === 403) {
          clearToken();
          navigate("/shop/login", { replace: true });
          return;
        }
        setError(loadError?.message || "Could not load payment account details.");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadAccount();
    return () => { active = false; };
  }, [clearToken, isAuthenticated, navigate, shopSlug]);

  const handleChange = (field, value) => {
    setAccount((current) => ({ ...current, [field]: value }));
    setError("");
    setSaved(false);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    setSaved(false);

    if (!account.account_holder_name.trim()) {
      setError("Account holder name is required.");
      return;
    }
    if (!account.upi_id.trim() && !accountNumber.trim() && !maskedAccountNumber) {
      setError("Enter a UPI ID or complete bank account details.");
      return;
    }
    if (accountNumber.trim() && accountNumber.trim() !== confirmAccountNumber.trim()) {
      setError("The account numbers do not match.");
      return;
    }
    if (accountNumber.trim() && (!account.bank_name.trim() || !account.ifsc_code.trim())) {
      setError("Bank name and IFSC code are required with an account number.");
      return;
    }

    const payload = {
      account_holder_name: account.account_holder_name.trim(),
      upi_id: account.upi_id.trim(),
      bank_name: account.bank_name.trim(),
      ifsc_code: account.ifsc_code.trim().toUpperCase(),
      ...(accountNumber.trim() ? { account_number: accountNumber.trim() } : {}),
    };

    setIsSaving(true);
    try {
      const result = await ShopApiClient.updateShopPaymentAccount(payload);
      const savedFields = {
        account_holder_name: result.account_holder_name || payload.account_holder_name,
        upi_id: result.upi_id || "",
        bank_name: result.bank_name || "",
        ifsc_code: result.ifsc_code || "",
      };
      setAccount(savedFields);
      setSavedAccount(savedFields);
      setMaskedAccountNumber(result.masked_account_number || "");
      setOnlinePaymentsEnabled(Boolean(result.online_payments_enabled));
      setAccountNumber("");
      setConfirmAccountNumber("");
      setSaved(true);
    } catch (saveError) {
      if (saveError?.status === 401 || saveError?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setError(saveError?.message || "Could not save payment account details.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemovePaymentDetails = async () => {
    setIsRemoving(true);
    setError("");
    try {
      const result = await ShopApiClient.removeShopBankAccount();
      setAccount((current) => ({
        ...current,
        account_holder_name: result?.account?.account_holder_name ?? current.account_holder_name,
        upi_id: result?.account?.upi_id ?? current.upi_id,
        bank_name: "",
        ifsc_code: "",
      }));
      setAccountNumber("");
      setConfirmAccountNumber("");
      setMaskedAccountNumber("");
      setSavedAccount((current) => ({
        ...current,
        account_holder_name: result?.account?.account_holder_name ?? current.account_holder_name,
        upi_id: result?.account?.upi_id ?? current.upi_id,
        bank_name: "",
        ifsc_code: "",
      }));
      setOnlinePaymentsEnabled(Boolean(result?.account?.online_payments_enabled));
      setSaved(false);
      setRemoveDialogOpen(false);
    } catch (removeError) {
      if (removeError?.status === 401 || removeError?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setError(removeError?.message || "Could not remove bank account details.");
    } finally {
      setIsRemoving(false);
    }
  };
  const hasAccountChanges = account.account_holder_name.trim() !== savedAccount.account_holder_name
    || account.upi_id.trim().toLowerCase() !== savedAccount.upi_id
    || account.bank_name.trim() !== savedAccount.bank_name
    || account.ifsc_code.trim().toUpperCase() !== savedAccount.ifsc_code
    || Boolean(accountNumber.trim());
  if (!isAuthenticated) return null;

  if (isLoading) {
    return <main className="qp-page flex min-h-screen items-center justify-center p-6" style={themeStyles.page}><p className="rounded-2xl border p-5 text-sm font-semibold" style={themeStyles.surface}>Loading payment account…</p></main>;
  }

  return (
    <div className="qp-page flex min-h-screen flex-col" style={themeStyles.page}>
      <ShopHeader title={shopName} subtitle={` Account Details`} shopSlug={shopSlug}
              actions={<button type="button" onClick={() => navigate(`/shop/${shopSlug}/dashboard`)} className="rounded-xl border px-3 py-2 text-xs font-bold" style={themeStyles.border}>Dashboard</button>} />
      
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-7 sm:px-6 sm:py-9">
        <div className="mb-6">
          <p className="mb-2 inline-flex rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-widest" style={themeStyles.secondarySoft}>Step 2 of 3 · Account Setup</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Payment account details</h1>
          <p className="mt-2 text-sm" style={themeStyles.secondary}>Add a UPI ID or bank account for customer payments. Account numbers are encrypted before they are saved.</p>
        </div>

        {error && <div role="alert" className="mb-5 rounded-2xl border px-4 py-3 text-sm font-semibold" style={themeStyles.dangerSoft}>{error}</div>}
        {saved && <div role="status" className="mb-5 rounded-2xl border px-4 py-3 text-sm font-semibold" style={themeStyles.accentSoft}>Payment details saved. You can continue to pricing setup.</div>}
        {(account.bank_name || account.ifsc_code || maskedAccountNumber) && (
          <div role="note" className="mb-5 rounded-2xl border px-4 py-3 text-sm" style={themeStyles.secondarySoft}>
            {account.upi_id
              ? <><strong>Bank account notice:</strong> Removing the bank details keeps your UPI payout method available for online payments.</>
              : <><strong>Online payment warning:</strong> If this is your only payout method, removing it means customers will not be able to pay online until you add another method.</>}
          </div>
        )}
        {!onlinePaymentsEnabled && <div role="status" className="mb-5 rounded-2xl border px-4 py-3 text-sm font-semibold" style={themeStyles.dangerSoft}>Online payments are currently disabled for this shop.</div>}

        <form onSubmit={handleSave} className="space-y-5 rounded-2xl border p-5 sm:p-6" style={themeStyles.surface}>
          <TextField label="Account holder or business name" required value={account.account_holder_name} onChange={(value) => handleChange("account_holder_name", value)} autoComplete="name" />
          <TextField label="UPI ID" hint="Example: name@bank" value={account.upi_id} onChange={(value) => handleChange("upi_id", value)} autoComplete="off" />

          <section className="space-y-4 border-t pt-5" style={themeStyles.border}>
            <div>
              <h2 className="text-sm font-extrabold">Bank account (optional)</h2>
              <p className="mt-1 text-xs" style={themeStyles.muted}>If you already saved an account, leave the account number blank to keep it. Only the last four digits are shown after saving.</p>
            </div>
            {maskedAccountNumber && <p className="rounded-xl border px-3.5 py-2.5 text-sm font-semibold" style={themeStyles.accentSoft}>Saved bank account: {maskedAccountNumber}</p>}
            <TextField label="Bank name" value={account.bank_name} onChange={(value) => handleChange("bank_name", value)} autoComplete="organization" />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label={maskedAccountNumber ? "New account number (optional)" : "Account number"} type="password" value={accountNumber} onChange={(value) => { setAccountNumber(value); setError(""); setSaved(false); }} autoComplete="new-password" />
              <TextField label="Confirm account number" type="password" value={confirmAccountNumber} onChange={(value) => { setConfirmAccountNumber(value); setError(""); setSaved(false); }} autoComplete="new-password" />
            </div>
            <TextField label="IFSC code" value={account.ifsc_code} onChange={(value) => handleChange("ifsc_code", value.toUpperCase())} maxLength={11} autoComplete="off" />
          </section>

          {(account.bank_name || account.ifsc_code || maskedAccountNumber) && (
            <div className="border-t pt-5" style={themeStyles.border}>
              <button type="button" disabled={isSaving || isRemoving} onClick={() => setRemoveDialogOpen(true)} className="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={themeStyles.dangerSoft}>Remove bank account details</button>
            </div>
          )}
          <div className="flex flex-col-reverse justify-between gap-3 border-t pt-5 sm:flex-row sm:items-center" style={themeStyles.border}>
            <button type="button" onClick={() => navigate("/shop/onboarding/description")} className="rounded-xl border px-5 py-3 text-sm font-bold" style={themeStyles.border}>Continue to pricing</button>
            <div className="flex flex-col gap-2 sm:flex-row">
            <button type="submit" disabled={isSaving || !hasAccountChanges} className="qp-btn-primary rounded-xl px-5 py-3 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50">{isSaving ? "Saving…" : "Save payment details"}</button>
              {!saved && !pricingAlreadySet && <button type="button" onClick={() => { if (window.confirm("You can add bank or UPI details later, but customers will not be able to pay online.")) navigate("/shop/onboarding/description"); }} className="rounded-xl border px-5 py-3 text-sm font-bold" style={themeStyles.border}>Skip for now</button>}
            </div>
          </div>
        </form>
      </main>
      {removeDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={themeStyles.overlay} role="dialog" aria-modal="true" aria-labelledby="remove-payment-title">
          <section className="w-full max-w-md space-y-4 rounded-2xl border p-6" style={themeStyles.surface}>
            <h2 id="remove-payment-title" className="text-lg font-extrabold">Remove bank account details?</h2>
            <p className="text-sm leading-relaxed" style={themeStyles.secondary}>{account.upi_id ? "This removes only the bank account, account number, and IFSC details. Your UPI payout method will remain available." : "This removes your saved bank account and is your only payout method. The shop will not be able to accept online payments until you add another payout method."}</p>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" disabled={isRemoving} onClick={() => setRemoveDialogOpen(false)} className="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={themeStyles.border}>Keep details</button>
              <button type="button" disabled={isRemoving} onClick={() => void handleRemovePaymentDetails()} className="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={themeStyles.dangerSoft}>{isRemoving ? "Removing…" : "Remove details"}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function TextField({ label, value, onChange, hint, required = false, type = "text", autoComplete = "off", maxLength }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={themeStyles.muted}>{label}{required ? " *" : ""}</span>
      {hint && <span className="mb-1.5 block text-xs" style={themeStyles.muted}>{hint}</span>}
      <input type={type} required={required} value={value} onChange={(event) => onChange(event.target.value)} autoComplete={autoComplete} maxLength={maxLength} className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold" />
    </label>
  );
}






