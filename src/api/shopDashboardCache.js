const snapshots = new Map();
const listeners = new Set();
const queuedEvents = new Map();

export function getShopDashboardSnapshot(shopId) {
  return shopId ? snapshots.get(String(shopId)) || null : null;
}

export function subscribeShopDashboardSnapshot(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function saveShopDashboardSnapshot(shopId, dashboard) {
  if (!shopId || !dashboard?.shop || !Array.isArray(dashboard.orders)) return;
  const key = String(shopId);
  const queued = queuedEvents.get(key) || [];
  let snapshotOrders = dashboard.orders;
  if (queued.length) {
    const merged = new Map(snapshotOrders.map((order) => [order.id, order]));
    for (const eventOrder of queued) {
      merged.set(eventOrder.id, { ...(merged.get(eventOrder.id) || {}), ...eventOrder });
    }
    snapshotOrders = [...merged.values()].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    queuedEvents.delete(key);
  }
  const previous = snapshots.get(key);
  if (
    previous?.shop === dashboard.shop &&
    previous?.orders === snapshotOrders &&
    previous?.hasMoreOrders === Boolean(dashboard.hasMoreOrders)
  ) return;
  snapshots.set(key, {
    shop: dashboard.shop,
    orders: snapshotOrders,
    hasMoreOrders: Boolean(dashboard.hasMoreOrders),
  });
  listeners.forEach((listener) => listener());
}

export function mergeShopDashboardOrder(shopId, incomingOrder) {
  if (!shopId || !incomingOrder?.id) return;
  const key = String(shopId);
  const current = snapshots.get(key);
  if (!current) {
    const queued = queuedEvents.get(key) || [];
    const previous = queued.find((order) => order.id === incomingOrder.id);
    if (previous) Object.assign(previous, incomingOrder);
    else queued.push(incomingOrder);
    queuedEvents.set(key, queued);
    return;
  }
  const existing = current.orders.find((order) => order.id === incomingOrder.id);
  const mergedOrder = existing ? { ...existing, ...incomingOrder } : incomingOrder;
  const orders = existing
    ? current.orders.map((order) => order.id === incomingOrder.id ? mergedOrder : order)
    : [mergedOrder, ...current.orders];
  orders.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const isPaidOrCash = String(mergedOrder.paymentMethod || "").toUpperCase() === "CASH" || String(mergedOrder.paymentStatus || "").toUpperCase() === "PAID";
  const shop = existing || !isPaidOrCash
    ? current.shop
    : { ...current.shop, freeOrdersUsed: Math.min(Number(current.shop.freeOrderLimit || 5), Number(current.shop.freeOrdersUsed || 0) + 1) };
  saveShopDashboardSnapshot(shopId, { ...current, shop, orders });
}
