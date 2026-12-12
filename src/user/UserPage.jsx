import SiteFooter from "../components/SiteFooter.jsx";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import { io } from "socket.io-client";
import ShopApiClient from "../api/shopAPI.js";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import { countFilePages } from "../utils/countFilePages.js";
import { ORDER_FILE_ACCEPT, validateOrderUploadFile } from "../utils/upload.js";
import { openRazorpayCheckout } from "../utils/razorpayCheckout.js";
import "./User.css";
import "../styles/theme.css";
import { formatDisplayName } from "../utils/displayFormat.js";
import { getOrderStatusMeta, getOrderStatusStyle, normalizeOrderStatus } from "../utils/orderStatuses.js";

const PAPER_SIZES = ["A4", "A3", "Legal", "Letter"];

const BINDABLE_EXTENSIONS = new Set(["PDF"]);
const MAX_FILES_PER_ORDER = 10;

function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1
  );
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function getFileExtension(filename) {
  const parts = filename.split(".");
  if (parts.length < 2) return "FILE";
  return parts.pop().toUpperCase().slice(0, 6);
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function getSelectedPageCount(total, mode, from, to) {
  const count = Number(total) || 0;
  if (mode === "ODD") return Math.ceil(count / 2);
  if (mode === "EVEN") return Math.floor(count / 2);
  if (mode === "CUSTOM") return Math.max(0, Math.min(count, Number(to)) - Number(from) + 1);
  return count;
}

export default function UserPage() {
  const navigate = useNavigate();
  const { shopSlug } = useParams();
  const fileInputRef = useRef(null);
  const [shop, setShop] = useState(null);
  const [shopLoading, setShopLoading] = useState(true);
  const [shopLoadError, setShopLoadError] = useState("");
  const [shopRetry, setShopRetry] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadShop() {
      setShop(null);
      setShopLoading(true);
      setShopLoadError("");
      try {
        const result = await ShopApiClient.getPublicShopBySlug(shopSlug);
        if (!active) return;
        if (!result?.shopName || !result?.shopSlug || !result?.pricing?.rates) {
          navigate("/not-found", { replace: true });
          return;
        }
        setShop(result);
      } catch (error) {
        if (!active) return;
        if (error?.status === 404) {
          navigate("/not-found", { replace: true });
          return;
        }
        setShopLoadError(error?.message || "Could not load this shop.");
      } finally {
        if (active) setShopLoading(false);
      }
    }
    if (!shopSlug) {
      navigate("/not-found", { replace: true });
    } else {
      void loadShop();
    }
    return () => { active = false; };
  }, [navigate, shopRetry, shopSlug]);

  const [files, setFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [colorMode, setColorMode] = useState("bw");
  const [paperSize, setPaperSize] = useState("A4");
  const [copies, setCopies] = useState(1);
  const [duplex, setDuplex] = useState(false);
  const [binding, setBinding] = useState("none");
  const [pageMode, setPageMode] = useState("ALL");
  const [pageFrom, setPageFrom] = useState("1");
  const [pageTo, setPageTo] = useState("1");

  // Customer contact and explicit opt-in for email updates
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [liveUpdates, setLiveUpdates] = useState(false);
  const [formError, setFormError] = useState("");
  const [limitRequestRequired, setLimitRequestRequired] = useState(false);
  const [limitRequestSent, setLimitRequestSent] = useState(false);
  const [requestEmail, setRequestEmail] = useState("");
  const [requestPhone, setRequestPhone] = useState("");
  const [requestMessage, setRequestMessage] = useState("I have a print job ready. Please contact me if you can help while orders are paused by the daily limit.");
  const [sendingLimitRequest, setSendingLimitRequest] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState(null);
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paidCheckout, setPaidCheckout] = useState(null);
  const pendingPayment = paidCheckout?.kind === "pending" ? paidCheckout : null;
  const rates = shop?.pricing?.rates || {};
  const trackedStatus = normalizeOrderStatus(trackedOrder || orderConfirmation?.order || "ORDER_PLACED");
  const trackedStatusMeta = getOrderStatusMeta(trackedStatus, "customer");
  const canCancelTrackedOrder = ["ORDER_PLACED", "ACCEPTED", "ON_HOLD"].includes(trackedStatus);
  const capabilities = shop?.pricing?.capabilities || {};
  const COLOR_OPTIONS = [
    { id: "bw", label: "Black & White", rate: rates.bwPerPage, desc: "Crisp text & notes" },
    ...(capabilities.colorAvailable ? [{ id: "color", label: "Color", rate: rates.colorPerPage, desc: "Photos, charts & slides" }] : []),
  ];
  const BINDING_OPTIONS = [
    { id: "none", label: "Loose / None", price: 0 },
    ...(capabilities.fileBindingAvailable ? [{ id: "file", label: "Stick File", price: rates.fileBindingFee }] : []),
    ...(capabilities.spiralAvailable ? [{ id: "spiral", label: "Spiral Binding", price: rates.spiralBindingFee }] : []),
  ];

  const hasBindableDoc = files.some((f) => BINDABLE_EXTENSIONS.has(f.ext));

  useEffect(() => {
    const orderId = orderConfirmation?.order?.id;
    if (!orderId || !shop?.shopSlug) return undefined;
    let active = true;
    const apiUrl = (import.meta.env.VITE_API_URL || window.location.origin).trim();
    let origin = window.location.origin;
    try { origin = new URL(apiUrl, window.location.origin).origin; } catch { }
    const socket = io(origin, { withCredentials: false });
    socket.on("connect", () => socket.emit("join_order", orderId));
    socket.on("order_status_update", (order) => {
      if (active && order?.id === orderId) setTrackedOrder(order);
    });
    ShopApiClient.getCustomerOrderStatus(shop.shopSlug, orderId).then((order) => {
      if (active) setTrackedOrder(order);
    }).catch(() => { });
    return () => { active = false; socket.disconnect(); };
  }, [orderConfirmation?.order?.id, shop?.shopSlug]);

  const cancelMyOrder = async () => {
    const orderId = orderConfirmation?.order?.id;
    if (!orderId || !window.confirm("Cancel this print order? You can cancel only before the shop starts printing.")) return;
    try {
      const order = await ShopApiClient.cancelCustomerOrder(shop.shopSlug, orderId);
      setTrackedOrder(order);
      toast.success("Your order was cancelled.");
    } catch (error) {
      setFormError(error?.message || "This order can no longer be cancelled.");
      toast.error(error?.message || "This order can no longer be cancelled.");
    }
  };

  const addFiles = (incomingList) => {
    const incomingArray = Array.from(incomingList || []);
    if (incomingArray.length === 0) return;

    const accepted = [];
    const rejected = [];
    for (const file of incomingArray) {
      const error = validateOrderUploadFile(file);
      if (error) rejected.push(`${file.name}: ${error}`);
      else {
        accepted.push(file);
      }
    }

    const remainingSlots = MAX_FILES_PER_ORDER - files.length;
    if (accepted.length > remainingSlots) {
      rejected.push(`An order can contain up to ${MAX_FILES_PER_ORDER} files.`);
      accepted.splice(Math.max(remainingSlots, 0));
    }
    if (rejected.length) setFormError(rejected.slice(0, 3).join(" "));
    else setFormError("");
    if (!accepted.length) return;

    const mapped = accepted.map((file, idx) => ({
      id: file.name + "-" + file.size + "-" + Date.now() + "-" + idx,
      file,
      name: file.name,
      size: file.size,
      ext: getFileExtension(file.name),
      pageCount: null,
      pageCountStatus: "reading",
    }));

    setOrderConfirmation(null);
    setFiles((previous) => [...previous, ...mapped]);

    async function readPageCounts() {
      for (const item of mapped) {
        try {
          const pageCount = await countFilePages(item.file);
          setFiles((current) => current.map((file) => file.id === item.id
            ? { ...file, pageCount, pageCountStatus: "ready" }
            : file));
        } catch (error) {
          const pageCountStatus = error?.code === "PAGE_COUNT_UNSUPPORTED" ? "unsupported" : "error";
          setFiles((current) => current.map((file) => file.id === item.id
            ? { ...file, pageCountStatus }
            : file));
        }
      }
    }

    void readPageCounts();
  };
  const removeFile = (id) => {
    setOrderConfirmation(null);
    setFiles((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      if (!updated.some((f) => BINDABLE_EXTENSIONS.has(f.ext))) {
        setBinding("none");
      }
      return updated;
    });
  };

  const clearAllFiles = () => {
    setOrderConfirmation(null);
    setFiles([]);
    setBinding("none");
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    addFiles(e.dataTransfer.files);
  };

  const selectedColor =
    COLOR_OPTIONS.find((opt) => opt.id === colorMode) || COLOR_OPTIONS[0];
  const selectedBinding = hasBindableDoc
    ? BINDING_OPTIONS.find((opt) => opt.id === binding) || BINDING_OPTIONS[0]
    : BINDING_OPTIONS[0];

  const allPageCountsReady = files.length > 0 && files.every((file) => file.pageCountStatus === "ready");
  const isReadingPageCounts = files.some((file) => file.pageCountStatus === "reading");
  const totalPages = files.reduce((sum, file) => sum + (Number(file.pageCount) || 0), 0);
  const selectedPages = files.reduce((sum, file) => sum + getSelectedPageCount(file.pageCount, pageMode, pageFrom, pageTo), 0);
  const printCost = selectedPages * selectedColor.rate * copies;
  const bindingCost = selectedBinding.price * copies;
  const estimatedTotal = Math.round(printCost + bindingCost);

  const finishPendingPayment = async (pending, onPaymentResponse = () => {}) => {
    let checkout = pending;
    let paymentResponse = checkout.paymentResponse;
    if (!paymentResponse) {
      const latestOrder = await ShopApiClient.getCustomerOrderStatus(shop.shopSlug, checkout.order.id);
      if (String(latestOrder?.paymentStatus || "").toUpperCase() === "PAID") {
        return {
          ...checkout,
          order: {
            ...checkout.order,
            ...latestOrder,
            shopName: checkout.order.shopName || shop.shopName,
            files: checkout.order.files || [],
          },
          emailSent: undefined,
        };
      }
      paymentResponse = await openRazorpayCheckout({
        key: checkout.payment.keyId,
        orderId: checkout.payment.orderId,
        amount: checkout.payment.amount,
        currency: checkout.payment.currency,
        name: shop.shopName,
        description: "Print order payment",
        prefill: { name: checkout.order.customerName || customerName, email: checkout.order.customerEmail || customerEmail },
      });
      checkout = { ...checkout, paymentResponse };
      setPaidCheckout(checkout);
    }
    onPaymentResponse(paymentResponse);
    const verifiedOrder = await ShopApiClient.verifyCustomerOrderPayment(
      shop.shopSlug,
      checkout.order.id,
      paymentResponse
    );
    return {
      ...checkout,
      order: {
        ...checkout.order,
        ...verifiedOrder,
        shopName: checkout.order.shopName || shop.shopName,
        files: checkout.order.files || [],
      },
      emailSent: undefined,
    };
  };

  const handleProceed = async () => {
    setFormError("");

    if (!paidCheckout && !pendingPayment) {
      if (!shop?.isActive) {
        setFormError("This shop is not accepting online orders right now.");
        return;
      }
      if (files.length === 0) {
        setFormError("Please upload at least one file before continuing.");
        return;
      }
      if (!allPageCountsReady) {
        setFormError(isReadingPageCounts
          ? "Please wait while page counts are being read."
          : "Convert files with unreadable page counts to PDF, then upload them again.");
        return;
      }
      if (selectedPages < 1) {
        setFormError("Choose at least one printable page for this order.");
        return;
      }
      if (!customerName.trim()) {
        setFormError("Please enter your name so we can label your print order.");
        return;
      }
      if (liveUpdates && !isValidEmail(customerEmail)) {
        setFormError("Please enter a valid email address or turn off email updates.");
        return;
      }
      if (pageMode === "CUSTOM" && (!Number.isInteger(Number(pageFrom)) || !Number.isInteger(Number(pageTo)) || Number(pageFrom) < 1 || Number(pageTo) < Number(pageFrom))) {
        setFormError("Enter a valid starting and ending page number.");
        return;
      }
    }

    setIsSubmitting(true);
    let paymentResponseReceived = Boolean(pendingPayment?.paymentResponse);
    let pendingOrderCreated = Boolean(pendingPayment);
    try {
      const baseOrderPayload = {
        customerName: customerName.trim(),
        customerEmail: liveUpdates ? customerEmail.trim() : "",
        emailUpdatesEnabled: liveUpdates,
        paymentMethod,
        colorMode,
        paperSize,
        copies,
        duplex,
        binding: selectedBinding.id,
        pageSelection: { mode: pageMode, from: Number(pageFrom), to: Number(pageTo) },
      };
      let result;
      if (paidCheckout && !pendingPayment) {
        result = await ShopApiClient.createCustomerOrder(
          shop.shopSlug,
          { ...paidCheckout.orderPayload, paymentResponse: paidCheckout.paymentResponse, checkoutIntentId: paidCheckout.checkoutIntentId },
          paidCheckout.files
        );
      } else if (pendingPayment) {
        result = await finishPendingPayment(pendingPayment, () => { paymentResponseReceived = true; });
      } else {
        result = await ShopApiClient.createCustomerOrder(shop.shopSlug, baseOrderPayload, files.map((item) => item.file));
        if (result.payment && result.order?.id) {
          pendingOrderCreated = true;
          const pending = { ...result, kind: "pending", paymentResponse: null };
          setPaidCheckout(pending);
          result = await finishPendingPayment(pending, () => { paymentResponseReceived = true; });
        } else if (result.payment) {
          throw new Error("The order was not saved, so payment checkout was not opened. Please retry.");
        }
      }
      if (!result?.order) throw new Error("Your order could not be saved. Retry to finish the order.");
      setFiles([]);
      setBinding("none");
      setPaidCheckout(null);
      setOrderConfirmation(result);
      setTrackedOrder(result.order);
      toast.success("Order placed successfully.");
      setCustomerName("");
      setCustomerEmail("");
      setLiveUpdates(false);
    } catch (error) {
      if (error?.code === "SUBSCRIPTION_REQUIRED") {
        setFormError("This shop has reached its free order limit for today. You have not been charged.");
        setLimitRequestRequired(true);
        setRequestEmail(customerEmail.trim());
        return;
      }
      const message = error?.message || "Could not place your order. Please try again.";
      setFormError(message);
      if ((paidCheckout && !pendingPayment) || paymentResponseReceived) {
        toast.error("Payment may have completed. Retry confirmation; this will not start another payment.");
      } else if (pendingOrderCreated) {
        toast.error("Your order is saved. Continue checkout to finish payment.");
      } else {
        toast.error(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const sendLimitRequest = async () => {
    setFormError("");
    if (!customerName.trim()) {
      setFormError("Enter your name so the shop knows who sent the request.");
      return;
    }
    if (!requestEmail.trim() && !requestPhone.trim()) {
      setFormError("Add an email address or phone number so the shop can reply.");
      return;
    }
    if (requestEmail.trim() && !isValidEmail(requestEmail)) {
      setFormError("Enter a valid email address.");
      return;
    }

    setSendingLimitRequest(true);
    try {
      await ShopApiClient.createCustomerOrderRequest(shop.shopSlug, {
        customerName: customerName.trim(),
        customerEmail: requestEmail.trim(),
        customerPhone: requestPhone.trim(),
        message: requestMessage.trim(),
        fileCount: files.length,
        estimatedTotal,
      });
      setLimitRequestSent(true);
      toast.success("Your message was sent to the shop.");
    } catch (error) {
      setFormError(error?.message || "Could not send your message. Please try again.");
    } finally {
      setSendingLimitRequest(false);
    }
  };

  const startAnotherOrder = () => {
    setOrderConfirmation(null);
    setTrackedOrder(null);
    setPaidCheckout(null);
    setFormError("");
    setPaymentMethod("CASH");
    setColorMode("bw");
    setPaperSize("A4");
    setCopies(1);
    setDuplex(false);
    setBinding("none");
    setPageMode("ALL");
    setPageFrom("1");
    setPageTo("1");
    setLimitRequestRequired(false);
    setLimitRequestSent(false);
    setRequestEmail("");
    setRequestPhone("");
    setRequestMessage("I have a print job ready. Please contact me if you can help while orders are paused by the daily limit.");
  };

  if (shopLoading) {
    return <LoadingSkeleton variant="page" label="Loading shop" />;
  }
  if (!shop && shopLoadError) {
    return <main className="qp-page flex min-h-screen items-center justify-center p-6"><section className="qp-card w-full max-w-md rounded-2xl border p-6"><h1 className="text-xl font-extrabold">Shop details unavailable</h1><p role="alert" className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>{shopLoadError}</p><button type="button" onClick={() => setShopRetry((value) => value + 1)} className="qp-btn-primary mt-5 rounded-xl px-4 py-2.5 text-sm font-bold">Try again</button></section></main>;
  }
  if (!shop) return null;

  return (
    <div className="qp-page qp-customer-order min-h-screen flex flex-col">
      {/* Top Header */}
      <header
        className="sticky top-0 z-20 border-b backdrop-blur"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link to="/" aria-label="QuickPrint home" className="qp-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black shadow-xs">QP</Link>
            <span className="hidden h-8 w-px bg-[var(--border-subtle)] sm:block" aria-hidden="true" />
            <h1 className="truncate text-sm font-extrabold tracking-tight sm:text-lg">{formatDisplayName(shop.shopName)}</h1>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <Link to="/nearby-shops" className="hidden rounded-lg px-2.5 py-2 text-xs font-bold sm:inline-flex" style={{ color: "var(--text-secondary)" }}>Find shops</Link>
            <div
            className="inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold sm:px-3.5 sm:py-1.5 sm:text-sm"
            style={
              shop?.isActive
                ? {
                  backgroundColor: "var(--bg-accent-soft)",
                  borderColor: "var(--border-accent)",
                  color: "var(--text-accent)",
                }
                : {
                  backgroundColor: "var(--bg-danger-soft)",
                  borderColor: "var(--border-danger)",
                  color: "var(--text-danger)",
                }
            }
          >
            <span
              className={`qp-live-dot ${shop?.isActive ? "is-live" : "is-offline"}`}
              aria-hidden="true"
            />
            <span className="sm:hidden">{shop?.isActive ? "Open" : "Closed"}</span>
            <span className="hidden sm:inline">
              {shop?.isActive ? "Open for orders" : "Not accepting orders"}
            </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Responsive Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 lg:pb-10">
        <div className="mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight">
            Print with {formatDisplayName(shop?.shopName)}
          </h1>
          <p
            className="mt-1.5 text-sm sm:text-base max-w-2xl"
            style={{ color: "var(--text-secondary)" }}
          >
            Upload up to 10 files, choose print options, and place your order. Pay cash at the shop when you collect it.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" style={{ color: "var(--text-secondary)" }}>
            {shop?.ownerName && <span>Shopkeeper: <strong>{formatDisplayName(shop.ownerName)}</strong></span>}
            {shop?.address && <span>{formatDisplayName(shop.address)}</span>}
          </div>
          {!shop?.isActive && <p role="status" className="mt-4 rounded-xl border px-3.5 py-2.5 text-sm font-semibold" style={{ backgroundColor: "var(--bg-danger-soft)", color: "var(--text-danger)", borderColor: "var(--text-danger)" }}>This shop is temporarily not accepting new online orders.</p>}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column: Upload & File List */}
          <section className="lg:col-span-7 space-y-5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`qp-card group cursor-pointer rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center transition-all ${isDragging ? "scale-[1.01]" : ""
                }`}
              style={{
                borderColor: isDragging
                  ? "var(--border-accent)"
                  : "var(--border-strong)",
                backgroundColor: isDragging
                  ? "var(--bg-accent-soft)"
                  : "var(--bg-surface)",
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ORDER_FILE_ACCEPT}
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />

              <div
                className="mx-auto mb-3.5 h-12 w-12 sm:h-14 sm:w-14 rounded-2xl flex items-center justify-center transition-colors"
                style={{
                  backgroundColor: "var(--bg-accent-soft)",
                  color: "var(--text-accent)",
                }}
              >
                <svg
                  className="w-6 h-6 sm:w-7 sm:h-7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 16V4m0 0l-4 4m4-4l4 4M4 17v1a2 2 0 002 2h12a2 2 0 002-2v-1"
                  />
                </svg>
              </div>

              <p className="text-base sm:text-lg font-semibold">
                Tap to choose files{" "}
                <span
                  className="hidden sm:inline font-normal"
                  style={{ color: "var(--text-muted)" }}
                >
                  or drag &amp; drop here
                </span>
              </p>
              <p
                className="mt-1 text-xs sm:text-sm"
                style={{ color: "var(--text-muted)" }}
              >
                Upload PDF, Office, text, or common image files. PDF page counts are read automatically; other formats count as one print item. Each file must be 10 MB or smaller.
              </p>

              <div className="mt-4 flex flex-wrap justify-center gap-1.5 sm:gap-2">
                {["PDF", "DOC / DOCX", "PPT / PPTX", "XLS / XLSX", "ODT / ODP / ODS", "JPG / PNG / WEBP", "10 MB MAX PER FILE"].map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 rounded-md text-[11px] font-semibold"
                    style={{
                      backgroundColor: "var(--bg-surface-muted)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {files.length > 0 && (
              <div className="qp-card rounded-2xl border p-4 sm:p-5">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm sm:text-base font-bold">
                    Uploaded Files ({files.length})
                  </h2>
                  <button
                    type="button"
                    onClick={clearAllFiles}
                    className="text-xs font-semibold cursor-pointer"
                    style={{ color: "var(--text-danger)" }}
                  >
                    Clear all
                  </button>
                </div>

                <ul
                  className="divide-y"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {files.map((item) => (
                    <li
                      key={item.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="shrink-0 px-2 py-1.5 rounded-lg text-[11px] font-bold tracking-wide"
                          style={{
                            backgroundColor: "var(--bg-accent-soft)",
                            color: "var(--text-accent)",
                          }}
                        >
                          {item.ext}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold truncate">
                            {item.name}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                            <span>{formatFileSize(item.size)}</span>
                            {item.pageCountStatus === "reading" && <span role="status">Reading page count…</span>}
                            {item.pageCountStatus === "ready" && <span>{item.pageCount} {item.pageCount === 1 ? "page" : "pages"}</span>}
                            {item.pageCountStatus === "unsupported" && <span className="font-semibold" style={{ color: "var(--text-secondary-accent)" }}>Convert to PDF to count pages</span>}
                            {item.pageCountStatus === "error" && <span className="font-semibold" style={{ color: "var(--text-danger)" }}>Could not read pages; try a valid PDF</span>}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFile(item.id)}
                        aria-label={`Remove ${item.name}`}
                        className="shrink-0 h-8 w-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer"
                        style={{ color: "var(--text-muted)" }}
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Right Column: Print Preferences, Contact & Summary */}
          <aside className="qp-card lg:col-span-5 rounded-2xl border p-4 sm:p-6 space-y-6 lg:sticky lg:top-24">
            <h2 className="text-lg font-bold">Print Settings</h2>

            {/* Color Mode */}
            <div>
              <label
                className="block text-xs font-bold uppercase tracking-wider mb-2.5"
                style={{ color: "var(--text-muted)" }}
              >
                Print Category
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {COLOR_OPTIONS.map((opt) => {
                  const active = colorMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setColorMode(opt.id)}
                      className="text-left p-3.5 rounded-xl border transition-all cursor-pointer"
                      style={{
                        borderColor: active
                          ? "var(--border-accent)"
                          : "var(--border-subtle)",
                        backgroundColor: active
                          ? "var(--bg-accent-soft)"
                          : "var(--bg-surface)",
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">
                          {opt.label}
                        </span>
                        <span
                          className="text-xs font-bold"
                          style={{ color: "var(--text-accent)" }}
                        >
                          ₹{opt.rate}/pg
                        </span>
                      </div>
                      <p
                        className="text-xs mt-1"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paper Size */}
            <div>
              <label
                className="block text-xs font-bold uppercase tracking-wider mb-2.5"
                style={{ color: "var(--text-muted)" }}
              >
                Paper Size
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PAPER_SIZES.map((size) => {
                  const active = paperSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setPaperSize(size)}
                      className={`py-2.5 px-3 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${active ? "qp-btn-primary" : ""
                        }`}
                      style={
                        active
                          ? { borderColor: "var(--border-accent)" }
                          : {
                            borderColor: "var(--border-subtle)",
                            backgroundColor: "var(--bg-surface)",
                            color: "var(--text-secondary)",
                          }
                      }
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Binding Option */}
            {hasBindableDoc && (
              <div>
                <label
                  className="block text-xs font-bold uppercase tracking-wider mb-2.5"
                  style={{ color: "var(--text-muted)" }}
                >
                  Binding &amp; Finishing
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {BINDING_OPTIONS.map((opt) => {
                    const active = binding === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setBinding(opt.id)}
                        className="p-3 rounded-xl border text-left transition-all cursor-pointer"
                        style={{
                          borderColor: active
                            ? "var(--border-accent)"
                            : "var(--border-subtle)",
                          backgroundColor: active
                            ? "var(--bg-accent-soft)"
                            : "var(--bg-surface)",
                        }}
                      >
                        <div className="font-semibold text-xs sm:text-sm">
                          {opt.label}
                        </div>
                        <div
                          className="text-xs font-bold mt-0.5"
                          style={{ color: "var(--text-accent)" }}
                        >
                          {opt.price === 0 ? "Free" : `+₹${opt.price}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Copies & Duplex */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label
                  className="block text-xs font-bold uppercase tracking-wider mb-2"
                  style={{ color: "var(--text-muted)" }}
                >
                  Copies
                </label>
                <div
                  className="qp-muted-box inline-flex items-center rounded-xl border"
                >
                  <button
                    type="button"
                    onClick={() => setCopies((c) => Math.max(1, c - 1))}
                    className="h-10 w-11 text-lg font-bold rounded-l-xl cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-12 text-center text-sm font-bold">
                    {copies}
                  </span>
                  <button
                    type="button"
                    disabled={copies >= 99}
                    onClick={() => setCopies((c) => Math.min(99, c + 1))}
                    className="h-10 w-11 text-lg font-bold rounded-r-xl cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="pt-0 sm:pt-5">
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={duplex}
                    disabled={!capabilities.duplexAvailable}
                    onChange={(e) => setDuplex(e.target.checked)}
                    className="h-4 w-4 rounded"
                  />
                  <span
                    className="text-sm font-medium"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {capabilities.duplexAvailable ? "Both sides (Duplex)" : "Double-sided printing unavailable"}
                  </span>
                </label>
              </div>
            </div>

            <section className="space-y-3 rounded-xl border p-4" aria-labelledby="page-selection-title">
              <div>
                <h3 id="page-selection-title" className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Pages to print</h3>
                <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>Choose the page sides your printer should produce.</p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[{ id: "ALL", label: "All pages" }, { id: "ODD", label: "Odd pages" }, { id: "EVEN", label: "Even pages" }, { id: "CUSTOM", label: "Page range" }].map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={pageMode === option.id}
                    onClick={() => setPageMode(option.id)}
                    className="rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors"
                    style={{ borderColor: pageMode === option.id ? "var(--border-accent)" : "var(--border-subtle)", backgroundColor: pageMode === option.id ? "var(--bg-accent-soft)" : "var(--bg-surface)", color: pageMode === option.id ? "var(--text-accent)" : "var(--text-secondary)" }}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {pageMode === "CUSTOM" && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    From page
                    <input type="number" min="1" max={Math.max(1, ...files.map((file) => Number(file.pageCount) || 1))} value={pageFrom} onChange={(event) => setPageFrom(event.target.value)} className="qp-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm" />
                  </label>
                  <label className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    To page
                    <input type="number" min={pageFrom || 1} max={Math.max(1, ...files.map((file) => Number(file.pageCount) || 1))} value={pageTo} onChange={(event) => setPageTo(event.target.value)} className="qp-input mt-1.5 w-full rounded-xl border px-3 py-2.5 text-sm" />
                  </label>
                </div>
              )}
            </section>

            {/* Customer Details & Live Order Updates */}
            <div
              className="pt-4 border-t space-y-3.5"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                  Your Details &amp; Order Updates
                </h3>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                  Email updates are optional and only sent if you opt in below.
                </p>
              </div>

              <div>
                <label
                  htmlFor="customer-name"
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Full Name *
                </label>
                <input
                  id="customer-name"
                  type="text"
                  maxLength={120}
                  value={customerName}
                  onChange={(e) => {
                    setCustomerName(e.target.value);
                    if (formError) setFormError("");
                  }}
                  placeholder="e.g., Aarav Sharma"
                  className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all"
                />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer select-none pt-0.5">
                <input
                  type="checkbox"
                  checked={liveUpdates}
                  onChange={(e) => {
                    setLiveUpdates(e.target.checked);
                    if (!e.target.checked) setCustomerEmail("");
                  }}
                  className="mt-0.5 h-4 w-4 rounded"
                />
                <span className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  Email me the order receipt and status updates. If unchecked, no order emails will be sent.
                </span>
              </label>
              {liveUpdates && (
                <div>
                  <label
                    htmlFor="customer-email"
                    className="block text-xs font-semibold mb-1.5"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Email for order updates *
                  </label>
                  <input
                    id="customer-email"
                    type="email"
                    maxLength={180}
                    required
                    value={customerEmail}
                    onChange={(e) => {
                      setCustomerEmail(e.target.value);
                      if (formError) setFormError("");
                    }}
                    placeholder="you@example.com"
                    className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all"
                  />
                </div>
              )}
            </div>

            <section className="qp-card rounded-xl border p-4" aria-labelledby="payment-method-title">
              <h3 id="payment-method-title" className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>Payment method</h3>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-3" style={{ borderColor: paymentMethod === "CASH" ? "var(--border-accent)" : "var(--border-subtle)", backgroundColor: paymentMethod === "CASH" ? "var(--bg-accent-soft)" : "var(--bg-surface)" }}>
                  <input type="radio" name="payment-method" value="CASH" checked={paymentMethod === "CASH"} onChange={() => setPaymentMethod("CASH")} aria-label="Cash at pickup" className="mt-1 accent-[var(--bg-accent)]" />
                  <span><span className="block text-sm font-bold">Cash at pickup</span><span className="mt-0.5 block text-xs" style={{ color: "var(--text-secondary)" }}>Pay when you collect your printout.</span></span>
                </label>
                {shop.onlinePaymentsEnabled && <label className="flex cursor-pointer items-start gap-3 rounded-xl border p-3" style={{ borderColor: paymentMethod === "ONLINE" ? "var(--border-accent)" : "var(--border-subtle)", backgroundColor: paymentMethod === "ONLINE" ? "var(--bg-accent-soft)" : "var(--bg-surface)" }}>
                  <input type="radio" name="payment-method" value="ONLINE" checked={paymentMethod === "ONLINE"} onChange={() => setPaymentMethod("ONLINE")} aria-label="Pay online" className="mt-1 accent-[var(--bg-accent)]" />
                  <span><span className="block text-sm font-bold">Pay online</span><span className="mt-0.5 block text-xs" style={{ color: "var(--text-secondary)" }}>Secure checkout with Razorpay.</span></span>
                </label>}
              </div>
            </section>

            {/* Summary Box */}
            <div className="qp-muted-box rounded-xl border p-4 space-y-2">
              <div
                className="flex justify-between text-xs sm:text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                <span>Files &amp; Pages</span>
                <span className="font-semibold">
                  {files.length} {files.length === 1 ? "file" : "files"} •
                  {totalPages} pages · {selectedPages} selected
                </span>
              </div>
              <div
                className="flex justify-between text-xs sm:text-sm"
                style={{ color: "var(--text-secondary)" }}
              >
                <span>Format</span>
                <span className="font-semibold">
                  {selectedColor.label}, {paperSize}, {copies}x
                </span>
              </div>
              {hasBindableDoc && selectedBinding.price > 0 && (
                <div
                  className="flex justify-between text-xs sm:text-sm"
                  style={{ color: "var(--text-secondary)" }}
                >
                  <span>{selectedBinding.label}</span>
                  <span className="font-semibold">
                    ₹{selectedBinding.price} × {copies} = ₹{bindingCost}
                  </span>
                </div>
              )}
              <div
                className="pt-2 border-t flex items-baseline justify-between"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <span className="text-sm font-bold">Estimated Total</span>
                <span
                  className="text-xl sm:text-2xl font-extrabold"
                  style={{ color: "var(--text-accent)" }}
                >
                  ₹{estimatedTotal}
                </span>
              </div>
            </div>

            {formError && (
              <p
                role="alert"
                className="text-xs font-semibold rounded-xl px-3.5 py-2.5"
                style={{
                  backgroundColor: "var(--bg-danger-soft)",
                  color: "var(--text-danger)",
                }}
              >
                {formError}
              </p>
            )}

            {limitRequestRequired && !orderConfirmation && (
              <section className="rounded-xl border p-4" aria-labelledby="limit-request-title" style={{ borderColor: "var(--border-accent)", backgroundColor: "var(--bg-accent-soft)" }}>
                <h3 id="limit-request-title" className="text-sm font-extrabold">Message the shop owner</h3>
                {limitRequestSent ? (
                  <p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>Your request was sent. The shop can reply using the contact details you provided. No order was placed and no payment was taken.</p>
                ) : (
                  <>
                    <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>You can ask whether the shop can help. This sends a short message and your file count and estimate only; it does not upload files or take payment.</p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-semibold">Email for a reply
                        <input type="email" maxLength={180} value={requestEmail} onChange={(event) => setRequestEmail(event.target.value)} placeholder="you@example.com" className="qp-input mt-1 w-full rounded-xl border px-3 py-2.5 text-sm" />
                      </label>
                      <label className="text-xs font-semibold">Phone for a reply
                        <input type="tel" maxLength={40} value={requestPhone} onChange={(event) => setRequestPhone(event.target.value)} placeholder="+91 98765 43210" className="qp-input mt-1 w-full rounded-xl border px-3 py-2.5 text-sm" />
                      </label>
                    </div>
                    <label className="mt-3 block text-xs font-semibold">Message to the shop
                      <textarea rows={3} maxLength={500} value={requestMessage} onChange={(event) => setRequestMessage(event.target.value)} className="qp-input mt-1 w-full rounded-xl border px-3 py-2.5 text-sm" />
                    </label>
                    <button type="button" onClick={() => void sendLimitRequest()} disabled={sendingLimitRequest} aria-busy={sendingLimitRequest || undefined} className="qp-btn-primary mt-3 w-full rounded-xl px-4 py-2.5 text-sm font-bold disabled:opacity-50 sm:w-auto">
                      {sendingLimitRequest ? "Sending…" : "Send message to shop"}
                    </button>
                  </>
                )}
              </section>
            )}

            {paidCheckout && !pendingPayment && !orderConfirmation && (
              <p className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold" role="status" style={{ backgroundColor: "var(--bg-secondary-soft)", borderColor: "var(--border-secondary)", color: "var(--text-secondary-accent)" }}>
                Payment succeeded. If saving was interrupted, choose “Save paid order” to finish without paying again.
              </p>
            )}
            {pendingPayment && !orderConfirmation && (
              <p className="rounded-xl border px-3.5 py-2.5 text-xs font-semibold" role="status" style={{ backgroundColor: "var(--bg-secondary-soft)", borderColor: "var(--border-secondary)", color: "var(--text-secondary-accent)" }}>
                Your order and files are saved. Continue payment to finish. If payment already completed, retry will confirm that same payment without charging again.
              </p>
            )}

            {orderConfirmation && (
              <div
                className="space-y-3 border-t pt-4"
                role="status"
                aria-live="polite"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                <p
                  role="alert"
                  className="rounded-xl border px-3.5 py-2 text-xs font-bold"
                  style={{
                    backgroundColor: "var(--bg-danger-soft)",
                    color: "var(--text-danger)",
                    borderColor: "var(--text-danger)",
                  }}
                >
                  Do not refresh — live order updates appear here automatically.
                </p>

                <div className="flex items-start gap-3">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-extrabold"
                    style={{
                      backgroundColor: "var(--bg-accent)",
                      color: "var(--text-on-accent)",
                    }}
                  >
                    ✓
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-extrabold sm:text-lg">Order placed successfully</h3>
                    <p className="mt-0.5 text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
                      Show your pickup code at{" "}
                      <strong>{formatDisplayName(orderConfirmation.order?.shopName || shop.shopName)}</strong> when ready.
                    </p>
                  </div>
                </div>

                <div
                  className="grid gap-3 border-y py-3 sm:grid-cols-2"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <div>
                    <p className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                      Pickup code
                    </p>
                    <p className="mt-0.5 text-xl font-black tracking-widest sm:text-2xl">
                      {orderConfirmation.order?.pickupCode}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                      {orderConfirmation.order?.paymentMethod === "ONLINE"
                        ? "Paid online"
                        : "Amount due at pickup"}
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold sm:text-xl">
                      ₹{Number(orderConfirmation.order?.totalAmount || 0).toFixed(2)}
                    </p>
                  </div>
                </div>

                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  Payment:{" "}
                  <strong>
                    {orderConfirmation.order?.paymentMethod === "ONLINE" ? "Razorpay" : "Cash at shop"}
                  </strong>{" "}
                  ·{" "}
                  <strong>
                    {orderConfirmation.order?.files?.length || files.length}{" "}
                    {(orderConfirmation.order?.files?.length || files.length) === 1 ? "file" : "files"}
                  </strong>{" "}
                  · Order #{String(orderConfirmation.order?.id || "").slice(0, 8)}
                </p>

                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  <div>
                    <p className="text-[11px] font-semibold" style={{ color: "var(--text-muted)" }}>
                      Live order status
                    </p>
                    <span title={trackedStatusMeta.description} className="inline-flex rounded-full border px-2.5 py-1 text-sm font-extrabold" style={getOrderStatusStyle(trackedStatus)}>
                      {trackedStatusMeta.label}
                    </span>
                    <p className="mt-1 max-w-md text-xs" style={{ color: "var(--text-secondary)" }}>{trackedStatusMeta.description}</p>
                  </div>

                  {canCancelTrackedOrder && (
                      <button
                        type="button"
                        onClick={() => void cancelMyOrder()}
                        className="rounded-lg border px-3 py-1.5 text-xs font-bold"
                        style={{
                          borderColor: "var(--text-danger)",
                          color: "var(--text-danger)",
                        }}
                      >
                        Cancel before printing
                      </button>
                    )}
                </div>

                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  {orderConfirmation.emailUpdatesEnabled
                    ? orderConfirmation.emailSent === true
                      ? "Receipt and email updates are enabled for this order."
                      : orderConfirmation.emailSent === false
                        ? "Order saved, but the receipt email could not be sent. Please check with the shop if needed."
                        : "Email updates are enabled for this order."
                    : "No email updates requested."}
                </p>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={startAnotherOrder}
                    className="qp-btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-bold sm:w-auto"
                  >
                    Place another order
                  </button>
                </div>
              </div>
            )}

            {/* Desktop Primary CTA */}
            {!orderConfirmation && <button
              type="button"
              onClick={handleProceed}
              disabled={isSubmitting || (!pendingPayment && (files.length === 0 || !allPageCountsReady || !shop.isActive))}
              aria-busy={isSubmitting || undefined}
              className="qp-btn-primary w-full py-3.5 px-5 rounded-xl font-bold text-sm sm:text-base disabled:opacity-50 disabled:cursor-not-allowed shadow-sm transition-colors cursor-pointer"
            >
              {isSubmitting
                ? paidCheckout && !pendingPayment ? "Saving paid order…" : pendingPayment?.paymentResponse ? "Confirming payment…" : pendingPayment ? "Opening payment…" : paymentMethod === "ONLINE" ? "Preparing secure checkout…" : "Uploading files and placing order…"
                : pendingPayment
                  ? `${pendingPayment.paymentResponse ? "Confirm paid order" : "Continue payment"} · ₹${Number(pendingPayment.order?.totalAmount || 0).toFixed(2)}`
                : files.length === 0
                  ? "Upload a file to place an order"
                  : isReadingPageCounts
                    ? "Reading page counts…"
                    : !allPageCountsReady
                      ? "Convert files to PDF"
                      : (paidCheckout && !pendingPayment ? "Save paid order · ₹" : "Place order · estimated ₹") + estimatedTotal}
            </button>}
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
