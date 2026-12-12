export const ORDER_STATUS_META = {
  PENDING_PAYMENT: {
    customer: "Awaiting Payment",
    shop: "Unpaid",
    tone: "yellow",
    description: "Complete payment to send the order to the print shop.",
  },
  ORDER_PLACED: {
    customer: "Order Placed",
    shop: "New Order",
    tone: "yellow",
    description: "Your files are received and waiting for the shop to start printing.",
  },
  ACCEPTED: {
    customer: "Accepted by Shop",
    shop: "Accepted",
    tone: "green",
    description: "The shop confirmed your order and added it to the queue.",
  },
  PRINTING: {
    customer: "Printing Now",
    shop: "Printing",
    tone: "yellow",
    description: "Your documents are currently being printed.",
  },
  FINISHING: {
    customer: "Binding & Finishing",
    shop: "Finishing",
    tone: "yellow",
    description: "Optional spiral binding, lamination, or cutting is in progress.",
  },
  READY_FOR_PICKUP: {
    customer: "Ready for Pickup",
    shop: "Ready",
    tone: "green",
    description: "Printing is done. Head to the counter to collect your copies.",
  },
  OUT_FOR_DELIVERY: {
    customer: "Out for Delivery",
    shop: "Dispatched",
    tone: "green",
    description: "The order is with the local courier or delivery person.",
  },
  COMPLETED: {
    customer: "Picked Up (or Delivered)",
    shop: "Completed",
    tone: "green",
    description: "The order was handed over and closed.",
  },
  ON_HOLD: {
    customer: "Action Required",
    shop: "On Hold",
    tone: "yellow",
    description: "A corrupt or password-protected PDF, or unclear instructions, need customer attention.",
  },
  CANCELLED_BY_USER: {
    customer: "Cancelled",
    shop: "Cancelled (User)",
    tone: "red",
    description: "The customer cancelled before printing started.",
  },
  REJECTED_BY_SHOP: {
    customer: "Declined by Shop",
    shop: "Rejected",
    tone: "red",
    description: "The shop cannot fulfill the order, for example because paper is out of stock or the shop is closing.",
  },
  FAILED: {
    customer: "Print Failed",
    shop: "Failed",
    tone: "red",
    description: "A printer or payment failure needs a retry or refund decision.",
  },
  REFUNDED: {
    customer: "Refunded",
    shop: "Refunded",
    tone: "red",
    description: "Money was returned after the order was cancelled or rejected.",
  },
};

const KNOWN_STATUSES = new Set(Object.keys(ORDER_STATUS_META));
const CANCELLED_STATUSES = new Set([
  "CANCELLED_BY_USER",
  "REJECTED_BY_SHOP",
  "FAILED",
  "REFUNDED",
]);
const LEGACY_STATUS = {
  WAITING_PAYMENT: "PENDING_PAYMENT",
  PENDING: "ORDER_PLACED",
  QUEUED: "ORDER_PLACED",
  NEW: "ORDER_PLACED",
  RECEIVED: "ORDER_PLACED",
  PRINTED: "READY_FOR_PICKUP",
  READY: "READY_FOR_PICKUP",
  AUTO_PRINTED: "READY_FOR_PICKUP",
  PICKED_UP: "COMPLETED",
  CANCELLED: "CANCELLED_BY_USER",
  CANCELED: "CANCELLED_BY_USER",
};

export function normalizeOrderStatus(orderOrStatus) {
  const order = typeof orderOrStatus === "object" && orderOrStatus !== null
    ? orderOrStatus
    : { orderStatus: orderOrStatus };
  const rawStatus = String(order.orderStatus ?? order.order_status ?? "").trim().toUpperCase();
  const paymentStatus = String(order.paymentStatus ?? order.payment_status ?? "").trim().toUpperCase();
  const paymentMethod = String(order.paymentMethod ?? order.payment_method ?? "").trim().toUpperCase();

  if ((rawStatus === "PENDING" || rawStatus === "WAITING_PAYMENT")
    && paymentMethod === "ONLINE" && paymentStatus !== "PAID") {
    return "PENDING_PAYMENT";
  }
  if (KNOWN_STATUSES.has(rawStatus)) return rawStatus;
  return LEGACY_STATUS[rawStatus] || (paymentStatus === "PENDING" && paymentMethod === "ONLINE"
    ? "PENDING_PAYMENT"
    : "ORDER_PLACED");
}

export function getOrderStatusMeta(orderOrStatus, audience = "customer") {
  const status = normalizeOrderStatus(orderOrStatus);
  return { status, ...(ORDER_STATUS_META[status] || ORDER_STATUS_META.ORDER_PLACED), label: ORDER_STATUS_META[status]?.[audience] || ORDER_STATUS_META.ORDER_PLACED[audience] };
}

export function isCancelledOrder(orderOrStatus) {
  return CANCELLED_STATUSES.has(normalizeOrderStatus(orderOrStatus));
}

export function getOrderStatusStyle(orderOrStatus) {
  const { tone } = getOrderStatusMeta(orderOrStatus);
  if (tone === "red") {
    return { backgroundColor: "var(--bg-danger-soft)", color: "var(--text-danger)", borderColor: "var(--text-danger)" };
  }
  if (tone === "green") {
    return { backgroundColor: "var(--bg-accent-soft)", color: "var(--text-accent)", borderColor: "var(--border-accent)" };
  }
  return { backgroundColor: "var(--bg-warning-soft)", color: "var(--text-warning)", borderColor: "var(--border-warning)" };
}
