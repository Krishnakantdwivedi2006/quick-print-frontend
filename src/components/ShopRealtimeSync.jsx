import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { toast } from "react-toastify";
import { useShopAuth } from "../context/authContext.jsx";
import { mergeShopDashboardOrder } from "../api/shopDashboardCache.js";
import ShopApiClient from "../api/shopAPI.js";
import { formatDisplayName } from "../utils/displayFormat.js";

export default function ShopRealtimeSync() {
  const { isAuthenticated, user, token } = useShopAuth();
  const [unlockToken, setUnlockToken] = useState(() => sessionStorage.getItem("qp_dashboard_unlock") || "");
  const [accessGranted, setAccessGranted] = useState(() => sessionStorage.getItem("qp_dashboard_live") === "true");

  useEffect(() => {
    const syncUnlock = () => {
      setUnlockToken(sessionStorage.getItem("qp_dashboard_unlock") || "");
      setAccessGranted(sessionStorage.getItem("qp_dashboard_live") === "true");
    };
    window.addEventListener("qp:dashboard-unlock-changed", syncUnlock);
    return () => window.removeEventListener("qp:dashboard-unlock-changed", syncUnlock);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user?.shopId || !token || !accessGranted) return undefined;
    const configuredApiUrl = String(import.meta.env.VITE_API_URL || window.location.origin).trim();
    let socketOrigin = window.location.origin;
    try { socketOrigin = new URL(configuredApiUrl, window.location.origin).origin; } catch { }

    const socket = io(socketOrigin, {
      auth: { token, dashboardUnlock: unlockToken },
      withCredentials: false,
    });
    socket.on("new_order", (order) => {
      mergeShopDashboardOrder(user.shopId, order);
      toast.info(`New order arrived${order?.customerName ? ` from ${formatDisplayName(order.customerName)}` : " at your shop"}.`, { autoClose: 8000 });
    });
    socket.on("new_order_request", (request) => {
      toast.info(`New print job request${request?.customerName ? ` from ${formatDisplayName(request.customerName)}` : " received"}. Today’s free order limit is full.`, { autoClose: 8000 });
    });
    socket.on("order_request_update", () => window.dispatchEvent(new Event("qp:shop-order-request-update")));
    socket.on("shop_notification", (notification) => {
      window.dispatchEvent(new CustomEvent("qp:shop-notification", { detail: notification }));
      if (notification?.source === "ADMIN") {
        toast.info(notification.title || "New shop notification", { autoClose: 8000 });
      }
    });
    socket.on("shop_notifications_read_all", () => window.dispatchEvent(new Event("qp:shop-notifications-read")));
    socket.on("order_status_update", (order) => mergeShopDashboardOrder(user.shopId, order));
    socket.on("subscription_limit_reached", () => toast.warning("This shop has reached today’s free online order limit."));
    socket.on("shop_admin_locked", ({ reason } = {}) => {
      const lockReason = String(reason || "Your shop dashboard has been locked by an administrator.");
      sessionStorage.removeItem("qp_dashboard_live");
      sessionStorage.removeItem("qp_dashboard_unlock");
      window.dispatchEvent(new CustomEvent("qp:shop-admin-locked", { detail: { reason: lockReason } }));
      toast.error(`Shop dashboard locked: ${lockReason}`);
    });
    socket.on("connect_error", () => {
      // An expired access token is rotated by the shared API client; the context then reconnects this socket.
      void ShopApiClient.getDashboardLockStatus().catch(() => {});
    });
    return () => socket.disconnect();
  }, [accessGranted, isAuthenticated, token, unlockToken, user?.shopId]);

  return null;
}
