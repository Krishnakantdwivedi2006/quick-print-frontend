import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { GoogleLogin } from "@react-oauth/google";

const API_URL = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
const ADMIN_TOKEN_KEY = "qp_admin_token";
const api = axios.create({ baseURL: API_URL || undefined, timeout: 20000 });

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "—" : date.toLocaleString();
}

function Metric({ label, value, detail }) {
  return <article className="rounded-2xl border p-5" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
    <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>{label}</p>
    <p className="mt-2 text-3xl font-extrabold">{value ?? "—"}</p>
    {detail && <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{detail}</p>}
  </article>;
}

export default function AdminPage() {
  const [token, setToken] = useState(() => sessionStorage.getItem(ADMIN_TOKEN_KEY) || "");
  const [adminEmail, setAdminEmail] = useState(() => sessionStorage.getItem("qp_admin_email") || "");
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyShopId, setBusyShopId] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const loadOverview = useCallback(async (accessToken = token) => {
    if (!accessToken) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/admin/overview", { headers: { Authorization: `Bearer ${accessToken}` } });
      setOverview(data);
      setAdminEmail(data.adminEmail || "");
    } catch (requestError) {
      if (requestError.response?.status === 401 || requestError.response?.status === 403) {
        sessionStorage.removeItem(ADMIN_TOKEN_KEY);
        setToken("");
        setOverview(null);
      }
      setError(requestError.response?.data?.message || "Could not load shop information.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { if (token) void loadOverview(token); }, [token, loadOverview]);

  const handleGoogleSuccess = async (credentialResponse) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/admin/auth/google", { idToken: credentialResponse.credential });
      sessionStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      sessionStorage.setItem("qp_admin_email", data.email);
      setToken(data.token);
      setAdminEmail(data.email);
      await loadOverview(data.token);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Admin sign-in failed.");
      setLoading(false);
    }
  };

  const updateVerification = async (shop) => {
    const verified = !shop.isVerified;
    setBusyShopId(shop.id);
    setError("");
    try {
      await api.patch(`/admin/shops/${shop.id}/verification`, { verified }, { headers: { Authorization: `Bearer ${token}` } });
      await loadOverview(token);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Could not update shop verification.");
    } finally {
      setBusyShopId("");
    }
  };

  const signOut = () => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem("qp_admin_email");
    setToken("");
    setOverview(null);
    setAdminEmail("");
  };

  const visibleShops = (overview?.shops || []).filter((shop) => {
    const search = query.trim().toLowerCase();
    return !search || [shop.shopName, shop.shopSlug, shop.ownerName, shop.ownerEmail].some((item) => String(item || "").toLowerCase().includes(search));
  });

  return <div className="qp-page min-h-screen px-4 py-8 sm:px-6" style={{ background: "var(--bg-page)", color: "var(--text-primary)" }}>
    <main className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <div><p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-accent)" }}>QuickPrint · Private area</p><h1 className="mt-1 text-2xl font-extrabold">Admin dashboard</h1><p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Review registrations, subscription status, and shop verification.</p></div>
        {token && <div className="flex items-center gap-3"><span className="hidden text-sm sm:inline" style={{ color: "var(--text-muted)" }}>{adminEmail}</span><button type="button" onClick={signOut} className="rounded-xl border px-4 py-2 text-sm font-bold" style={{ borderColor: "var(--border-subtle)" }}>Sign out</button></div>}
      </header>

      {error && <div role="alert" className="rounded-xl border p-3 text-sm font-semibold" style={{ background: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>{error}</div>}

      {!token ? <section className="mx-auto max-w-xl rounded-2xl border p-6 text-center sm:p-10" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <h2 className="text-xl font-extrabold">Admin sign-in</h2><p className="my-3 text-sm" style={{ color: "var(--text-muted)" }}>Continue with the Google account configured for admin access.</p>
        <div className="flex justify-center">{loading ? <span className="text-sm" style={{ color: "var(--text-muted)" }}>Signing in…</span> : <GoogleLogin onSuccess={handleGoogleSuccess} onError={() => setError("Google sign-in failed. Please try again.")} />}</div>
      </section> : <>
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Registered shops" value={overview?.summary?.totalShops} />
          <Metric label="Subscribed" value={overview?.summary?.subscribedShops} detail="Subscriptions currently active" />
          <Metric label="Verified" value={overview?.summary?.verifiedShops} />
          <Metric label="Pending review" value={overview?.summary?.pendingVerification} />
        </section>

        <section className="overflow-hidden rounded-2xl border" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:p-5" style={{ borderColor: "var(--border-subtle)" }}>
            <div><h2 className="text-lg font-extrabold">Shops</h2><p className="text-sm" style={{ color: "var(--text-muted)" }}>{visibleShops.length} of {overview?.shops?.length || 0} registered</p></div>
            <div className="flex gap-2"><input aria-label="Search shops" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search shops or email" className="min-w-0 rounded-xl border px-3 py-2 text-sm" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /><button type="button" disabled={loading} onClick={() => void loadOverview()} className="rounded-xl border px-3 py-2 text-sm font-bold" style={{ borderColor: "var(--border-subtle)" }}>{loading ? "Loading…" : "Refresh"}</button></div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead style={{ background: "var(--bg-surface-muted)", color: "var(--text-muted)" }}><tr>{["Shop", "Owner", "Registered", "Subscription", "Ends", "Verification"].map((heading) => <th key={heading} className="px-4 py-3 text-xs font-bold uppercase tracking-wide">{heading}</th>)}</tr></thead>
              <tbody>{visibleShops.map((shop) => <tr key={shop.id} className="border-t" style={{ borderColor: "var(--border-subtle)" }}>
                <td className="px-4 py-4"><p className="font-bold">{shop.shopName}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>/{shop.shopSlug}</p></td>
                <td className="px-4 py-4"><p>{shop.ownerName}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>{shop.ownerEmail}</p></td>
                <td className="px-4 py-4">{formatDate(shop.registeredAt)}</td>
                <td className="px-4 py-4"><span className="font-bold">{shop.isSubscribed ? (shop.planType || "Active").replace(/^./, (char) => char.toUpperCase()) : "Not subscribed"}</span><p className="text-xs" style={{ color: "var(--text-muted)" }}>{shop.isSubscribed ? "Active" : shop.planType ? "Expired" : "—"}</p></td>
                <td className="px-4 py-4">{formatDate(shop.subscriptionEndsAt)}</td>
                <td className="px-4 py-4"><button type="button" disabled={busyShopId === shop.id} onClick={() => void updateVerification(shop)} className="rounded-xl border px-3 py-2 text-xs font-extrabold disabled:opacity-60" style={shop.isVerified ? { background: "var(--bg-accent-soft)", borderColor: "var(--border-accent)", color: "var(--text-accent)" } : { background: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>{busyShopId === shop.id ? "Saving…" : shop.isVerified ? "Verified · Revoke" : "Pending · Verify"}</button></td>
              </tr>)}
              {!visibleShops.length && <tr><td colSpan="6" className="px-4 py-10 text-center" style={{ color: "var(--text-muted)" }}>{loading ? "Loading shops…" : "No shops match your search."}</td></tr>}</tbody>
            </table>
          </div>
        </section>
      </>}
    </main>
  </div>;
}
