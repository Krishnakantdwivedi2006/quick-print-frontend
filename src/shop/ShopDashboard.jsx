import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useNavigate, useParams } from "react-router-dom";
import "./Admin.css";
import { useShopAuth } from "../context/authContext.jsx";
import { useTheme } from "../context/themeContext.js";
import { QRCodeSVG } from "qrcode.react";
import CustomHeader from "../styles/CustomHeader.jsx";
import { SunIcon, MoonIcon, LockIcon, UnlockIcon } from "../icons/ShopIcons.jsx";
import { browserCanRequestPrinter, printOrderFiles, requestPrinterAccess } from "../utils/printerSupport.js";
import ShopApiClient from "../api/shopAPI.js";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import { toast } from "react-toastify";
import { getShopDashboardSnapshot, saveShopDashboardSnapshot, subscribeShopDashboardSnapshot } from "../api/shopDashboardCache.js";
import { formatDisplayName } from "../utils/displayFormat.js";
import { getOrderStatusMeta, getOrderStatusStyle, isCancelledOrder, normalizeOrderStatus } from "../utils/orderStatuses.js";
import {
  PricingIcon,
  BankAccountIcon,
  EditShopIcon,
  QrCodeIcon,
} from "../icons/ShopIcons";

const FILTERS = [
  { id: "ALL", label: "Active & completed" },
  { id: "PENDING_PAYMENT", label: "Unpaid" },
  { id: "ORDER_PLACED", label: "New" },
  { id: "ACCEPTED", label: "Accepted" },
  { id: "PRINTING", label: "Printing" },
  { id: "FINISHING", label: "Finishing" },
  { id: "READY_FOR_PICKUP", label: "Ready" },
  { id: "OUT_FOR_DELIVERY", label: "Delivery" },
  { id: "COMPLETED", label: "Completed" },
  { id: "ON_HOLD", label: "Action required" },
  { id: "CANCELLED", label: "Cancelled" },
];

const styles = {
  page: { backgroundColor: "var(--bg-page)", color: "var(--text-primary)" },
  surface: {
    backgroundColor: "var(--bg-surface)",
    borderColor: "var(--border-subtle)",
    boxShadow: "var(--shadow-card)",
  },
  mutedSurface: {
    backgroundColor: "var(--bg-surface-muted)",
    borderColor: "var(--border-subtle)",
    color: "var(--text-primary)",
  },
  hoverSurface: { backgroundColor: "var(--bg-surface-hover)" },
  primary: { backgroundColor: "var(--bg-accent)", color: "var(--text-on-accent)" },
  secondary: {
    backgroundColor: "var(--bg-secondary)",
    color: "var(--text-on-secondary)",
  },
  accentText: { color: "var(--text-accent)" },
  secondaryText: { color: "var(--text-secondary)" },
  mutedText: { color: "var(--text-muted)" },
  accentSoft: {
    backgroundColor: "var(--bg-accent-soft)",
    color: "var(--text-accent)",
    borderColor: "var(--border-accent)",
  },
  secondarySoft: {
    backgroundColor: "var(--bg-secondary-soft)",
    color: "var(--text-secondary-accent)",
    borderColor: "var(--border-secondary)",
  },
  dangerSoft: {
    backgroundColor: "var(--bg-danger-soft)",
    color: "var(--text-danger)",
    borderColor: "var(--text-danger)",
  },
  border: { borderColor: "var(--border-subtle)", color: "var(--text-primary)" },
  overlay: { backgroundColor: "rgba(0, 0, 0, 0.58)" },
};

function matchesStatusFilter(order, filterId) {
  const status = normalizeOrderStatus(order);
  if (filterId === "ALL") return !isCancelledOrder(status);
  if (filterId === "CANCELLED") return isCancelledOrder(status);
  return status === filterId;
}

function formatAmount(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function formatDateTime(value) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatBytes(value) {
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes < 0) return "Size unavailable";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let size = bytes / 1024;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }
  return `${size.toFixed(size >= 10 ? 0 : 1)} ${units[unitIndex]}`;
}

function getPrintOptions(file) {
  let rawOptions = file?.printOptions ?? file?.print_options ?? file?.options;
  if (typeof rawOptions === "string") {
    try {
      rawOptions = JSON.parse(rawOptions);
    } catch {
      rawOptions = {};
    }
  }
  const options = rawOptions && typeof rawOptions === "object" ? rawOptions : {};
  const color = options.colorMode ?? options.color_mode ?? options.color ?? options.colour;
  const paper = options.paperSize ?? options.paper_size ?? options.size;
  const duplex = options.duplex ?? options.doubleSided ?? options.double_sided;
  const binding = options.binding ?? options.bindingType ?? options.binding_type;
  const pageSelection = options.pageSelection ?? options.page_selection ?? {};
  const pageMode = String(pageSelection.mode ?? "ALL").toUpperCase();
  const pageSelectionLabel =
    pageMode === "ODD"
      ? "Odd pages"
      : pageMode === "EVEN"
        ? "Even pages"
        : pageMode === "CUSTOM"
          ? `Pages ${Number(pageSelection.from) || 1}–${Number(pageSelection.to) || "end"}`
          : "All pages";
  const colorValue = String(color ?? "").toLowerCase();
  const sideValue = String(duplex ?? "").toLowerCase();

  return {
    color:
      typeof color === "boolean"
        ? color
          ? "Color"
          : "Black & white"
        : colorValue === "bw" || colorValue === "black_and_white"
          ? "Black & white"
          : colorValue === "color" || colorValue === "colour"
            ? "Color"
            : color || "Not specified",
    paper: paper || "Not specified",
    sides:
      typeof duplex === "boolean"
        ? duplex
          ? "Double-sided"
          : "Single-sided"
        : sideValue === "true"
          ? "Double-sided"
          : sideValue === "false"
            ? "Single-sided"
            : duplex || "Not specified",
    binding: binding ? String(binding).replaceAll("_", " ") : "None",
    pageSelection: pageSelectionLabel,
  };
}

function getFilePreviewMeta(file) {
  const rawLocation =
    file?.fileUrl ??
    file?.file_url ??
    file?.url ??
    file?.secureUrl ??
    file?.secure_url ??
    file?.fileLocation ??
    file?.file_location ??
    file?.location ??
    file?.path ??
    "";

  const url = String(rawLocation || "").trim();
  const isBrowserUrl = /^(https?:\/\/|blob:|data:)/i.test(url);
  if (!isBrowserUrl) {
    return { url: "", kind: "unavailable" };
  }

  const mime = String(file?.mimeType ?? file?.mime_type ?? "").toLowerCase();
  const cleanUrl = url.split("?")[0].toLowerCase();

  if (mime.startsWith("image/") || /\.(png|jpe?g|webp|gif|svg)$/i.test(cleanUrl)) {
    return { url, kind: "image" };
  }
  if (mime === "application/pdf" || cleanUrl.endsWith(".pdf")) {
    return { url, kind: "pdf" };
  }
  return { url, kind: "other" };
}

