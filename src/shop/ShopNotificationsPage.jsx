import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import CustomHeader from "../styles/CustomHeader.jsx";
import ShopApiClient from "../api/shopAPI.js";
import { formatDisplayName } from "../utils/displayFormat.js";

const pageStyle = { backgroundColor: "var(--bg-page)", color: "var(--text-primary)" };
const cardStyle = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", boxShadow: "var(--shadow-card)" };
const mutedStyle = { color: "var(--text-muted)" };
const badgeStyle = { backgroundColor: "var(--bg-accent-soft)", borderColor: "var(--border-accent)", color: "var(--text-accent)" };

const SOURCE_FILTERS = [
  ["ALL", "All"],
  ["ADMIN", "Admin"],
  ["CUSTOMER", "Customers"],
  ["SYSTEM", "System"],
];

function formatNotificationDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function legacyRequestNotification(request) {
  return {
    id: `legacy-request:${request.id}`,
    source: "CUSTOMER",
    category: "CUSTOMER_ORDER_REQUEST",
    title: "New customer order request",
    message: request.message,
    metadata: {
      requestId: request.id,
      customerName: request.customerName,
      customerEmail: request.customerEmail,
      customerPhone: request.customerPhone,
      fileCount: request.fileCount,
      estimatedTotal: request.estimatedTotal,
    },
    readAt: request.readAt || (request.status === "NEW" ? null : request.createdAt),
    createdAt: request.createdAt,
    legacyRequest: true,
  };
}

