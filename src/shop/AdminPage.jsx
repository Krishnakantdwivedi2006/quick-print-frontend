import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { formatDisplayName } from "../utils/displayFormat.js";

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
  const [adminProfile, setAdminProfile] = useState(null);
  const [loginForm, setLoginForm] = useState({ email: "", password: "" });
  const [overview, setOverview] = useState(null);
  const [adminUsers, setAdminUsers] = useState([]);
  const [adminUsersError, setAdminUsersError] = useState("");
  const [adminForm, setAdminForm] = useState({ fullName: "", email: "", password: "" });
  const [creatingSubAdmin, setCreatingSubAdmin] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordError, setPasswordError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [inquiries, setInquiries] = useState([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquiryError, setInquiryError] = useState("");
  const [replyByInquiryId, setReplyByInquiryId] = useState({});
  const [busyInquiryId, setBusyInquiryId] = useState("");
  const [loading, setLoading] = useState(false);
  const [busyShopId, setBusyShopId] = useState("");
  const [lockReasonByShop, setLockReasonByShop] = useState({});
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => { sessionStorage.removeItem("qp_admin_email"); }, []);

  const loadOverview = useCallback(async (accessToken = token) => {
    if (!accessToken) return;
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/admin/overview", { headers: { Authorization: `Bearer ${accessToken}` } });
      setOverview(data);
      setAdminProfile(data.admin || null);
    } catch (requestError) {
      if (requestError.response?.status === 401 || requestError.response?.status === 403) {
        sessionStorage.removeItem(ADMIN_TOKEN_KEY);
        setToken("");
        setOverview(null);
        setAdminProfile(null);
        setAdminUsers([]);
      }
      setError(requestError.response?.data?.message || "Could not load shop information.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadAdminUsers = useCallback(async (accessToken = token) => {
    if (!accessToken) return;
    setAdminUsersError("");
    try {
      const { data } = await api.get("/admin/admins", { headers: { Authorization: `Bearer ${accessToken}` } });
      setAdminUsers(Array.isArray(data.admins) ? data.admins : []);
    } catch (requestError) {
      setAdminUsersError(requestError.response?.data?.message || "Could not load admin accounts.");
    }
  }, [token]);

  const loadInquiries = useCallback(async (accessToken = token) => {
    if (!accessToken) return;
    setInquiriesLoading(true);
    setInquiryError("");
    try {
      const { data } = await api.get("/admin/inquiries", { headers: { Authorization: `Bearer ${accessToken}` } });
      setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
    } catch (requestError) {
      setInquiryError(requestError.response?.data?.message || "Could not load contact enquiries.");
    } finally {
      setInquiriesLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setInquiries([]);
      return;
    }
    void loadOverview(token);
    void loadInquiries(token);
  }, [token, loadOverview, loadInquiries]);

  useEffect(() => {
    if (token && adminProfile?.role === "super_admin") void loadAdminUsers(token);
    else setAdminUsers([]);
  }, [adminProfile?.role, loadAdminUsers, token]);

  const handleSignIn = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/admin/auth/login", loginForm);
      sessionStorage.setItem(ADMIN_TOKEN_KEY, data.token);
      setToken(data.token);
      setAdminProfile(data.admin || null);
      setLoginForm({ email: "", password: "" });
      toast.success("Admin sign-in complete.");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Admin sign-in failed.");
    } finally {
      setLoading(false);
    }
  };

  const createSubAdmin = async (event) => {
    event.preventDefault();
    setCreatingSubAdmin(true);
    setAdminUsersError("");
    try {
      const { data } = await api.post("/admin/admins", adminForm, { headers: { Authorization: `Bearer ${token}` } });
      setAdminUsers((current) => [...current, data.admin].sort((a, b) => a.fullName.localeCompare(b.fullName)));
      setAdminForm({ fullName: "", email: "", password: "" });
      toast.success("Sub-admin added.");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not add this sub-admin.";
      setAdminUsersError(message);
      toast.error(message);
    } finally {
      setCreatingSubAdmin(false);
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

  const setShopDashboardLock = async (shop) => {
    const locked = !shop.isAdminLocked;
    const reason = String(lockReasonByShop[shop.id] ?? shop.adminLockReason ?? "").trim();
    setBusyShopId(shop.id);
    setError("");
    try {
      await api.patch(`/admin/shops/${shop.id}/lock`, { locked, reason }, { headers: { Authorization: `Bearer ${token}` } });
      toast.success(locked ? "Shop dashboard locked." : "Shop dashboard unlocked.");
      await loadOverview(token);
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not update shop dashboard access.";
      setError(message);
      toast.error(message);
    } finally {
      setBusyShopId("");
    }
  };

  const replyToInquiry = async (inquiry) => {
    const reply = String(replyByInquiryId[inquiry.id] || "").trim();
    if (!reply) {
      setInquiryError("Write a reply before sending it.");
      return;
    }
    setBusyInquiryId(inquiry.id);
    setInquiryError("");
    try {
      const { data } = await api.post(`/admin/inquiries/${inquiry.id}/reply`, { reply }, { headers: { Authorization: `Bearer ${token}` } });
      setInquiries((current) => current.map((item) => item.id === inquiry.id ? data.inquiry : item));
      setReplyByInquiryId((current) => ({ ...current, [inquiry.id]: "" }));
      toast.success("Reply emailed to the person who submitted the enquiry.");
    } catch (requestError) {
      const message = requestError.response?.data?.message || "Could not email this reply.";
      setInquiryError(message);
      toast.error(message);
      if (requestError.response?.data?.code === "INQUIRY_EMAIL_FAILED") {
        setInquiries((current) => current.map((item) => item.id === inquiry.id
          ? { ...item, replyBody: reply, replyStatus: "FAILED", status: "OPEN" }
          : item));
      }
    } finally {
      setBusyInquiryId("");
    }
  };

  const signOut = () => {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    sessionStorage.removeItem("qp_admin_email");
    setToken("");
    setOverview(null);
    setAdminProfile(null);
    setLoginForm({ email: "", password: "" });
    setAdminUsers([]);
    setInquiries([]);
  };

  const changeOwnPassword = async (event) => {
    event.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("The new passwords do not match.");
      return;
    }
    setChangingPassword(true);
    setPasswordError("");
    try {
      await api.patch("/admin/auth/password", {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      }, { headers: { Authorization: `Bearer ${token}` } });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success("Password changed. Sign in again with the new password.");
      signOut();
    } catch (requestError) {
      setPasswordError(requestError.response?.data?.message || "Could not change your password.");
    } finally {
      setChangingPassword(false);
    }
  };

  const visibleShops = (overview?.shops || []).filter((shop) => {
    const search = query.trim().toLowerCase();
    return !search || [shop.shopName, shop.shopSlug, shop.ownerName, shop.ownerEmail].some((item) => String(item || "").toLowerCase().includes(search));
  });

  return <div className="qp-page min-h-screen px-4 py-8 sm:px-6" style={{ background: "var(--bg-page)", color: "var(--text-primary)" }}>
    <main className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <div><p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-accent)" }}>QuickPrint · Private area</p><h1 className="mt-1 text-2xl font-extrabold">Admin dashboard</h1><p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>Review registrations, subscription status, and shop verification.</p></div>
        {token && <div className="flex items-center gap-3"><span className="hidden text-sm sm:inline" style={{ color: "var(--text-muted)" }}>{adminProfile?.fullName} · {String(adminProfile?.role || "").replaceAll("_", " ")}</span><button type="button" onClick={signOut} className="rounded-xl border px-4 py-2 text-sm font-bold" style={{ borderColor: "var(--border-subtle)" }}>Sign out</button></div>}
      </header>

      {error && <div role="alert" className="rounded-xl border p-3 text-sm font-semibold" style={{ background: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>{error}</div>}

      {!token ? <section className="mx-auto max-w-xl rounded-2xl border p-6 sm:p-10" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <h2 className="text-xl font-extrabold">Admin sign-in</h2>
        <p className="my-3 text-sm" style={{ color: "var(--text-muted)" }}>Sign in with the admin account created for you.</p>
        <form onSubmit={handleSignIn} className="mx-auto max-w-sm space-y-3 text-left">
          <label className="block text-xs font-bold" htmlFor="admin-email">Email address</label>
          <input id="admin-email" type="email" autoComplete="username" required maxLength={180} value={loginForm.email} onChange={(event) => setLoginForm((current) => ({ ...current, email: event.target.value }))} placeholder="name@example.com" className="w-full rounded-xl border px-4 py-3 text-sm" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} />
          <label className="block text-xs font-bold" htmlFor="admin-password">Password</label>
          <input id="admin-password" type="password" autoComplete="current-password" required maxLength={128} value={loginForm.password} onChange={(event) => setLoginForm((current) => ({ ...current, password: event.target.value }))} className="w-full rounded-xl border px-4 py-3 text-sm" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} />
          <button type="submit" disabled={loading || !loginForm.email || !loginForm.password} aria-busy={loading || undefined} className="w-full rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-50" style={{ background: "var(--bg-accent)", color: "var(--text-on-accent)" }}>{loading ? "Signing in…" : "Sign in"}</button>
        </form>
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
            <div className="flex gap-2"><input aria-label="Search shops" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search shops or email" className="min-w-0 rounded-xl border px-3 py-2 text-sm" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /><button type="button" disabled={loading} aria-busy={loading || undefined} onClick={() => void loadOverview()} className="rounded-xl border px-3 py-2 text-sm font-bold" style={{ borderColor: "var(--border-subtle)" }}>{loading ? "Loading…" : "Refresh"}</button></div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px] text-left text-sm">
              <thead style={{ background: "var(--bg-surface-muted)", color: "var(--text-muted)" }}><tr>{["Shop", "Owner", "Registered", "Subscription", "Ends", "Verification", "Dashboard access"].map((heading) => <th key={heading} className="px-4 py-3 text-xs font-bold uppercase tracking-wide">{heading}</th>)}</tr></thead>
              <tbody>{visibleShops.map((shop) => <tr key={shop.id} className="border-t" style={{ borderColor: "var(--border-subtle)" }}>
                <td className="px-4 py-4"><p className="font-bold">{formatDisplayName(shop.shopName)}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>/{shop.shopSlug}</p></td>
                <td className="px-4 py-4"><p>{formatDisplayName(shop.ownerName)}</p><p className="text-xs" style={{ color: "var(--text-muted)" }}>{shop.ownerEmail}</p></td>
                <td className="px-4 py-4">{formatDate(shop.registeredAt)}</td>
                <td className="px-4 py-4"><span className="font-bold">{shop.isSubscribed ? (shop.planType || "Active").replace(/^./, (char) => char.toUpperCase()) : "Not subscribed"}</span><p className="text-xs" style={{ color: "var(--text-muted)" }}>{shop.isSubscribed ? "Active" : shop.planType ? "Expired" : "—"}</p></td>
                <td className="px-4 py-4">{formatDate(shop.subscriptionEndsAt)}</td>
                <td className="px-4 py-4"><button type="button" disabled={busyShopId === shop.id} onClick={() => void updateVerification(shop)} className="rounded-xl border px-3 py-2 text-xs font-extrabold disabled:opacity-60" style={shop.isVerified ? { background: "var(--bg-accent-soft)", borderColor: "var(--border-accent)", color: "var(--text-accent)" } : { background: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>{busyShopId === shop.id ? "Saving…" : shop.isVerified ? "Verified · Revoke" : "Pending · Verify"}</button></td>
                <td className="min-w-[280px] px-4 py-4">
                  {shop.isAdminLocked ? <p className="mb-2 max-w-xs rounded-lg border p-2 text-xs font-semibold" style={{ background: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>{shop.adminLockReason}</p> : <label className="mb-2 block"><span className="sr-only">Reason for locking {formatDisplayName(shop.shopName)}</span><textarea rows="2" maxLength="500" value={lockReasonByShop[shop.id] ?? ""} onChange={(event) => setLockReasonByShop((current) => ({ ...current, [shop.id]: event.target.value }))} placeholder="Add a reason before locking" className="w-full rounded-lg border px-2.5 py-2 text-xs" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /></label>}
                  <button type="button" disabled={busyShopId === shop.id} aria-busy={busyShopId === shop.id || undefined} onClick={() => void setShopDashboardLock(shop)} className="rounded-xl border px-3 py-2 text-xs font-extrabold disabled:opacity-60" style={shop.isAdminLocked ? { background: "var(--bg-accent-soft)", borderColor: "var(--border-accent)", color: "var(--text-accent)" } : { background: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>{busyShopId === shop.id ? "Saving…" : shop.isAdminLocked ? "Unlock dashboard" : "Lock dashboard"}</button>
                </td>
              </tr>)}
              {!visibleShops.length && <tr><td colSpan="7" className="px-4 py-10 text-center" style={{ color: "var(--text-muted)" }}>{loading ? "Loading shops…" : "No shops match your search."}</td></tr>}</tbody>
            </table>
          </div>
        </section>

        {adminProfile?.role === "super_admin" && <section className="space-y-4 rounded-2xl border p-4 sm:p-5" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
          <div>
            <h2 className="text-lg font-extrabold">Admin accounts</h2>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>Add sub-admins. Passwords are stored as salted hashes.</p>
          </div>
          {adminUsersError && <p role="alert" className="rounded-xl border p-3 text-sm font-semibold" style={{ background: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>{adminUsersError}</p>}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {adminUsers.map((admin) => <article key={admin.id} className="rounded-xl border p-4" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)" }}>
              <div className="flex items-start justify-between gap-3"><div><h3 className="font-bold">{formatDisplayName(admin.fullName)}</h3><p className="mt-1 break-all text-xs" style={{ color: "var(--text-muted)" }}>{admin.email}</p></div><span className="rounded-full border px-2 py-1 text-[10px] font-bold uppercase" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>{String(admin.role).replaceAll("_", " ")}</span></div>
              <p className="mt-3 text-xs" style={{ color: "var(--text-muted)" }}>{admin.isActive ? "Active" : "Disabled"} · Last sign-in {admin.lastLoginAt ? formatDate(admin.lastLoginAt) : "not yet"}</p>
            </article>)}
          </div>
          <form onSubmit={createSubAdmin} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2 xl:grid-cols-4" style={{ borderColor: "var(--border-subtle)" }}>
            <label className="text-xs font-bold">Full name<input required maxLength={120} value={adminForm.fullName} onChange={(event) => setAdminForm((current) => ({ ...current, fullName: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-normal" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /></label>
            <label className="text-xs font-bold">Email<input required type="email" autoComplete="off" maxLength={180} value={adminForm.email} onChange={(event) => setAdminForm((current) => ({ ...current, email: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-normal" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /></label>
            <label className="text-xs font-bold">Password<input required type="password" autoComplete="new-password" minLength={8} maxLength={128} value={adminForm.password} onChange={(event) => setAdminForm((current) => ({ ...current, password: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-normal" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /></label>
            <div className="flex items-end"><button type="submit" disabled={creatingSubAdmin || adminForm.password.length < 8} aria-busy={creatingSubAdmin || undefined} className="w-full rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={{ background: "var(--bg-accent)", color: "var(--text-on-accent)" }}>{creatingSubAdmin ? "Adding…" : "Add sub-admin"}</button></div>
          </form>
        </section>}

        <section className="space-y-4 rounded-2xl border p-4 sm:p-5" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
          <div><h2 className="text-lg font-extrabold">Change your password</h2><p className="text-sm" style={{ color: "var(--text-muted)" }}>Use 8–128 characters. You will need to sign in again after changing it.</p></div>
          {passwordError && <p role="alert" className="rounded-xl border p-3 text-sm font-semibold" style={{ background: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>{passwordError}</p>}
          <form onSubmit={changeOwnPassword} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-bold">Current password<input required type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-normal" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /></label>
            <label className="text-xs font-bold">New password<input required type="password" autoComplete="new-password" minLength={8} maxLength={128} value={passwordForm.newPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-normal" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /></label>
            <label className="text-xs font-bold">Confirm new password<input required type="password" autoComplete="new-password" minLength={8} maxLength={128} value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, confirmPassword: event.target.value }))} className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-normal" style={{ background: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /></label>
            <div className="flex items-end"><button type="submit" disabled={changingPassword || passwordForm.newPassword.length < 8 || !passwordForm.currentPassword || passwordForm.newPassword !== passwordForm.confirmPassword} aria-busy={changingPassword || undefined} className="w-full rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={{ background: "var(--bg-accent)", color: "var(--text-on-accent)" }}>{changingPassword ? "Updating…" : "Change password"}</button></div>
          </form>
        </section>

        <section className="space-y-4 rounded-2xl border p-4 sm:p-5" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-lg font-extrabold">General and onboarding enquiries</h2><p className="text-sm" style={{ color: "var(--text-muted)" }}>{inquiries.length} stored messages · {inquiries.filter((item) => item.status !== "REPLIED" || item.replyStatus !== "SENT").length} need a reply</p></div>
            <button type="button" disabled={inquiriesLoading} onClick={() => void loadInquiries()} className="rounded-xl border px-3 py-2 text-sm font-bold disabled:opacity-50" style={{ borderColor: "var(--border-subtle)" }}>{inquiriesLoading ? "Loading…" : "Refresh enquiries"}</button>
          </div>
          {inquiryError && <p role="alert" className="rounded-xl border p-3 text-sm font-semibold" style={{ background: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>{inquiryError}</p>}
          {inquiriesLoading && !inquiries.length ? <p className="py-6 text-center text-sm" style={{ color: "var(--text-muted)" }}>Loading enquiries…</p> : !inquiries.length ? <p className="py-6 text-center text-sm" style={{ color: "var(--text-muted)" }}>No enquiries have been submitted.</p> : <div className="space-y-4">
            {inquiries.map((inquiry) => <article key={inquiry.id} className="rounded-xl border p-4" style={{ borderColor: "var(--border-subtle)", background: "var(--bg-surface-muted)" }}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="font-extrabold">{formatDisplayName(inquiry.name)} <span className="ml-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>{inquiry.inquiryType}</span></p><p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{inquiry.email}{inquiry.phone ? ` · ${inquiry.phone}` : ""}{inquiry.shopName ? ` · ${inquiry.shopName}` : ""}</p></div>
                <time className="text-xs" style={{ color: "var(--text-muted)" }}>{formatDate(inquiry.createdAt)}</time>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed">{inquiry.message}</p>
              {inquiry.replyBody && <div className="mt-3 rounded-lg border p-3 text-sm" style={{ borderColor: "var(--border-subtle)" }}><p className="text-xs font-bold uppercase" style={{ color: "var(--text-muted)" }}>Last reply · {inquiry.replyStatus === "SENT" ? "Emailed" : `Email ${String(inquiry.replyStatus || "failed").toLowerCase()}`}</p><p className="mt-1 whitespace-pre-wrap">{inquiry.replyBody}</p></div>}
              <label className="mt-3 block text-xs font-semibold">Reply by email<textarea rows={3} maxLength={5000} value={replyByInquiryId[inquiry.id] ?? ""} onChange={(event) => setReplyByInquiryId((current) => ({ ...current, [inquiry.id]: event.target.value }))} placeholder="Write a response to the person who sent this enquiry…" className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm" style={{ background: "var(--bg-surface)", borderColor: "var(--border-subtle)", color: "var(--text-primary)" }} /></label>
              <button type="button" disabled={busyInquiryId === inquiry.id} aria-busy={busyInquiryId === inquiry.id || undefined} onClick={() => void replyToInquiry(inquiry)} className="mt-3 rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={{ background: "var(--bg-accent)", color: "var(--text-on-accent)" }}>{busyInquiryId === inquiry.id ? "Sending…" : "Send reply by email"}</button>
            </article>)}
          </div>}
        </section>
      </>}
    </main>
  </div>;
}