export default function ShopDashboard() {
  const navigate = useNavigate();
  const { shopSlug: routeSlug } = useParams();
  const { isAuthenticated, clearToken, user } = useShopAuth();
  const dashboardSnapshot = useSyncExternalStore(
    subscribeShopDashboardSnapshot,
    () => getShopDashboardSnapshot(user?.shopId),
    () => null
  );
  const initialSnapshot = getShopDashboardSnapshot(user?.shopId);
  const { theme, toggleTheme } = useTheme();
  const darkMode = theme === "dark";

  const [shopInfo, setShopInfo] = useState(initialSnapshot?.shop || null);
  const [orders, setOrders] = useState(initialSnapshot?.orders || []);
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [hasMoreOrders, setHasMoreOrders] = useState(Boolean(initialSnapshot?.hasMoreOrders));
  const [loadingOlderOrders, setLoadingOlderOrders] = useState(false);
  const [loading, setLoading] = useState(!initialSnapshot);
  const [saving, setSaving] = useState(false);
  const [pendingOrderActions, setPendingOrderActions] = useState({});
  const [dashboardError, setDashboardError] = useState("");
  const [dashboardAccessChecked, setDashboardAccessChecked] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dashboardLocked, setDashboardLocked] = useState(false);
  const [adminLocked, setAdminLocked] = useState(false);
  const [adminLockReason, setAdminLockReason] = useState("");
  const [passcodeConfigured, setPasscodeConfigured] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState("");
  const [passcodeConfirm, setPasscodeConfirm] = useState("");
  const [lockError, setLockError] = useState("");
  const [setPasscodeOpen, setSetPasscodeOpen] = useState(false);
  const [printerDialogOpen, setPrinterDialogOpen] = useState(false);
  const [printerDevice, setPrinterDevice] = useState(null);
  const [printerNotice, setPrinterNotice] = useState("");
  const autoPrintedOrders = useRef(new Set());
  const printerAlertedOrders = useRef(new Set());
  const ordersRef = useRef([]);
  const dashboardRequestRef = useRef(null);
  const [dateScope, setDateScope] = useState("today");
  const [selectedDate, setSelectedDate] = useState(new Date().toLocaleDateString("en-CA"));
  const [confirmModal, setConfirmModal] = useState(null);
  const [shopNotice, setShopNotice] = useState("");
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareNotice, setShareNotice] = useState("");
  const qrContainerRef = useRef(null);

  const loadDashboard = useCallback(async (force = false) => {
    if (!isAuthenticated) {
      clearToken();
      navigate("/shop/login", { replace: true });
      return;
    }
    if (!force && dashboardRequestRef.current) return dashboardRequestRef.current;

    const request = (async () => {
      setLoading(true);
      setDashboardError("");
      try {
        const lockState = await ShopApiClient.getDashboardLockStatus();
        setDashboardAccessChecked(true);
        setAdminLocked(Boolean(lockState.adminLocked));
        setAdminLockReason(lockState.adminLockReason || "");
        setPasscodeConfigured(Boolean(lockState.passcodeConfigured));
        if (lockState.adminLocked) {
          sessionStorage.removeItem("qp_dashboard_live");
          sessionStorage.removeItem("qp_dashboard_unlock");
          window.dispatchEvent(new Event("qp:dashboard-unlock-changed"));
          setDashboardLocked(false);
          return;
        }
        if (lockState.locked) {
          sessionStorage.removeItem("qp_dashboard_live");
          window.dispatchEvent(new Event("qp:dashboard-unlock-changed"));
          setDashboardLocked(true);
          return;
        }
        sessionStorage.setItem("qp_dashboard_live", "true");
        window.dispatchEvent(new Event("qp:dashboard-unlock-changed"));
        setDashboardLocked(false);
        const cached = getShopDashboardSnapshot(user?.shopId);
        if (!force && cached?.shop?.id) {
          setShopInfo(cached.shop);
          setOrders(cached.orders);
          setHasMoreOrders(cached.hasMoreOrders);
          return;
        }
        const result = await ShopApiClient.getShopDashboard();
        if (!result?.shop?.id) throw new Error("The server returned no shop profile.");
        const snapshot = {
          shop: result.shop,
          orders: Array.isArray(result.orders) ? result.orders : [],
          hasMoreOrders: Boolean(result.hasMoreOrders),
        };
        saveShopDashboardSnapshot(user?.shopId || result.shop.id, snapshot);
        setShopInfo(snapshot.shop);
        setOrders(snapshot.orders);
        setHasMoreOrders(snapshot.hasMoreOrders);
        if (routeSlug && result.shop.shopSlug && routeSlug !== result.shop.shopSlug) {
          navigate(`/shop/${result.shop.shopSlug}/dashboard`, { replace: true });
        }
      } catch (error) {
        setDashboardAccessChecked(true);
        if (error?.code === "SHOP_ADMIN_LOCKED") {
          setAdminLocked(true);
          setAdminLockReason(error.message || "Your shop dashboard has been locked by an administrator.");
          return;
        }
        if (error?.status === 423 || error?.code === "DASHBOARD_LOCKED") {
          setDashboardLocked(true);
          return;
        }
        if (error?.status === 401 || error?.status === 403) {
          clearToken();
          navigate("/shop/login", { replace: true });
          return;
        }
        setDashboardError(error?.message || "Could not load your shop dashboard.");
      } finally {
        setLoading(false);
      }
    })();
    dashboardRequestRef.current = request;
    try { await request; }
    finally { if (dashboardRequestRef.current === request) dashboardRequestRef.current = null; }
  }, [clearToken, isAuthenticated, navigate, routeSlug, user?.shopId]);

  useEffect(() => {
    const handleAdminLock = (event) => {
      setAdminLockReason(event.detail?.reason || "Your shop dashboard has been locked by an administrator.");
      setAdminLocked(true);
      setDashboardLocked(false);
    };
    const handleAdminUnlock = () => {
      setAdminLocked(false);
      setAdminLockReason("");
      setDashboardAccessChecked(false);
      void loadDashboard(true);
    };
    window.addEventListener("qp:shop-admin-locked", handleAdminLock);
    window.addEventListener("qp:shop-admin-unlocked", handleAdminUnlock);
    return () => {
      window.removeEventListener("qp:shop-admin-locked", handleAdminLock);
      window.removeEventListener("qp:shop-admin-unlocked", handleAdminUnlock);
    };
  }, [loadDashboard]);

  const loadOlderOrders = async () => {
    if (loadingOlderOrders || !hasMoreOrders) return;
    setLoadingOlderOrders(true);
    try {
      const result = await ShopApiClient.getShopDashboard(orders.length);
      const incoming = Array.isArray(result.orders) ? result.orders : [];
      setOrders((current) => {
        const merged = new Map(current.map((order) => [order.id, order]));
        for (const order of incoming) merged.set(order.id, order);
        return [...merged.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      });
      setHasMoreOrders(Boolean(result.hasMoreOrders));
    } catch (error) {
      setDashboardError(error?.message || "Could not load previous orders.");
    } finally {
      setLoadingOlderOrders(false);
    }
  };

  useEffect(() => {
    if (!dashboardAccessChecked || dashboardLocked || adminLocked || !shopInfo?.id) return undefined;
    const loadUnreadCount = async () => {
      try {
        const [result, requestResult] = await Promise.all([
          ShopApiClient.getShopNotifications(),
          ShopApiClient.getShopOrderRequests().catch(() => ({ requests: [] })),
        ]);
        const knownRequestIds = new Set((result.notifications || []).map((item) => item.metadata?.requestId).filter(Boolean));
        const legacyUnreadCount = (requestResult.requests || []).filter((item) => item.status === "NEW" && !knownRequestIds.has(item.id)).length;
        setUnreadNotificationCount(Number(result.unreadCount || 0) + legacyUnreadCount);
      } catch { /* The notifications page shows a retryable error if it cannot load. */ }
    };
    void loadUnreadCount();
    window.addEventListener("qp:shop-notification", loadUnreadCount);
    window.addEventListener("qp:shop-notifications-read", loadUnreadCount);
    return () => {
      window.removeEventListener("qp:shop-notification", loadUnreadCount);
      window.removeEventListener("qp:shop-notifications-read", loadUnreadCount);
    };
  }, [adminLocked, dashboardAccessChecked, dashboardLocked, shopInfo?.id]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!dashboardSnapshot) return;
    setShopInfo(dashboardSnapshot.shop);
    setOrders(dashboardSnapshot.orders);
    setHasMoreOrders(dashboardSnapshot.hasMoreOrders);
  }, [dashboardSnapshot]);

  useEffect(() => {
    if (shopInfo && Array.isArray(orders)) {
      saveShopDashboardSnapshot(user?.shopId || shopInfo.id, { shop: shopInfo, orders, hasMoreOrders });
    }
  }, [hasMoreOrders, orders, shopInfo, user?.shopId]);

  useEffect(() => {
    if (!shopInfo) return;
    if (!shopInfo.pricingConfigured) navigate("/shop/onboarding/account", { replace: true });
    else if (!shopInfo.isVerified) navigate("/shop/onboarding/description", { replace: true });
  }, [navigate, shopInfo]);

  useEffect(() => { ordersRef.current = orders; }, [orders]);

  const autoPrintOrder = useCallback(async (order) => {
    if (autoPrintedOrders.current.has(order.id)) return;
    autoPrintedOrders.current.add(order.id);
    setPendingOrderActions((current) => ({ ...current, [order.id]: "auto-print" }));
    try {
      const result = await ShopApiClient.updateShopOrderStatus(order.id, "PRINTING");
      if (Array.isArray(result.orders)) setOrders(result.orders);
      else setOrders((current) => current.map((item) => item.id === order.id ? { ...item, orderStatus: "PRINTING" } : item));
      toast.info("Printing has started.");
      await printOrderFiles({ ...order, orderStatus: "PRINTING" });
    } catch (error) {
      autoPrintedOrders.current.delete(order.id);
      if (error?.status === 401 || error?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setDashboardError(error?.message || "Could not start automatic printing.");
      toast.error(error?.message || "Could not start automatic printing.");
    } finally {
      setPendingOrderActions((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
    }
  }, [clearToken, navigate]);

  useEffect(() => {
    if (!shopInfo?.autoPrintPaid) return;
    const readyOrders = orders.filter((order) => String(order.paymentStatus).toUpperCase() === "PAID" && normalizeOrderStatus(order) === "ORDER_PLACED");
    for (const order of readyOrders) {
      if (autoPrintedOrders.current.has(order.id)) continue;
      if (!printerDevice) {
        if (!printerAlertedOrders.current.has(order.id)) {
          printerAlertedOrders.current.add(order.id);
          toast.error("Printer not found. Connect a supported printer in Printer setup, then choose Print order.");
        }
      } else {
        void autoPrintOrder(order);
      }
    }
  }, [autoPrintOrder, orders, printerDevice, shopInfo?.autoPrintPaid]);

  const handleLogout = () => {
    clearToken();
    navigate("/shop/login", { replace: true });
  };

  const lockDashboard = async () => {
    setLockError("");
    if (!passcodeConfigured) { setSetPasscodeOpen(true); return; }
    try {
      await ShopApiClient.lockDashboard();
      sessionStorage.removeItem("qp_dashboard_unlock");
      sessionStorage.removeItem("qp_dashboard_live");
      window.dispatchEvent(new Event("qp:dashboard-unlock-changed"));
      setDashboardLocked(true);
      setPasscodeInput("");
    } catch (error) { setLockError(error?.message || "Could not lock the dashboard."); }
  };

  const connectPrinter = async (kind) => {
    setPrinterNotice("");
    try {
      const device = await requestPrinterAccess(kind);
      const label = device?.productName || device?.name || (kind === "serial" ? "Selected serial printer" : "Selected printer");
      setPrinterDevice({ kind, label, device });
      setPrinterDialogOpen(false);
      setPrinterNotice(`${label} is connected for this browser session.`);
      if (shopInfo?.autoPrintPaid) {
        for (const order of ordersRef.current.filter((item) => String(item.paymentStatus).toUpperCase() === "PAID" && normalizeOrderStatus(item) === "ORDER_PLACED")) {
          if (!autoPrintedOrders.current.has(order.id)) void autoPrintOrder(order);
        }
      }
    } catch (error) {
      setPrinterNotice(error?.message || "Printer not found. Check the connection and try again.");
      toast.error(error?.message || "Printer not found. Check the connection and try again.");
    }
  };

  const unlockDashboard = async (event) => {
    event?.preventDefault(); setLockError("");
    try {
      const result = await ShopApiClient.unlockDashboard(passcodeInput);
      sessionStorage.setItem("qp_dashboard_unlock", result.unlockToken);
      sessionStorage.setItem("qp_dashboard_live", "true");
      window.dispatchEvent(new Event("qp:dashboard-unlock-changed"));
      setPasscodeInput(""); setDashboardLocked(false);
      await loadDashboard();
    } catch (error) { setLockError(error?.message || "Passcode could not be verified."); }
  };

  const saveDashboardPasscode = async (event) => {
    event.preventDefault(); setLockError("");
    if (passcodeInput !== passcodeConfirm) { setLockError("The passcodes do not match."); return; }
    try {
      const result = await ShopApiClient.setDashboardPasscode(passcodeInput);
      sessionStorage.setItem("qp_dashboard_unlock", result.unlockToken);
      sessionStorage.setItem("qp_dashboard_live", "true");
      window.dispatchEvent(new Event("qp:dashboard-unlock-changed"));
      await ShopApiClient.lockDashboard();
      sessionStorage.removeItem("qp_dashboard_unlock");
      sessionStorage.removeItem("qp_dashboard_live");
      window.dispatchEvent(new Event("qp:dashboard-unlock-changed"));
      setPasscodeConfigured(true); setDashboardLocked(true); setSetPasscodeOpen(false);
      setPasscodeInput(""); setPasscodeConfirm("");
    } catch (error) { setLockError(error?.message || "Could not save the passcode."); }
  };

  const copyCustomerLink = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard is unavailable.");
      await navigator.clipboard.writeText(customerLink);
      setShareNotice("Customer link copied.");
    } catch {
      setShareNotice("Copy is unavailable here. Select the customer link above and copy it.");
    }
  };

  const downloadCustomerQr = () => {
    const svg = qrContainerRef.current?.querySelector("svg");
    if (!svg || !customerLink) return;
    const svgText = new XMLSerializer().serializeToString(svg);
    const objectUrl = URL.createObjectURL(new Blob([svgText], { type: "image/svg+xml;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = (shopInfo?.shopSlug || "shop") + "-qr.svg";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  };

  const updateSetting = async (setting, value) => {
    setSaving(true);
    setDashboardError("");
    try {
      const result = await ShopApiClient.updateShopDashboardSettings({ [setting]: value });
      setShopInfo((current) => ({ ...current, ...result.shop }));
      setShopNotice("Your shop setting has been saved.");
      setConfirmModal(null);
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setDashboardError(error?.message || "Could not save this setting.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAction = () => {
    if (!confirmModal) return;
    const setting = confirmModal.type === "AUTOPRINT" ? "autoPrintPaid" : "isActive";
    void updateSetting(setting, confirmModal.nextValue);
  };

  const updateOrderStatus = async (order, status) => {
    setPendingOrderActions((current) => ({ ...current, [order.id]: `status:${status}` }));
    setDashboardError("");
    try {
      const result = await ShopApiClient.updateShopOrderStatus(order.id, status);
      const incoming = Array.isArray(result.orders) ? result.orders : [];
      setOrders((current) => {
        const merged = new Map(current.map((item) => [item.id, item.id === order.id ? { ...item, orderStatus: status } : item]));
        for (const item of incoming) merged.set(item.id, item);
        return [...merged.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      });
      const statusLabel = getOrderStatusMeta(status, "shop").label;
      setShopNotice(`Order updated: ${statusLabel}.`);
      toast.success(`Order updated: ${statusLabel}.`);
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setDashboardError(error?.message || "Could not update this order.");
      toast.error(error?.message || "Could not update this order.");
    } finally {
      setPendingOrderActions((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
    }
  };

  const archiveCancelledOrder = async (order) => {
    setPendingOrderActions((current) => ({ ...current, [order.id]: "archive" }));
    setDashboardError("");
    try {
      const result = await ShopApiClient.archiveCancelledShopOrder(order.id);
      setOrders(Array.isArray(result.orders) ? result.orders : (current) => current.filter((item) => item.id !== order.id));
      setShopNotice("Cancelled order removed from this dashboard list.");
      toast.info("Cancelled order removed from this dashboard list.");
    } catch (error) {
      setDashboardError(error?.message || "Could not remove this cancelled order.");
      toast.error(error?.message || "Could not remove this cancelled order.");
    } finally {
      setPendingOrderActions((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
    }
  };

  const printOrderReceipt = (order) => {
    const method = String(order.paymentMethod || "").toUpperCase();
    const paid = String(order.paymentStatus || "").toUpperCase() === "PAID";
    if (method === "ONLINE" && !paid) return;
    const popup = window.open("", "_blank", "width=720,height=820");
    if (!popup) { setDashboardError("Allow pop-ups to print the order receipt."); return; }
    const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
    const files = (order.files || []).map((file) => `<li>${escape(file.name)} — ${Number(file.pageCount) || 0} pages × ${Number(file.copies) || 1}</li>`).join("");
    const paymentLabel = method === "CASH" ? (paid ? "Cash received" : "Cash due at pickup") : "Paid online";
    popup.document.write(`<title>Order receipt ${escape(order.pickupCode)}</title><main style="font:16px Arial;padding:28px"><h1>Order receipt</h1><p>Pickup code: <b>${escape(order.pickupCode)}</b></p><p>Customer: ${escape(formatDisplayName(order.customerName))}</p><p>Total: ${escape(formatAmount(order.totalAmount))} · ${paymentLabel}</p><p>Placed: ${escape(formatDateTime(order.createdAt))}</p><ul>${files}</ul><script>window.onload=()=>window.print()<\/script></main>`);
    popup.document.close();
  };

  const markCashOrderPaid = async (order) => {
    setPendingOrderActions((current) => ({ ...current, [order.id]: "collect-cash" }));
    setDashboardError("");
    try {
      const result = await ShopApiClient.markCashOrderPaid(order.id);
      const incoming = Array.isArray(result.orders) ? result.orders : [];
      setOrders((current) => {
        const merged = new Map(current.map((item) => [item.id, item.id === order.id ? { ...item, orderStatus: "ORDER_PLACED", paymentStatus: "PAID" } : item]));
        for (const item of incoming) merged.set(item.id, item);
        return [...merged.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      });
      setShopNotice("Cash collected and payment recorded.");
      toast.success("Cash collected and payment recorded.");
    } catch (error) {
      if (error?.status === 401 || error?.status === 403) {
        clearToken();
        navigate("/shop/login", { replace: true });
        return;
      }
      setDashboardError(error?.message || "Could not confirm cash payment.");
      toast.error(error?.message || "Could not confirm cash payment.");
    } finally {
      setPendingOrderActions((current) => {
        const next = { ...current };
        delete next[order.id];
        return next;
      });
    }
  };

  const dateOrders = useMemo(() => orders.filter((order) => {
    const orderDate = new Date(order.createdAt);
    if (Number.isNaN(orderDate.getTime())) return false;
    const localDate = orderDate.toLocaleDateString("en-CA");
    if (dateScope === "all") return true;
    if (dateScope === "date") return localDate === selectedDate;
    if (dateScope === "week") {
      const start = new Date(); start.setDate(start.getDate() - 6); start.setHours(0, 0, 0, 0);
      return orderDate >= start;
    }
    return localDate === new Date().toLocaleDateString("en-CA");
  }), [dateScope, orders, selectedDate]);
  const visibleOrders = useMemo(() => dateOrders.filter((order) =>
    matchesStatusFilter(order, statusFilter)
  ), [dateOrders, statusFilter]);

  const queuedCount = dateOrders.filter((order) => normalizeOrderStatus(order) === "ORDER_PLACED").length;
  const paidRevenue = dateOrders
    .filter((order) => String(order.paymentStatus || "").toUpperCase() === "PAID")
    .reduce((sum, order) => sum + (Number(order.totalAmount) || 0), 0);
  const shopName = formatDisplayName(shopInfo?.shopName);
  const shopInitial = Array.from(shopName.trim())[0]?.toUpperCase() || "S";
  const customerLink = shopInfo?.shopSlug
    ? new URL("/shop/" + encodeURIComponent(shopInfo.shopSlug), window.location.origin).toString()
    : "";

  if (!isAuthenticated) return null;

  if (!dashboardAccessChecked) {
    return (
      <main className="qp-page min-h-screen flex items-center justify-center p-6" style={styles.page}>
        <LoadingSkeleton variant="panel" label="Checking shop dashboard access" />
      </main>
    );
  }

  if (adminLocked) {
    return (
      <main className="qp-page min-h-screen flex items-center justify-center p-6" style={styles.page}>
        <section className="w-full max-w-lg rounded-3xl border p-7 sm:p-9" style={styles.surface}>
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl" style={styles.dangerSoft}>
            <LockIcon />
          </div>
          <p className="text-xs font-bold uppercase tracking-[.18em]" style={styles.mutedText}>QuickPrint account notice</p>
          <h1 className="mt-2 text-2xl font-extrabold">Your shop dashboard has been locked</h1>
          <p className="mt-3 text-sm leading-6" style={styles.secondaryText}>Your shop is not able to open the dashboard right now. The reason provided by the administrator is:</p>
          <div className="mt-4 rounded-2xl border p-4 text-sm font-semibold leading-6" style={styles.dangerSoft}>{adminLockReason || "Your shop dashboard has been locked by an administrator."}</div>
          <div className="mt-6 flex flex-wrap gap-2">
            <button type="button" onClick={() => void loadDashboard(true)} aria-busy={loading || undefined} disabled={loading} className="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={styles.border}>Check access again</button>
            <button type="button" onClick={handleLogout} className="rounded-xl border px-4 py-2.5 text-sm font-bold" style={styles.border}>Sign out</button>
          </div>
        </section>
      </main>
    );
  }

  if (dashboardLocked) {
    return (
      <main className="qp-page flex min-h-screen items-center justify-center p-5" style={styles.page}>
        <form
          onSubmit={unlockDashboard}
          className="w-full max-w-sm space-y-6 rounded-2xl border p-6 sm:p-8"
          style={{
            ...styles.surface,
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {/* Header Badge & Title */}
          <div className="flex flex-col items-center text-center">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-full border"
              style={{
                backgroundColor: "var(--bg-accent-soft)",
                borderColor: "var(--border-accent)",
                color: "var(--text-accent)",
              }}
            >
              <UnlockIcon />
            </div>

            <p
              className="mt-4 text-[11px] font-bold uppercase tracking-widest"
              style={styles.mutedText}
            >
              {shopName || "Shop terminal"}
            </p>
            <h1 className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">
              Dashboard locked
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed" style={styles.secondaryText}>
              Enter your 4–12 digit counter passcode to resume taking print orders.
            </p>
          </div>

          {/* Passcode Field */}
          <div className="space-y-2.5">
            <label className="block">
              <span className="sr-only">Passcode</span>
              <input
                autoFocus
                autoComplete="off"
                inputMode="numeric"
                type="password"
                maxLength={12}
                value={passcodeInput}
                onChange={(event) => setPasscodeInput(event.target.value.replace(/\D/g, ""))}
                placeholder="••••"
                className="qp-input w-full rounded-xl border px-4 py-3.5 text-center text-xl font-bold tracking-[0.4em] tabular-nums"
                style={styles.border}
              />
            </label>

            {lockError && (
              <p
                role="alert"
                className="text-center text-xs font-semibold"
                style={{ color: "var(--text-danger)" }}
              >
                {lockError}
              </p>
            )}
          </div>

          {/* Primary & Borderless Secondary Actions */}
          <div className="space-y-2 pt-1">
            <button
              type="submit"
              disabled={passcodeInput.length < 4}
              className="qp-btn-primary w-full rounded-xl px-4 py-3 text-sm font-bold transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
            >
              Unlock dashboard
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full rounded-xl px-4 py-2.5 text-xs font-bold transition-opacity hover:opacity-80"
              style={styles.mutedText}
            >
              Sign out of shop
            </button>
          </div>
        </form>
      </main>
    );
  }
  if (loading && !shopInfo) {
    return (
      <main className="qp-page min-h-screen flex items-center justify-center p-6" style={styles.page}>
        <LoadingSkeleton variant="panel" label="Loading your shop dashboard" />
      </main>
    );
  }

  if (!shopInfo && dashboardError) {
    return (
      <main className="qp-page min-h-screen flex items-center justify-center p-6" style={styles.page}>
        <section className="w-full max-w-md rounded-2xl border p-6" style={styles.surface}>
          <h1 className="text-xl font-extrabold">Dashboard unavailable</h1>
          <p className="mt-2 text-sm" style={styles.secondaryText}>{dashboardError}</p>
          <div className="mt-5 flex gap-3">
            <button type="button" onClick={() => void loadDashboard(true)} className="qp-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold">Try again</button>
            <button type="button" onClick={handleLogout} className="rounded-xl border px-4 py-2.5 text-sm font-bold" style={styles.border}>Sign in again</button>
          </div>
        </section>
      </main>
    );
  }

  if (!shopInfo) return null;

  const filterCount = (filterId) => filterId === "ALL"
    ? dateOrders.filter((order) => matchesStatusFilter(order, "ALL")).length
    : dateOrders.filter((order) => matchesStatusFilter(order, filterId)).length;

  return (
    <div className={`qp-page min-h-screen flex flex-col transition-colors ${shopInfo?.isActive ? "" : "qp-shop-offline"}`} style={styles.page}>
      <CustomHeader
        title={shopName}
        subtitle={formatDisplayName(shopInfo?.ownerName) || "Shop owner"}
        shopSlug={shopInfo?.shopSlug}
        shopDetailsHref={`/shop/onboarding/details`}
        compactMobile
        highlightTitle
        mobileStatus={
          <span
            className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-bold"
            style={shopInfo.isActive ? styles.accentSoft : styles.dangerSoft}
          >
            <i
              aria-hidden="true"
              className={`qp-live-dot ${shopInfo.isActive ? "is-live" : "is-offline"}`}
            />
            {shopInfo.isActive ? "Live" : "Offline"}
          </span>
        }
        mobileMenuButton={
          <button
            type="button"
            aria-label="Open settings menu"
            onClick={() => setDrawerOpen(true)}
            className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 rounded-xl border"
            style={styles.border}
          >
            <span className="h-0.5 w-5 rounded bg-current" />
            <span className="h-0.5 w-5 rounded bg-current" />
            <span className="h-0.5 w-5 rounded bg-current" />
          </button>
        }
        actions={
          <>
            <span
              className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-bold"
              style={shopInfo.isActive ? styles.accentSoft : styles.dangerSoft}
            >
              <i
                aria-hidden="true"
                className={`qp-live-dot ${shopInfo.isActive ? "is-live" : "is-offline"}`}
              />
              {shopInfo.isActive ? "Live" : "Offline"}
            </span>
            <button
              type="button"
              onClick={() => void lockDashboard()}
              className="rounded-xl border px-3 py-2 text-xs font-bold"
              style={styles.border}
            >
              Lock dashboard
            </button>
          </>
        }
      >
        <button
          type="button"
          aria-label="Open settings"
          onClick={() => setDrawerOpen(true)}
          className="rounded-xl border px-3 py-2 text-xs font-bold"
          style={styles.mutedSurface}
        >
          Settings
        </button>
      </CustomHeader>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {dashboardError && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm" style={styles.dangerSoft}>
            <span>{dashboardError}</span>
            <button type="button" onClick={() => void loadDashboard(true)} className="shrink-0 font-bold underline">Retry</button>
          </div>
        )}
        {(shopInfo.latitude == null || shopInfo.longitude == null) && (
          <div role="status" className="flex flex-col gap-3 rounded-2xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between" style={styles.dangerSoft}>
            <span><strong>Your shop is not appearing to nearby customers.</strong> Save your shop location coordinates to show it in nearby search.</span>
            <button type="button" onClick={() => navigate("/shop/onboarding/details")} className="shrink-0 rounded-xl border px-3 py-2 text-xs font-extrabold" style={styles.dangerSoft}>Add shop location</button>
          </div>
        )}
        {shopNotice && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm" style={styles.accentSoft}>
            <span>{shopNotice}</span>
            <button type="button" onClick={() => setShopNotice("")} className="shrink-0 font-bold underline">Dismiss</button>
          </div>
        )}

        {!shopInfo.isSubscribed && (
          <div role="status" className="flex flex-col gap-3 rounded-2xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between" style={styles.dangerSoft}>
            <span><strong>Free orders today: {Math.min(shopInfo.freeOrdersUsed || 0, shopInfo.freeOrderLimit || 5)} of {shopInfo.freeOrderLimit || 5}.</strong> Subscribe to accept more print orders without the daily limit.</span>
            <button type="button" onClick={() => navigate(`/shop/${shopInfo.shopSlug}/subscription`)} className="shrink-0 rounded-lg border px-3 py-2 text-xs font-extrabold" style={styles.dangerSoft}>View plans</button>
          </div>
        )}
        {!shopInfo.bankDetailsAdded && (
          <div className="flex flex-col gap-2 rounded-2xl border px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between" style={styles.dangerSoft}>
            <span><strong>One step left to receive online payments.</strong> Add your bank or UPI payout details.</span>
            <button type="button" onClick={() => navigate("/shop/onboarding/account")} className="shrink-0 font-bold underline">Add payment details</button>
          </div>
        )}

        <section className="rounded-2xl border p-5 sm:p-6" style={styles.surface}>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest" style={styles.accentText}>Shop dashboard</p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">Print order queue</h2>
              <p className="mt-2 max-w-2xl text-sm" style={styles.secondaryText}>Review incoming orders, check payment status, and update their progress.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:min-w-[440px]">
              <SettingToggle
                title="Auto-print preference"
                description={shopInfo.autoPrintPaid ? "Open the browser print dialog for paid orders while this dashboard is open" : "Print paid orders manually from the order list"}
                checked={Boolean(shopInfo.autoPrintPaid)}
                disabled={saving}
                onClick={() => {
                  if (!shopInfo.bankDetailsAdded && !shopInfo.autoPrintPaid) {
                    setDashboardError("Add bank or UPI payment details first, then enable auto-print.");
                    navigate("/shop/onboarding/account");
                    return;
                  }
                  setConfirmModal({ type: "AUTOPRINT", nextValue: !shopInfo.autoPrintPaid });
                }}
                accent="secondary"
              />
              <SettingToggle
                title="Accept online orders"
                description={shopInfo.isActive ? "Your shop is visible to customers" : "Your shop is hidden from new customers"}
                checked={Boolean(shopInfo.isActive)}
                disabled={saving}
                onClick={() => setConfirmModal({ type: "SHOP_STATUS", nextValue: !shopInfo.isActive })}
              />
            </div>
          </div>
          <div className="mt-4 flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between" style={styles.mutedSurface}>
            <div><p className="text-sm font-bold">Printer: {printerDevice?.label || "Not found"}</p><p className="text-xs" style={styles.mutedText}>{printerNotice || "Automatic browser printing still requires the browser print dialog. Silent printing needs a locally installed print agent or kiosk browser."}</p></div>
            <button type="button" onClick={() => setPrinterDialogOpen(true)} className="shrink-0 rounded-xl border px-3 py-2 text-xs font-bold" style={styles.border}>Find printer</button>
          </div>
        </section>

        <section
          aria-label="Shop order summary"
          className="grid grid-cols-3 divide-x rounded-2xl border"
          style={{
            ...styles.surface,
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          {/* Metric 1: Print Queue */}
          <div
            className="flex min-w-0 flex-col justify-between px-3 py-3.5 sm:px-6 sm:py-4"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: queuedCount > 0 ? "var(--text-secondary-accent)" : "var(--text-muted)",
                }}
                aria-hidden="true"
              />
              <p
                className="truncate text-[10px] font-bold uppercase tracking-wider sm:text-xs"
                style={styles.mutedText}
              >
                Ready to print
              </p>
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5 sm:mt-2">
              <span className="truncate text-lg font-extrabold tracking-tight tabular-nums sm:text-2xl">
                {queuedCount.toLocaleString("en-IN")}
              </span>
              <span className="truncate text-[11px] font-semibold sm:text-xs" style={styles.mutedText}>
                {queuedCount === 1 ? "order" : "orders"}
              </span>
            </div>
          </div>

          {/* Metric 2: Loaded Orders */}
          <div
            className="flex min-w-0 flex-col justify-between px-3 py-3.5 sm:px-6 sm:py-4"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <p
              className="truncate text-[10px] font-bold uppercase tracking-wider sm:text-xs"
              style={styles.mutedText}
            >
              Loaded orders
            </p>
            <div className="mt-1.5 flex items-baseline gap-1 sm:mt-2">
              <span className="truncate text-lg font-extrabold tracking-tight tabular-nums sm:text-2xl">
                {orders.length.toLocaleString("en-IN")}
              </span>
              {hasMoreOrders && (
                <span
                  className="rounded-md px-1 py-0.5 text-[10px] font-bold leading-none sm:text-xs"
                  style={{
                    backgroundColor: "var(--bg-surface-muted)",
                    color: "var(--text-secondary)",
                  }}
                  title="More orders available"
                >
                  +more
                </span>
              )}
            </div>
          </div>

          {/* Metric 3: Paid Revenue */}
          <div
            className="flex min-w-0 flex-col justify-between rounded-r-2xl px-3 py-3.5 sm:px-6 sm:py-4"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-accent-soft)",
            }}
          >
            <p
              className="truncate text-[10px] font-bold uppercase tracking-wider sm:text-xs"
              style={styles.accentText}
            >
              Paid revenue
            </p>
            <p
              className="mt-1.5 truncate text-lg font-extrabold tracking-tight tabular-nums sm:mt-2 sm:text-2xl"
              style={styles.accentText}
            >
              {formatAmount(paidRevenue)}
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-extrabold">Recent orders</h2>
              <p className="mt-1 text-sm" style={styles.mutedText}>Recent orders load first. Load older orders to search farther back.</p>
            </div>
            <button type="button" onClick={() => void loadDashboard(true)} disabled={loading} aria-busy={loading || undefined} className="self-start rounded-xl border px-3 py-2 text-sm font-bold disabled:opacity-50 sm:self-auto" style={styles.border}>
              {loading ? "Refreshing…" : "Refresh orders"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2" aria-label="Choose order date range">
            <span className="text-xs font-bold" style={styles.mutedText}>Show:</span>
            {[{ id: "today", label: "Today" }, { id: "week", label: "Last 7 days" }, { id: "date", label: "Choose date" }, { id: "all", label: "All dates" }].map((item) => <button key={item.id} type="button" onClick={() => setDateScope(item.id)} className="rounded-xl border px-3 py-2 text-xs font-bold" style={dateScope === item.id ? styles.primary : styles.surface}>{item.label}</button>)}
            {dateScope === "date" && <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} className="qp-input rounded-xl border px-3 py-2 text-xs" aria-label="Order date" />}
          </div>

          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter orders">
            {FILTERS.map((filter) => {
              const selected = statusFilter === filter.id;
              return (
                <button key={filter.id} type="button" role="tab" aria-selected={selected} onClick={() => setStatusFilter(filter.id)} className="rounded-xl border px-3 py-2 text-xs font-bold sm:text-sm" style={selected ? { ...styles.primary, borderColor: "var(--bg-accent)" } : { ...styles.surface, boxShadow: "none" }}>
                  {filter.label} <span className="ml-1 opacity-75">{filterCount(filter.id)}</span>
                </button>
              );
            })}
          </div>

          {loading && shopInfo && <p className="rounded-2xl border p-4 text-sm" style={{ ...styles.surface, ...styles.mutedText }}>Refreshing shop data…</p>}
          {visibleOrders.length === 0 ? (
            <div className="rounded-2xl border p-8 text-center sm:p-12" style={styles.surface}>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-xl" style={styles.accentSoft}>✓</div>
              <h3 className="mt-4 text-lg font-extrabold">{orders.length === 0 ? "No orders yet" : "No orders in this view"}</h3>
              <p className="mx-auto mt-2 max-w-md text-sm" style={styles.mutedText}>{orders.length === 0 ? "New customer orders will appear here when they are saved for this shop." : "Choose another status filter to see more orders."}</p>
            </div>
          ) : (
            <div className="qp-orders-list space-y-4">
              {visibleOrders.map((order) => (
                <OrderCard key={order.id} order={order} pendingActionKey={pendingOrderActions[order.id] || ""} onUpdateStatus={updateOrderStatus} onArchive={archiveCancelledOrder} onMarkCashPaid={markCashOrderPaid} onPrintReceipt={printOrderReceipt} onPrintFiles={printOrderFiles} />
              ))}
            </div>
          )}
          {hasMoreOrders && <button type="button" onClick={() => void loadOlderOrders()} disabled={loadingOlderOrders} aria-busy={loadingOlderOrders || undefined} className="w-full rounded-xl border px-4 py-3 text-sm font-bold disabled:opacity-50" style={styles.border}>{loadingOlderOrders ? "Loading previous orders…" : "Load previous orders"}</button>}
        </section>
      </main>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex">
          <button
            type="button"
            aria-label="Close settings"
            className="fixed inset-0"
            style={styles.overlay}
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            className="relative z-50 flex h-full w-80 max-w-[85vw] flex-col justify-between overflow-y-auto border-r p-5"
            style={{ ...styles.surface, boxShadow: "var(--shadow-card)" }}
          >
            <div className="space-y-6">
              {/* Header with Shop Identity + Icon-only Lock & Close Controls */}
              <div className="flex items-center justify-between gap-2 border-b pb-4" style={styles.border}>
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-extrabold"
                    style={styles.primary}
                  >
                    {shopInitial}
                  </div>
                  <h2 className="truncate font-extrabold">{shopName}</h2>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      lockDashboard();
                    }}
                    aria-label="Lock dashboard"
                    title="Lock dashboard"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors hover:opacity-80"
                    style={styles.border}
                  >
                    <LockIcon />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close"
                    title="Close"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border text-base font-bold leading-none transition-colors hover:opacity-80"
                    style={styles.border}
                  >
                    ×
                  </button>
                </div>
              </div>

              {/* Navigation Links */}
              <nav className="space-y-1.5" aria-label="Shop settings">
                <p className="px-2 pb-1 text-xs font-bold uppercase tracking-wider" style={styles.mutedText}>
                  Activity
                </p>
                <DrawerLink
                  icon={<NotificationIcon />}
                  label="Notifications"
                  badge={unreadNotificationCount}
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate(`/shop/${shopInfo.shopSlug}/notifications`);
                  }}
                />
                <p className="px-2 pb-1 text-xs font-bold uppercase tracking-wider" style={styles.mutedText}>
                  Shop setup
                </p>
                <DrawerLink
                  icon={<PricingIcon />}
                  label="Pricing & options"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate("/shop/onboarding/description");
                  }}
                />
                <DrawerLink
                  icon={<BankAccountIcon />}
                  label="Payment account"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate("/shop/onboarding/account");
                  }}
                />
                <DrawerLink
                  icon={<EditShopIcon />}
                  label="Shop details"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate("/shop/onboarding/details");
                  }}
                />
                <DrawerLink
                  icon={<QrCodeIcon />}
                  label="QR code & customer link"
                  onClick={() => {
                    setDrawerOpen(false);
                    setShareNotice("");
                    setShareDialogOpen(true);
                  }}
                />
              </nav>

              {/* Appearance Section */}
              <section className="space-y-2.5 border-t pt-4" style={styles.border}>
                <p className="px-2 text-xs font-bold uppercase tracking-wider" style={styles.mutedText}>
                  Appearance
                </p>
                <div className="flex items-center justify-between rounded-xl border px-3 py-2" style={styles.border}>
                  <span className="text-sm font-semibold">{darkMode ? "Dark mode" : "Light mode"}</span>
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="qp-btn-primary inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-bold"
                  >
                    {darkMode ? <SunIcon /> : <MoonIcon />}
                    {darkMode ? "Light" : "Dark"}
                  </button>
                </div>
              </section>
            </div>

            {/* Footer Sign Out */}
            <button
              type="button"
              onClick={handleLogout}
              className="mt-8 w-full rounded-xl border px-4 py-3 text-sm font-bold transition-opacity hover:opacity-90"
              style={styles.dangerSoft}
            >
              Sign out of shop
            </button>
          </aside>
        </div>
      )}

      {shareDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="share-shop-title">
          <section className="w-full max-w-md space-y-5 rounded-2xl border p-6" style={styles.surface}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="share-shop-title" className="text-lg font-extrabold">Share your shop</h2>
                <p className="mt-1 text-sm" style={styles.secondaryText}>Customers can scan this code to open your public shop page.</p>
              </div>
              <button type="button" onClick={() => setShareDialogOpen(false)} aria-label="Close" className="rounded-lg border px-2 py-1" style={styles.border}>×</button>
            </div>
            <div ref={qrContainerRef} className="mx-auto flex w-fit rounded-2xl border bg-white p-4" style={styles.border}>
              {customerLink && <QRCodeSVG value={customerLink} size={240} level="Q" marginSize={4} title={"QR code for " + shopName} />}
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider" style={styles.mutedText}>Customer link</span>
              <input readOnly value={customerLink} onFocus={(event) => event.target.select()} className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm" aria-label="Customer shop link" />
            </label>
            {(window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && (
              <p className="rounded-xl border px-3.5 py-2.5 text-xs" style={styles.secondarySoft}>This is a local development link. Customers on other devices need your deployed public URL.</p>
            )}
            {shareNotice && <p role="status" className="rounded-xl border px-3.5 py-2.5 text-sm" style={styles.accentSoft}>{shareNotice}</p>}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setShareDialogOpen(false)} className="rounded-xl border px-4 py-2.5 text-sm font-bold" style={styles.border}>Close</button>
              <button type="button" onClick={downloadCustomerQr} className="rounded-xl border px-4 py-2.5 text-sm font-bold" style={styles.border}>Download QR (SVG)</button>
              <button type="button" onClick={() => void copyCustomerLink()} className="qp-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold">Copy link</button>
            </div>
          </section>
        </div>
      )}

      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="w-full max-w-md space-y-4 rounded-2xl border p-6" style={styles.surface}>
            <h2 id="confirm-title" className="text-lg font-extrabold">{confirmModal.type === "AUTOPRINT" ? "Update auto-print preference?" : confirmModal.nextValue ? "Accept online orders?" : "Pause online orders?"}</h2>
            <p className="text-sm leading-relaxed" style={styles.secondaryText}>{confirmModal.type === "AUTOPRINT" ? "This preference will be saved to your shop settings." : confirmModal.nextValue ? "Your shop will be available to customers for new online orders." : "Your shop will stop appearing for new online orders. Existing orders will remain in the queue."}</p>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" disabled={saving} onClick={() => setConfirmModal(null)} className="rounded-xl border px-4 py-2.5 text-sm font-bold disabled:opacity-50" style={styles.border}>Cancel</button>
              <button type="button" disabled={saving} onClick={handleConfirmAction} className="qp-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50">{saving ? "Saving…" : "Save setting"}</button>
            </div>
          </div>
        </div>
      )}
      {setPasscodeOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" style={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="set-dashboard-passcode-title">
          <form onSubmit={saveDashboardPasscode} className="w-full max-w-sm space-y-4 rounded-2xl border p-6" style={styles.surface}>
            <div><h2 id="set-dashboard-passcode-title" className="text-lg font-extrabold">Set a dashboard passcode</h2><p className="mt-1 text-sm" style={styles.secondaryText}>Use 4 to 12 digits. The passcode is encrypted before it is stored.</p></div>
            <input inputMode="numeric" type="password" maxLength={12} value={passcodeInput} onChange={(event) => setPasscodeInput(event.target.value.replace(/\D/g, ""))} placeholder="New passcode" className="qp-input w-full rounded-xl border px-4 py-3 text-center tracking-[0.3em]" style={styles.border} />
            <input inputMode="numeric" type="password" maxLength={12} value={passcodeConfirm} onChange={(event) => setPasscodeConfirm(event.target.value.replace(/\D/g, ""))} placeholder="Confirm passcode" className="qp-input w-full rounded-xl border px-4 py-3 text-center tracking-[0.3em]" style={styles.border} />
            {lockError && <p role="alert" className="rounded-xl border px-3 py-2 text-sm" style={styles.dangerSoft}>{lockError}</p>}
            <div className="flex justify-end gap-2"><button type="button" onClick={() => { setSetPasscodeOpen(false); setPasscodeInput(""); setPasscodeConfirm(""); setLockError(""); }} className="rounded-xl border px-4 py-2.5 text-sm font-bold" style={styles.border}>Cancel</button><button type="submit" disabled={passcodeInput.length < 4 || passcodeInput !== passcodeConfirm} className="qp-btn-primary rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50">Save and lock</button></div>
          </form>
        </div>
      )}
      {printerDialogOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" style={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="printer-dialog-title">
          <section className="w-full max-w-md space-y-4 rounded-2xl border p-6" style={styles.surface}>
            <div><h2 id="printer-dialog-title" className="text-lg font-extrabold">Find a printer</h2><p className="mt-1 text-sm" style={styles.secondaryText}>Choose how it is connected. Browser hardware access works only on HTTPS or localhost.</p></div>
            {[["usb", "USB cable"], ["bluetooth", "Bluetooth LE"], ["serial", "USB or serial port"]].map(([kind, label]) => <button key={kind} type="button" disabled={!browserCanRequestPrinter(kind)} onClick={() => void connectPrinter(kind)} className="w-full rounded-xl border px-4 py-3 text-left text-sm font-bold disabled:opacity-40" style={styles.border}>{label}{!browserCanRequestPrinter(kind) && <span className="ml-2 text-xs font-normal" style={styles.mutedText}>Unavailable in this browser</span>}</button>)}
            <p className="text-xs" style={styles.mutedText}>Most Bluetooth Classic printers and printers installed through the operating system cannot be listed by a web page. The normal print dialog remains available for those printers.</p>
            <div className="flex justify-end"><button type="button" onClick={() => setPrinterDialogOpen(false)} className="rounded-xl border px-4 py-2.5 text-sm font-bold" style={styles.border}>Close</button></div>
          </section>
        </div>
      )}
    </div>
  );
}