export default function ShopNotificationsPage() {
  const { shopSlug } = useParams();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingId, setPendingId] = useState("");
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async ({ quiet = false } = {}) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError("");
    try {
      const [notificationResult, requestResult] = await Promise.allSettled([
        ShopApiClient.getShopNotifications(),
        ShopApiClient.getShopOrderRequests(),
      ]);
      if (notificationResult.status === "rejected") throw notificationResult.reason;
      const result = notificationResult.value;
      const current = Array.isArray(result.notifications) ? result.notifications : [];
      const knownRequestIds = new Set(current.map((item) => item.metadata?.requestId).filter(Boolean));
      const requests = requestResult.status === "fulfilled" && Array.isArray(requestResult.value.requests)
        ? requestResult.value.requests
        : [];
      const legacy = requests
        .filter((request) => !knownRequestIds.has(request.id))
        .map(legacyRequestNotification);
      const merged = [...current, ...legacy].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setNotifications(merged);
      setUnreadCount(Number(result.unreadCount || 0) + legacy.filter((item) => !item.readAt).length);
    } catch (loadError) {
      setError(loadError?.message || "Could not load notifications.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { void loadNotifications(); }, [loadNotifications]);
  useEffect(() => {
    const refresh = () => { void loadNotifications({ quiet: true }); };
    window.addEventListener("qp:shop-notification", refresh);
    return () => {
      window.removeEventListener("qp:shop-notification", refresh);
    };
  }, [loadNotifications]);

  const visibleNotifications = useMemo(() => notifications.filter((item) => filter === "ALL" || item.source === filter), [filter, notifications]);

  const markRead = async (notification) => {
    if (notification.readAt) return;
    setPendingId(notification.id);
    setError("");
    try {
      if (notification.legacyRequest) {
        await ShopApiClient.updateShopOrderRequestStatus(notification.metadata.requestId, "READ");
      } else {
        await ShopApiClient.markShopNotificationRead(notification.id);
      }
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt } : item));
      setUnreadCount((count) => Math.max(0, count - 1));
      window.dispatchEvent(new Event("qp:shop-notifications-read"));
    } catch (markError) {
      setError(markError?.message || "Could not mark this notification as read.");
    } finally {
      setPendingId("");
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    setError("");
    try {
      await ShopApiClient.markAllShopNotificationsRead();
      const legacyUnread = notifications.filter((item) => item.legacyRequest && !item.readAt);
      await Promise.all(legacyUnread.map((item) => ShopApiClient.updateShopOrderRequestStatus(item.metadata.requestId, "READ")));
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || readAt })));
      setUnreadCount(0);
      window.dispatchEvent(new Event("qp:shop-notifications-read"));
    } catch (markError) {
      setError(markError?.message || "Could not mark all notifications as read.");
      await loadNotifications({ quiet: true });
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col" style={pageStyle}>
      <CustomHeader
        title="Notifications"
        subtitle="Updates from customers, administrators, and QuickPrint."
        backTo={`/shop/${shopSlug}/dashboard`}
        backLabel="Dashboard"
      />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        <section className="rounded-2xl border p-5 sm:p-6" style={cardStyle}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--text-accent)" }}>Shop inbox</p>
              <h1 className="mt-1 text-2xl font-extrabold">Notifications</h1>
              <p className="mt-2 text-sm" style={mutedStyle}>Customer messages, order updates, and notices from the admin team appear here.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => void loadNotifications({ quiet: true })} disabled={refreshing} className="rounded-xl border px-3 py-2 text-xs font-bold disabled:opacity-50" style={cardStyle}>{refreshing ? "Refreshing…" : "Refresh"}</button>
              <button type="button" onClick={() => void markAllRead()} disabled={!unreadCount || markingAll} className="rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-50" style={badgeStyle}>{markingAll ? "Saving…" : "Mark all read"}</button>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {SOURCE_FILTERS.map(([id, label]) => (
              <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className="rounded-full border px-3 py-1.5 text-xs font-bold" style={filter === id ? badgeStyle : cardStyle}>{label}</button>
            ))}
            {unreadCount > 0 && <span className="ml-auto text-xs font-bold" style={mutedStyle}>{unreadCount} unread</span>}
          </div>
        </section>

        {error && (
          <div role="alert" className="rounded-2xl border p-4 text-sm" style={{ backgroundColor: "var(--bg-danger-soft)", borderColor: "var(--text-danger)", color: "var(--text-danger)" }}>
            <p>{error}</p>
            {(error.toLowerCase().includes("unlock") || error.toLowerCase().includes("passcode") || error.toLowerCase().includes("dashboard")) && <Link className="mt-2 inline-block font-bold underline" to={`/shop/${shopSlug}/dashboard`}>Open dashboard to unlock it</Link>}
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border p-8 text-center text-sm" style={{ ...cardStyle, ...mutedStyle }}>Loading notifications…</div>
        ) : visibleNotifications.length === 0 ? (
          <div className="rounded-2xl border p-8 text-center sm:p-12" style={cardStyle}>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-xl" style={badgeStyle}>✓</div>
            <h2 className="mt-4 text-lg font-extrabold">{notifications.length ? "No notifications in this filter" : "You’re all caught up"}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm" style={mutedStyle}>{notifications.length ? "Choose another source above to see more updates." : "Customer messages and shop updates will appear here."}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleNotifications.map((item) => {
              const metadata = item.metadata || {};
              const isBusy = pendingId === item.id;
              return (
                <article key={item.id} className="rounded-2xl border p-4 sm:p-5" style={{ ...cardStyle, ...(item.readAt ? {} : { borderColor: "var(--border-accent)" }) }}>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 rounded-full border px-2 py-1 text-[10px] font-extrabold uppercase" style={item.source === "ADMIN" ? { backgroundColor: "var(--bg-secondary-soft)", borderColor: "var(--border-secondary)", color: "var(--text-secondary-accent)" } : badgeStyle}>{item.source || "SYSTEM"}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h2 className="font-extrabold">{item.title || "Notification"}</h2>
                          <p className="mt-1 text-xs" style={mutedStyle}>{formatNotificationDate(item.createdAt)}</p>
                        </div>
                        {!item.readAt && <span className="rounded-full px-2 py-1 text-[10px] font-extrabold" style={badgeStyle}>New</span>}
                      </div>
                      {metadata.customerName && <p className="mt-3 text-sm font-semibold">{formatDisplayName(metadata.customerName)}</p>}
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{item.message}</p>
                      {metadata.fileCount != null && <p className="mt-2 text-xs" style={mutedStyle}>{metadata.fileCount} {Number(metadata.fileCount) === 1 ? "file" : "files"}{metadata.estimatedTotal != null ? ` · estimate ₹${Number(metadata.estimatedTotal).toFixed(2)}` : ""}</p>}
                      {(metadata.customerEmail || metadata.customerPhone) && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold">
                        {metadata.customerEmail && <a className="underline" href={`mailto:${encodeURIComponent(metadata.customerEmail)}`}>Reply by email: {metadata.customerEmail}</a>}
                        {metadata.customerPhone && <a className="underline" href={`tel:${encodeURIComponent(metadata.customerPhone)}`}>Call: {metadata.customerPhone}</a>}
                      </div>}
                      {!item.readAt && <button type="button" disabled={isBusy} onClick={() => void markRead(item)} className="mt-4 rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-50" style={cardStyle}>{isBusy ? "Saving…" : "Mark as read"}</button>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
