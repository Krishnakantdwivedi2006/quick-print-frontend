import axios from "axios";
import { parseAxiosResponse, normalizeAxiosError } from "../utils/apiErrorHandler";

const BASE_URL = String(import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");
const REFRESH_TOKEN_KEY = "qp_shop_refresh_token";
let refreshInFlight = null;

export const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

class ShopApiClient {
  static client = axios.create({
    baseURL: BASE_URL || undefined,
    headers: {
      "Content-Type": "application/json",
    },
    timeout: 15000,
  });

  static {
    ShopApiClient.client.interceptors.request.use(
      (config) => {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const offlineError = new Error(
            "No internet connection. Check your Wi-Fi or mobile data and try again."
          );
          offlineError.code = "ERR_NO_INTERNET";
          offlineError.isOffline = true;
          return Promise.reject(normalizeAxiosError(offlineError));
        }

        const token = localStorage.getItem("qp_shop_token");
        if (token && !config.skipShopAuth && !config.headers?.Authorization) {
          config.headers = {
            ...config.headers,
            Authorization: `Bearer ${token}`,
          };
        }

        const dashboardUnlock = sessionStorage.getItem("qp_dashboard_unlock");
        if (dashboardUnlock && !config.headers?.["X-Dashboard-Unlock"]) {
          config.headers = {
            ...config.headers,
            "X-Dashboard-Unlock": dashboardUnlock,
          };
        }

        return config;
      },
      (error) => Promise.reject(normalizeAxiosError(error))
    );

    ShopApiClient.client.interceptors.response.use(
      (response) => {
        // Replace response.data with the validated/parsed JSON payload
        response.data = parseAxiosResponse(response, response.config?.url || "");
        return response;
      },
      async (error) => {
        const originalRequest = error?.config;
        const isRefreshRequest = String(originalRequest?.url || "").includes("/shop/auth/refresh");
        if (error?.response?.status === 401 && originalRequest && !originalRequest._shopRetried && !isRefreshRequest) {
          const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
          if (refreshToken) {
            originalRequest._shopRetried = true;
            try {
              if (!refreshInFlight) {
                refreshInFlight = ShopApiClient.client.post(
                  "/shop/auth/refresh",
                  { refreshToken },
                  { skipShopAuth: true }
                ).then(({ data }) => {
                  const accessToken = data?.accessToken || data?.token;
                  if (!accessToken || !data?.refreshToken) throw new Error("The session refresh response was incomplete.");
                  localStorage.setItem("qp_shop_token", accessToken);
                  localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken);
                  window.dispatchEvent(new Event("qp:auth-updated"));
                  return accessToken;
                }).finally(() => { refreshInFlight = null; });
              }
              const accessToken = await refreshInFlight;
              originalRequest.headers = { ...originalRequest.headers, Authorization: `Bearer ${accessToken}` };
              return ShopApiClient.client(originalRequest);
            } catch (refreshError) {
              localStorage.removeItem("qp_shop_token");
              localStorage.removeItem(REFRESH_TOKEN_KEY);
              window.dispatchEvent(new Event("qp:auth-updated"));
              return Promise.reject(normalizeAxiosError(refreshError));
            }
          }
        }
        const isOffline =
          error?.isOffline ||
          error?.code === "ERR_NO_INTERNET" ||
          (typeof navigator !== "undefined" && !navigator.onLine);

        if (isOffline) {
          error.isOffline = true;
          error.userMessage =
            "No internet connection. Check your Wi-Fi or mobile data and try again.";
        } else if (!error?.response) {
          error.isOffline = false;
          error.userMessage =
            "Cannot reach the server. Check if the backend is running and reachable.";
        }

        return Promise.reject(normalizeAxiosError(error));
      }
    );
  }

  static async verifyGoogleAccount(idToken) {
    const { data } = await ShopApiClient.client.post("/shop/auth/google", {
      provider: "google",
      idToken,
    });
    return data;
  }

  static async verifyFacebookAccount(accessToken) {
    const { data } = await ShopApiClient.client.post("/shop/auth/facebook", {
      provider: "facebook",
      accessToken,
    });
    return data;
  }

  static async sendOtp({ email, humanVerified }) {
    const { data } = await ShopApiClient.client.post("/shop/auth/send-otp", {
      email,
      human_verified: Boolean(humanVerified),
    });
    return data;
  }

  static async verifyOtp({ email, otp, humanVerified = true }) {
    const { data } = await ShopApiClient.client.post("/shop/auth/verify-otp", {
      email,
      otp,
      human_verified: Boolean(humanVerified),
    });
    return data;
  }

  static async getPublicShopBySlug(slug) {
    const safeSlug = encodeURIComponent(String(slug || "").trim());
    const { data } = await ShopApiClient.client.get("/shop/" + safeSlug);
    return data.shop;
  }

  static async getNearbyShops(latitude, longitude) {
    console.log(latitude, longitude)
    const { data } = await ShopApiClient.client.get("/shop/nearby", {
      params: { lat: latitude, lng: longitude },
    });
    console.log(data)
    return data;
  }

  static async createCustomerOrder(slug, order, files, onUploadProgress) {
    const safeSlug = encodeURIComponent(String(slug || "").trim());
    const formData = new FormData();
    formData.append("order", JSON.stringify(order));
    for (const file of files || []) formData.append("files", file, file.name);
    const { data } = await ShopApiClient.client.post(
      `/shop/${safeSlug}/orders`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 180000,
        onUploadProgress,
      }
    );
    return data;
  }

  static async createCustomerOrderRequest(slug, request) {
    const safeSlug = encodeURIComponent(String(slug || "").trim());
    const { data } = await ShopApiClient.client.post(`/shop/${safeSlug}/order-requests`, request);
    return data;
  }

  static async submitInquiry(inquiry) {
    const { data } = await ShopApiClient.client.post("/inquiries", inquiry);
    return data;
  }

  static async getCustomerOrderStatus(slug, orderId) {
    const { data } = await ShopApiClient.client.get(`/shop/${encodeURIComponent(slug)}/orders/${encodeURIComponent(orderId)}`);
    return data.order;
  }

  static async cancelCustomerOrder(slug, orderId) {
    const { data } = await ShopApiClient.client.patch(`/shop/${encodeURIComponent(slug)}/orders/${encodeURIComponent(orderId)}/cancel`);
    return data.order;
  }

  static async verifyCustomerOrderPayment(slug, orderId, paymentResponse) {
    const { data } = await ShopApiClient.client.post(`/shop/${encodeURIComponent(slug)}/orders/${encodeURIComponent(orderId)}/payment/verify`, paymentResponse);
    return data.order;
  }

  static async getShopDetails() {
    const { data } = await ShopApiClient.client.get("/shop/settings/shop");
    return data.shop;
  }

  static async updateShopName(shopName) {
    const { data } = await ShopApiClient.client.patch("/shop/settings/shop-name", { shopName });
    return data;
  }

  static async updateShopLocation(latitude, longitude) {
    const { data } = await ShopApiClient.client.patch("/shop/settings/shop-location", { latitude, longitude });
    return data.shop;
  }

  static async requestShopAccountDeletionOtp() {
    const { data } = await ShopApiClient.client.post("/shop/account/deletion-otp");
    return data;
  }

  static async confirmShopAccountDeletion(otp) {
    const { data } = await ShopApiClient.client.post("/shop/account/deletion/confirm", { otp });
    return data;
  }

  static async removeShopBankAccount() {
    const { data } = await ShopApiClient.client.delete("/shop/settings/payment-account/bank");
    return data;
  }

  static async getShopPricing() {
    const { data } = await ShopApiClient.client.get("/shop/settings/pricing");
    return data.settings;
  }

  static async updateShopPricing(settings) {
    const { data } = await ShopApiClient.client.patch("/shop/settings/pricing", settings);
    return data.settings;
  }

  static async getShopPaymentAccount() {
    const { data } = await ShopApiClient.client.get("/shop/settings/payment-account");
    return data.account;
  }

  static async updateShopPaymentAccount(account) {
    const { data } = await ShopApiClient.client.patch(
      "/shop/settings/payment-account",
      account
    );
    return data.account;
  }

  static async getShopDashboard(offset = 0) {
    const response = await ShopApiClient.client.get("/shop/dashboard", { params: { offset } });
    console.log("Shop dashboard response:", response);
    return response.data;
  }

  static async getShopOrderRequests() {
    const { data } = await ShopApiClient.client.get("/shop/order-requests");
    return data;
  }

  static async updateShopOrderRequestStatus(requestId, status) {
    const { data } = await ShopApiClient.client.patch(
      `/shop/order-requests/${encodeURIComponent(requestId)}`,
      { status }
    );
    return data.request;
  }

  static async getShopNotifications() {
    const { data } = await ShopApiClient.client.get("/shop/notifications");
    return data;
  }

  static async markShopNotificationRead(notificationId) {
    const { data } = await ShopApiClient.client.patch(
      `/shop/notifications/${encodeURIComponent(notificationId)}/read`
    );
    return data.notification;
  }

  static async markAllShopNotificationsRead() {
    const { data } = await ShopApiClient.client.patch("/shop/notifications/read-all");
    return data;
  }

  static async getDashboardLockStatus() {
    const { data } = await ShopApiClient.client.get("/shop/dashboard-lock/status");
    return data;
  }

  static async setDashboardPasscode(passcode, currentPasscode = "") {
    const { data } = await ShopApiClient.client.post("/shop/dashboard-lock/passcode", { passcode, currentPasscode });
    return data;
  }

  static async unlockDashboard(passcode) {
    const { data } = await ShopApiClient.client.post("/shop/dashboard-lock/unlock", { passcode });
    return data;
  }

  static async lockDashboard() {
    const { data } = await ShopApiClient.client.post("/shop/dashboard-lock");
    return data;
  }

  static async updateShopDashboardSettings(settings) {
    const { data } = await ShopApiClient.client.patch(
      "/shop/dashboard/settings",
      settings
    );
    return data;
  }

  static async updateShopOrderStatus(orderId, status) {
    const { data } = await ShopApiClient.client.patch(
      `/shop/orders/${encodeURIComponent(orderId)}/status`,
      { status }
    );
    return data;
  }

  static async archiveCancelledShopOrder(orderId) {
    const { data } = await ShopApiClient.client.delete(`/shop/orders/${encodeURIComponent(orderId)}`);
    return data;
  }

  static async markCashOrderPaid(orderId) {
    const { data } = await ShopApiClient.client.patch(
      `/shop/orders/${encodeURIComponent(orderId)}/cash-payment`
    );
    return data;
  }

  static async getSubscriptionOverview(shopSlug) {
    const safeSlug = encodeURIComponent(String(shopSlug || "").trim());
    const { data } = await ShopApiClient.client.get(`/shop/${safeSlug}/subscriptions`);
    return data;
  }

  static async createSubscriptionCheckout(planType, shopSlug) {
    const safeSlug = encodeURIComponent(String(shopSlug || "").trim());
    const { data } = await ShopApiClient.client.post(
      `/shop/${safeSlug}/subscriptions/checkout`,
      { planType }
    );
    return data.checkout;
  }

  static async verifySubscriptionPayment(paymentData, shopSlug) {
    const safeSlug = encodeURIComponent(String(shopSlug || "").trim());
    const { data } = await ShopApiClient.client.post(
      `/shop/${safeSlug}/subscriptions/verify`,
      paymentData
    );
    return data.subscription;
  }

  static async registerShop(payload) {
    const { data } = await ShopApiClient.client.post("/shop/register", payload);

    return data;
  }

}

export default ShopApiClient;