function SettingToggle({ title, description, checked, disabled, onClick, accent = "primary" }) {
  const backgroundColor = checked
    ? (accent === "secondary" ? "var(--bg-secondary)" : "var(--bg-accent)")
    : "var(--border-strong)";
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border p-3.5" style={styles.mutedSurface}>
      <div className="min-w-0">
        <p className="truncate text-sm font-extrabold">{title}</p>
        <p className="mt-1 text-[11px] leading-4" style={styles.mutedText}>{description}</p>
      </div>
      <button type="button" role="switch" aria-checked={checked} aria-label={title} disabled={disabled} onClick={onClick} className="relative inline-flex h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50" style={{ backgroundColor }}>
        <span className="absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-transform" style={{ transform: checked ? "translateX(1.5rem)" : "translateX(0.125rem)" }} />
      </button>
    </div>
  );
}

function OrderCard({ order, pendingActionKey, onUpdateStatus, onArchive, onMarkCashPaid, onPrintReceipt, onPrintFiles }) {
  const [previewFile, setPreviewFile] = useState(null);

  const paymentStatus = String(order.paymentStatus || "UNKNOWN").toUpperCase();
  const paymentMethod = String(order.paymentMethod || "").toUpperCase();
  const paid = paymentStatus === "PAID";
  const status = normalizeOrderStatus(order);
  const statusMeta = getOrderStatusMeta(status, "shop");
  const statusBadgeStyle = getOrderStatusStyle(status);
  const isCancelled = isCancelledOrder(status);
  const files = Array.isArray(order.files) ? order.files : [];
  const totalPages = files.reduce(
    (sum, file) =>
      sum + (Number(file.pageCount ?? file.page_count) || 0) * (Number(file.copies) || 1),
    0
  );
  const badgeStyle = paid ? styles.accentSoft : styles.secondarySoft;
  const actionByStatus = {
    ORDER_PLACED: [["PRINTING", "Start printing"], ["REJECTED_BY_SHOP", "Decline"]],
    PENDING_PAYMENT: [["REJECTED_BY_SHOP", "Decline"]],
    ACCEPTED: [["PRINTING", "Start printing"], ["REJECTED_BY_SHOP", "Decline"]],
    PRINTING: [["FINISHING", "Binding & finishing"], ["READY_FOR_PICKUP", "Mark printed"], ["FAILED", "Print failed"]],
    FINISHING: [["READY_FOR_PICKUP", "Mark printed"], ["FAILED", "Print failed"]],
    READY_FOR_PICKUP: [["COMPLETED", "Picked up"]],
    OUT_FOR_DELIVERY: [["COMPLETED", "Picked up"]],
    ON_HOLD: [["PRINTING", "Resume printing"], ["REJECTED_BY_SHOP", "Decline"]],
  };
  const actions = (actionByStatus[status] || []).filter(([nextStatus]) =>
    paymentMethod === "CASH" || paid || !["PRINTING", "FINISHING", "READY_FOR_PICKUP", "OUT_FOR_DELIVERY", "COMPLETED"].includes(nextStatus)
  );
  const orderBusy = Boolean(pendingActionKey);
  const cashUnpaid = paymentMethod === "CASH" && !paid;
  const canPrintFiles = files.length > 0 && (paymentMethod === "CASH" || paid);
  const statusActionBusy = (nextStatus) => pendingActionKey === `status:${nextStatus}`;

  return (
    <article className={`space-y-3 rounded-xl border p-3.5 transition-opacity sm:p-4 ${isCancelled ? "opacity-65 grayscale-[.5]" : ""}`} style={{ ...styles.surface, ...(isCancelled ? { filter: "blur(.25px) grayscale(.5)" } : {}) }}>
      <header
        className="flex flex-col justify-between gap-2 border-b pb-3 sm:flex-row sm:items-center"
        style={styles.border}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-sm font-extrabold sm:text-base">
              {formatDisplayName(order.customerName) || "Customer"}
            </h3>
            <span
              className="rounded-md border px-2 py-0.5 text-[11px] font-bold"
              style={styles.mutedSurface}
            >
              #{String(order.id).slice(0, 8)}
            </span>
            {order.pickupCode && (
              <span
                className="rounded-md border px-2 py-0.5 text-[11px] font-bold"
                style={styles.accentSoft}
              >
                Pickup {order.pickupCode}
              </span>
            )}
            <span title={statusMeta.description} className="rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold" style={statusBadgeStyle}>
              {statusMeta.label}
            </span>
          </div>
          <p className="text-xs" style={styles.mutedText}>
            Placed {formatDateTime(order.createdAt)}
            {order.customerEmail && (
              <>
                {" · "}
                <span className="break-all font-semibold">{order.customerEmail}</span>
              </>
            )}
          </p>
          <p className="text-[11px] leading-4" style={styles.secondaryText}>{statusMeta.description}</p>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
          <span
            className="rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold"
            style={badgeStyle}
          >
            {paymentMethod === "CASH" && !paid ? "CASH DUE" : paymentStatus.replaceAll("_", " ")}
          </span>
          <span className="text-base font-extrabold">{formatAmount(order.totalAmount)}</span>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span>
          <span style={styles.mutedText}>Files: </span>
          <strong>{files.length}</strong>
        </span>
        <span>
          <span style={styles.mutedText}>Total pages: </span>
          <strong>{totalPages}</strong>
        </span>
        <span>
          <span style={styles.mutedText}>Payment: </span>
          <strong>{order.paymentMethod || "Not specified"}</strong>
        </span>
      </div>

      {files.length === 0 ? (
        <p
          className="rounded-lg border px-3 py-2 text-xs"
          style={{ ...styles.mutedSurface, ...styles.mutedText }}
        >
          No file details were saved for this order.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border" style={{ ...styles.surface, ...styles.border }}>
          {files.map((file, index) => {
            const options = getPrintOptions(file);
            const pageCount = Number(file.pageCount ?? file.page_count);
            const copies = Number(file.copies) || 1;
            const pagesLabel =
              Number.isFinite(pageCount) && pageCount > 0
                ? `${pageCount} ${pageCount === 1 ? "page" : "pages"}`
                : "Pages N/A";
            const copiesLabel = `${copies} ${copies === 1 ? "copy" : "copies"}`;
            const settingsLine = [
              pagesLabel,
              copiesLabel,
              options.color,
              options.paper,
              options.sides,
              options.binding,
              options.pageSelection,
            ]
              .filter(Boolean)
              .join(" · ");

            const fileName = file.name || file.fileName || file.file_name || "Unnamed file";
            const previewMeta = getFilePreviewMeta(file);

            return (
              <li key={file.id || `${order.id}-${index}`} className="space-y-1 px-3 py-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold"
                      style={styles.accentSoft}
                      aria-hidden="true"
                    >
                      ▤
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold sm:text-sm">{fileName}</p>
                      <p className="text-[11px]" style={styles.mutedText}>
                        {file.mimeType || file.mime_type || "Type unavailable"} ·{" "}
                        {formatBytes(file.sizeBytes ?? file.file_size_bytes)}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {previewMeta.url ? (
                      <button
                        type="button"
                        onClick={() => setPreviewFile({ name: fileName, ...previewMeta })}
                        className="rounded-md border px-2 py-1 text-[11px] font-bold"
                        style={styles.accentSoft}
                      >
                        Preview
                      </button>
                    ) : (
                      <span
                        className="rounded-md border px-2 py-1 text-[11px] font-semibold"
                        style={{ ...styles.mutedSurface, ...styles.mutedText }}
                      >
                        No preview
                      </span>
                    )}
                    <span className="text-xs font-extrabold sm:text-sm">
                      {formatAmount(file.lineAmount ?? file.line_amount)}
                    </span>
                  </div>
                </div>

                <p className="pl-9 text-xs font-medium" style={styles.mutedText}>
                  {settingsLine}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {isCancelled ? (
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5" style={styles.border}>
          <span className="text-xs font-semibold" style={styles.mutedText}>This order is closed and kept in the cancelled list.</span>
          <button type="button" disabled={orderBusy} aria-busy={pendingActionKey === "archive" || undefined} onClick={() => onArchive(order)} className="rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-50" style={styles.dangerSoft}>
            {pendingActionKey === "archive" ? "Removing…" : "Remove from cancelled"}
          </button>
        </footer>
      ) : status !== "COMPLETED" && (
        <footer className="flex flex-wrap items-center justify-end gap-2 border-t pt-2.5" style={styles.border}>
          {cashUnpaid && (
            <button type="button" disabled={orderBusy} aria-busy={pendingActionKey === "collect-cash" || undefined} onClick={() => onMarkCashPaid(order)} className="qp-btn-secondary rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-50">
              {pendingActionKey === "collect-cash" ? "Saving…" : "Collect cash"}
            </button>
          )}
          {canPrintFiles && (
            <button type="button" disabled={orderBusy} onClick={() => onPrintFiles(order)} className="rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-50" style={styles.border}>
              Print order
            </button>
          )}
          {(paymentMethod === "CASH" || paid) && (
            <button type="button" disabled={orderBusy} onClick={() => onPrintReceipt(order)} className="rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-50" style={styles.border}>
              Print order receipt
            </button>
          )}
          {actions.map(([nextStatus, label]) => (
            <button
              key={nextStatus}
              type="button"
              disabled={orderBusy}
              aria-busy={statusActionBusy(nextStatus) || undefined}
              onClick={() => onUpdateStatus(order, nextStatus)}
              className="rounded-lg border px-3 py-1.5 text-xs font-bold disabled:opacity-50"
              style={["REJECTED_BY_SHOP", "FAILED"].includes(nextStatus) ? styles.dangerSoft : ["PRINTING", "READY_FOR_PICKUP", "COMPLETED"].includes(nextStatus) ? styles.primary : styles.border}
            >
              {statusActionBusy(nextStatus) ? "Saving…" : label}
            </button>
          ))}
        </footer>
      )}

      {previewFile && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4"
          style={styles.overlay}
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${previewFile.name}`}
          onClick={() => setPreviewFile(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border"
            style={styles.surface}
            onClick={(event) => event.stopPropagation()}
          >
            <div
              className="flex items-center justify-between gap-3 border-b px-4 py-3"
              style={styles.border}
            >
              <p className="truncate text-sm font-extrabold">{previewFile.name}</p>
              <div className="flex shrink-0 items-center gap-2">
                <a
                  href={previewFile.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border px-3 py-1.5 text-xs font-bold"
                  style={styles.border}
                >
                  Open in new tab
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="rounded-lg border px-2.5 py-1 text-xs font-bold"
                  style={styles.border}
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-3" style={styles.mutedSurface}>
              {previewFile.kind === "image" && (
                <img
                  src={previewFile.url}
                  alt={previewFile.name}
                  className="mx-auto max-h-[72vh] rounded-lg object-contain"
                />
              )}
              {previewFile.kind === "pdf" && (
                <iframe
                  src={previewFile.url}
                  title={previewFile.name}
                  className="h-[72vh] w-full rounded-lg border"
                  style={styles.border}
                />
              )}
              {previewFile.kind === "other" && (
                <div className="space-y-2 py-10 text-center text-sm">
                  <p className="font-bold">Inline preview is not available for this file format.</p>
                  <p className="text-xs" style={styles.mutedText}>
                    Use &ldquo;Open in new tab&rdquo; above to view or download the file.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

function DrawerLink({ icon, label, onClick, badge = 0 }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-[var(--bg-surface-hover)]">
      <span className="shrink-0" style={styles.accentText}>{icon}</span>
      <span className="flex-1">{label}</span>
      {badge > 0 && <span className="rounded-full px-2 py-0.5 text-[10px] font-extrabold" style={styles.accentSoft}>{badge > 99 ? "99+" : badge}</span>}
    </button>
  );
}

function NotificationIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4"><path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>;
}



