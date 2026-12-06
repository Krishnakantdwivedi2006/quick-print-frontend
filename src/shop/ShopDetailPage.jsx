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
  dangerSoft: { backgroundColor: "var(--bg-danger-soft)", borderColor: "var(--border-danger)", color: "var(--text-danger)" },
  border: { borderColor: "var(--border-subtle)" },
  overlay: { backgroundColor: "rgba(0, 0, 0, 0.88)" },
  modalSurface: {
    backgroundColor: "#111315",
    borderColor: "var(--border-subtle)",
    boxShadow: "var(--shadow-card)",
  },
};

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("en-IN", { dateStyle: "long" }).format(date);
}

export default function ShopDetailPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, setToken, clearToken } = useShopAuth();
  const [shop, setShop] = useState(null);
  const [shopName, setShopName] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingName, setIsSavingName] = useState(false);
  const [isSavingLocation, setIsSavingLocation] = useState(false);
  const [isLocatingShop, setIsLocatingShop] = useState(false);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isSchedulingDeletion, setIsSchedulingDeletion] = useState(false);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [deletionDialogOpen, setDeletionDialogOpen] = useState(false);
  const [deletionOtpSent, setDeletionOtpSent] = useState(false);
  const [acknowledgedDeletion, setAcknowledgedDeletion] = useState(false);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    if (!isAuthenticated || !user?.shopId) {
      navigate("/shop/login", { replace: true });
      return () => { active = false; };
    }
    async function loadShop() {
      setIsLoading(true);
      setError("");
      try {
        const result = await ShopApiClient.getShopDetails();
        if (!active) return;
        setShop(result);
        setShopName(result.shopName || "");
        setLatitude(result.latitude == null ? "" : String(result.latitude));
        setLongitude(result.longitude == null ? "" : String(result.longitude));
      } catch (loadError) {
        if (!active) return;
        if (loadError?.status === 401 || loadError?.status === 403) {
          clearToken();
          navigate("/shop/login", { replace: true });
          return;
        }
        setError(loadError?.message || "Could not load shop details.");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadShop();
    return () => { active = false; };
  }, [clearToken, isAuthenticated, navigate, user?.shopId]);

  const handleRename = async () => {
    const nextName = shopName.trim();
    if (!nextName) {
      setError("Enter a shop name before saving.");
      setRenameDialogOpen(false);
      return;
    }
    if (nextName === shop?.shopName) {
      setRenameDialogOpen(false);
      return;
    }
    setIsSavingName(true);
    setError("");
    setNotice("");
    try {
      const result = await ShopApiClient.updateShopName(nextName);
      if (!setToken(result.token)) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setShop(result.shop);
      setShopName(result.shop.shopName);
      setRenameDialogOpen(false);
      setNotice(`Shop name and public link updated. New link: /shop/${result.shop.shopSlug}`);
    } catch (saveError) {
      if (saveError?.status === 401 || saveError?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setError(saveError?.message || "Could not update the shop name.");
      setRenameDialogOpen(false);
    } finally {
      setIsSavingName(false);
    }
  };

  const handleCaptureShopLocation = () => {
    if (!navigator.geolocation) {
      setError("Location is not available in this browser.");
      return;
    }
    setIsLocatingShop(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLatitude(coords.latitude.toFixed(7));
        setLongitude(coords.longitude.toFixed(7));
        setIsLocatingShop(false);
        setNotice("Shop coordinates captured. Save the location to make it visible to nearby customers.");
      },
      (locationError) => {
        setIsLocatingShop(false);
        setError(
          locationError.code === 1
            ? "Allow location access in your browser to capture the shop location."
            : "Could not get the shop location. Enter the coordinates manually."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleSaveLocation = async () => {
    setIsSavingLocation(true);
    setError("");
    setNotice("");
    try {
      const updated = await ShopApiClient.updateShopLocation(latitude.trim() || null, longitude.trim() || null);
      setShop((current) => ({ ...current, ...updated }));
      setLatitude(updated.latitude == null ? "" : String(updated.latitude));
      setLongitude(updated.longitude == null ? "" : String(updated.longitude));
      setNotice(
        updated.latitude == null
          ? "Shop location removed."
          : "Shop location saved. Customers within 5 km can now find your shop."
      );
    } catch (saveError) {
      if (saveError?.status === 401 || saveError?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setError(saveError?.message || "Could not save the shop location.");
    } finally {
      setIsSavingLocation(false);
    }
  };

  const handleSendDeletionOtp = async () => {
    setIsSendingOtp(true);
    setError("");
    try {
      await ShopApiClient.requestShopAccountDeletionOtp();
      setDeletionOtpSent(true);
      setOtp("");
    } catch (requestError) {
      if (requestError?.status === 401 || requestError?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setError(requestError?.message || "Could not send the verification code.");
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleScheduleDeletion = async (event) => {
    event.preventDefault();
    setIsSchedulingDeletion(true);
    setError("");
    try {
      const result = await ShopApiClient.confirmShopAccountDeletion(otp);
      setShop((current) => ({
        ...current,
        isActive: false,
        onlinePaymentsEnabled: false,
        deletionRequestedAt: new Date().toISOString(),
        scheduledDeletionAt: result.scheduledDeletionAt,
      }));
      setDeletionDialogOpen(false);
      setDeletionOtpSent(false);
      setAcknowledgedDeletion(false);
      setOtp("");
      setNotice(`Your shop is delisted. Account and order data are scheduled for deletion on ${formatDate(result.scheduledDeletionAt)}.`);
    } catch (confirmError) {
      if (confirmError?.status === 401 || confirmError?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setError(confirmError?.message || "Could not verify the code or schedule removal.");
    } finally {
      setIsSchedulingDeletion(false);
    }
  };

  if (!isAuthenticated) return null;
  if (isLoading) {
    return (
      <main className="qp-page flex min-h-screen items-center justify-center p-6" style={themeStyles.page}>
        <p className="rounded-2xl border p-5 text-sm font-semibold" style={themeStyles.surface}>
          Loading shop details…
        </p>
      </main>
    );
  }
  if (!shop) {
    return (
      <main className="qp-page flex min-h-screen items-center justify-center p-6" style={themeStyles.page}>
        <section className="w-full max-w-md rounded-2xl border p-6" style={themeStyles.surface}>
          <h1 className="text-xl font-extrabold">Shop details unavailable</h1>
          <p className="mt-2 text-sm" style={themeStyles.secondary}>{error}</p>
          <button
            type="button"
            onClick={() => navigate(`/shop/${user?.shopSlug}/dashboard`)}
            className="qp-btn-primary mt-5 rounded-xl px-4 py-2.5 text-sm font-bold"
          >
            Back to dashboard
          </button>
        </section>
      </main>
    );
  }

  const deletionPending = Boolean(shop.scheduledDeletionAt);
  const locationMatchesSaved = (draft, saved) => {
    if (String(draft).trim() === "") return saved == null;
    return saved != null && Number(draft) === Number(saved);
  };
  const locationChanged =
    !locationMatchesSaved(latitude, shop.latitude) || !locationMatchesSaved(longitude, shop.longitude);

  return (
    <div className="qp-page flex min-h-screen flex-col" style={themeStyles.page}>
      <ShopHeader title={shop.shopName} subtitle={shop?.ownerName.toUpperCase() || "Shop owner"}
        actions={<button type="button" onClick={() => navigate(`/shop/${shop.shopSlug}/dashboard`)} className="rounded-xl border px-3 py-2 text-xs font-bold" style={themeStyles.border}>Dashboard</button>} />


      <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <div>
          
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Manage your shop</h1>
          <p className="mt-1.5 text-sm" style={themeStyles.secondary}>
            Configure your public storefront identity, map coordinates, and account settings.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-2xl border px-4 py-3 text-sm font-semibold" style={themeStyles.dangerSoft}>
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="rounded-2xl border px-4 py-3 text-sm font-semibold" style={themeStyles.accentSoft}>
            {notice}
          </div>
        )}

        {deletionPending && (
          <section className="space-y-1.5 rounded-2xl border p-5" style={themeStyles.dangerSoft}>
            <h2 className="text-base font-extrabold">Account removal scheduled</h2>
            <p className="text-sm leading-relaxed">
              Your shop is delisted and cannot accept online payments. Shop details, payout details, and orders are
              scheduled to be deleted on <strong>{formatDate(shop.scheduledDeletionAt)}</strong>.
            </p>
          </section>
        )}

        <div className="rounded-2xl border p-5 sm:p-8" style={themeStyles.surface}>
          <section className="space-y-5">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight">Public shop name</h2>
              <p className="mt-1 text-sm" style={themeStyles.muted}>
                Changing your shop name automatically generates a new public storefront link.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={themeStyles.muted}>
                  Shop name
                </span>
                <input
                  value={shopName}
                  maxLength={160}
                  disabled={deletionPending || isSavingName}
                  onChange={(event) => {
                    setShopName(event.target.value);
                    setError("");
                  }}
                  className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold disabled:opacity-60"
                />
              </label>

              <div className="rounded-xl border px-3.5 py-2.5" style={themeStyles.mutedSurface}>
                <span className="block text-xs font-bold uppercase tracking-wider" style={themeStyles.muted}>
                  Current customer link
                </span>
                <p className="mt-1 break-all text-sm font-semibold">
                  {window.location.origin}/shop/{shop.shopSlug}
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
              <p className="text-xs" style={themeStyles.muted}>
                Existing QR codes or bookmarks using the previous link will need to be updated.
              </p>
              <button
                type="button"
                disabled={deletionPending || isSavingName || shopName.trim() === shop.shopName}
                onClick={() => setRenameDialogOpen(true)}
                className="qp-btn-primary shrink-0 rounded-xl px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSavingName ? "Saving…" : "Update shop name"}
              </button>
            </div>
          </section>

          <hr className="my-7 border-0 border-t" style={themeStyles.border} />

          <section className="space-y-5">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight">Shop location</h2>
              <p className="mt-1 text-sm" style={themeStyles.muted}>
                Set your counter’s coordinates so nearby customers can see distance, print prices, and directions on the map.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={themeStyles.muted}>
                  Latitude
                </span>
                <input
                  type="number"
                  step="any"
                  min="-90"
                  max="90"
                  value={latitude}
                  disabled={deletionPending || isSavingLocation}
                  onChange={(event) => setLatitude(event.target.value)}
                  placeholder="e.g. 12.9716"
                  className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold disabled:opacity-60"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={themeStyles.muted}>
                  Longitude
                </span>
                <input
                  type="number"
                  step="any"
                  min="-180"
                  max="180"
                  value={longitude}
                  disabled={deletionPending || isSavingLocation}
                  onChange={(event) => setLongitude(event.target.value)}
                  placeholder="e.g. 77.5946"
                  className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold disabled:opacity-60"
                />
              </label>
            </div>

            <div className="flex flex-col justify-between gap-3 pt-1 sm:flex-row sm:items-center">
              <p className="text-xs" style={themeStyles.muted}>
                {latitude && longitude
                  ? "Coordinates are ready to save."
                  : "No location saved. Capture via device GPS or enter manually."}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={deletionPending || isLocatingShop || isSavingLocation}
                  onClick={handleCaptureShopLocation}
                  className="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-50"
                  style={themeStyles.border}
                >
                  {isLocatingShop ? "Locating…" : "Use current location"}
                </button>
                {(latitude || longitude) && <button type="button" disabled={deletionPending || isSavingLocation} onClick={() => { setLatitude(""); setLongitude(""); }} className="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={themeStyles.border}>Clear</button>}
                <button
                  type="button"
                  disabled={deletionPending || isSavingLocation || isLocatingShop || !locationChanged}
                  onClick={() => void handleSaveLocation()}
                  className="qp-btn-primary rounded-xl px-5 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSavingLocation ? "Saving…" : "Save location"}
                </button>
              </div>
            </div>
          </section>

          {!deletionPending && (
            <>
              <hr className="my-7 border-0 border-t" style={themeStyles.border} />

              <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-base font-extrabold tracking-tight">Account removal</h2>
                  <p className="mt-1 text-sm" style={themeStyles.muted}>
                    Delist your shop and schedule permanent deletion of your account and order history.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setDeletionOtpSent(false);
                    setAcknowledgedDeletion(false);
                    setDeletionDialogOpen(true);
                  }}
                  className="shrink-0 rounded-xl border px-4 py-2.5 text-sm font-bold transition-opacity hover:opacity-90"
                  style={themeStyles.dangerSoft}
                >
                  Remove my account
                </button>
              </section>
            </>
          )}
        </div>
      </main>

      {renameDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={themeStyles.overlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="rename-title"
        >
          <section
            className="qp-dialog-card w-full max-w-md space-y-4 rounded-2xl border p-5 sm:p-6"
            style={themeStyles.surface}
          >
            <h2 id="rename-title" className="text-lg font-extrabold">
              Change shop name and link?
            </h2>
            <p className="text-sm leading-relaxed" style={themeStyles.secondary}>
              Your shop name will change to <strong>{shopName.trim()}</strong>. The public slug and customer link will
              also change from <strong>/{shop.shopSlug}</strong>. Existing QR codes and links using the old slug will
              stop opening this shop.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isSavingName}
                onClick={() => setRenameDialogOpen(false)}
                className="rounded-xl border px-4 py-2.5 text-sm font-bold"
                style={themeStyles.border}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingName}
                onClick={() => void handleRename()}
                className="qp-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50"
              >
                {isSavingName ? "Updating…" : "Confirm change"}
              </button>
            </div>
          </section>
        </div>
      )}

      {deletionDialogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={themeStyles.overlay}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-title"
        >
          <section
            className="w-full max-w-md space-y-4 rounded-2xl border p-5 sm:p-6"
            style={themeStyles.modalSurface}
          >
            <h2 id="delete-title" className="text-lg font-extrabold">
              Remove my account?
            </h2>

            {error && (
              <p role="alert" className="text-sm font-semibold" style={themeStyles.accent}>
                {error}
              </p>
            )}

            <p className="text-sm leading-relaxed" style={themeStyles.secondary}>
              Your shop will be delisted immediately and online payments will be disabled. After email OTP
              verification, your shop account, payout details, and all saved orders will be permanently deleted in 30
              days. Existing QR codes and customer links will stop working.
            </p>

            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed" style={themeStyles.secondary}>
              <li>Customers will no longer find your shop or place new orders.</li>
              <li>Online payments will be disabled immediately.</li>
              <li>At the scheduled date, saved orders and account details will be permanently deleted.</li>
            </ul>

            {!deletionOtpSent ? (
              <>
                <label className="flex cursor-pointer items-start gap-3 pt-1 text-sm leading-relaxed" style={themeStyles.secondary}>
                  <input
                    type="checkbox"
                    checked={acknowledgedDeletion}
                    onChange={(event) => setAcknowledgedDeletion(event.target.checked)}
                    className="mt-1 shrink-0"
                  />
                  <span>
                    I understand that my shop will be delisted immediately and its orders and account details will be
                    permanently deleted after the 30-day period.
                  </span>
                </label>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setDeletionDialogOpen(false)}
                    className="rounded-xl border px-4 py-2.5 text-sm font-bold"
                    style={themeStyles.border}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!acknowledgedDeletion || isSendingOtp}
                    onClick={() => void handleSendDeletionOtp()}
                    className="qp-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50"
                  >
                    {isSendingOtp ? "Sending code…" : "Send code"}
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleScheduleDeletion} className="space-y-4 pt-1">
                <p className="text-sm leading-relaxed" style={themeStyles.secondary}>
                  A 6-digit verification code was sent to the verified email for this shop. It expires shortly.
                </p>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={themeStyles.muted}>
                    Email verification code
                  </span>
                  <input
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    placeholder="••••••"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-center text-lg font-bold tracking-[0.35em]"
                  />
                </label>

                <div className="flex flex-wrap justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isSendingOtp || isSchedulingDeletion}
                    onClick={() => void handleSendDeletionOtp()}
                    className="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-50"
                    style={themeStyles.border}
                  >
                    {isSendingOtp ? "Sending…" : "Resend code"}
                  </button>
                  <button
                    type="button"
                    disabled={isSchedulingDeletion}
                    onClick={() => setDeletionDialogOpen(false)}
                    className="rounded-xl border px-4 py-2.5 text-sm font-bold"
                    style={themeStyles.border}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={otp.length !== 6 || isSchedulingDeletion}
                    className="qp-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50"
                  >
                    {isSchedulingDeletion ? "Verifying…" : "Confirm deletion"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}