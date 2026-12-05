import axios from "axios";
import { parseAxiosResponse, normalizeAxiosError } from "../utils/apiErrorHandler";

const BASE_URL = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");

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
        const token = localStorage.getItem("qp_shop_token");
        if (token && !config.headers?.Authorization) {
          config.headers = {
            ...config.headers,
            Authorization: `Bearer ${token}`,
          };
        }
        const dashboardUnlock = sessionStorage.getItem("qp_dashboard_unlock");
        if (dashboardUnlock && !config.headers?.["X-Dashboard-Unlock"]) {
          config.headers = { ...config.headers, "X-Dashboard-Unlock": dashboardUnlock };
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
      (error) => Promise.reject(normalizeAxiosError(error))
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
    const { data } = await ShopApiClient.client.get("/shops/" + safeSlug);
    return data.shop;
  }

  static async getNearbyShops(latitude, longitude) {
    const { data } = await ShopApiClient.client.get("/shops/nearby", {
      params: { lat: latitude, lng: longitude },
    });
    return data;
  }

  static async createCustomerOrder(slug, order, files, onUploadProgress) {
    const safeSlug = encodeURIComponent(String(slug || "").trim());
    const formData = new FormData();
    formData.append("order", JSON.stringify(order));
    for (const file of files || []) formData.append("files", file, file.name);
    const { data } = await ShopApiClient.client.post(
      `/shops/${safeSlug}/orders`,
      formData,
      {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 180000,
        onUploadProgress,
      }
    );
    return data;
  }

  static async getCustomerOrderStatus(slug, orderId) {
    const { data } = await ShopApiClient.client.get(`/shops/${encodeURIComponent(slug)}/orders/${encodeURIComponent(orderId)}`);
    return data.order;
  }

  static async cancelCustomerOrder(slug, orderId) {
    const { data } = await ShopApiClient.client.patch(`/shops/${encodeURIComponent(slug)}/orders/${encodeURIComponent(orderId)}/cancel`);
    return data.order;
  }

  static async verifyCustomerOrderPayment(slug, orderId, paymentResponse) {
    const { data } = await ShopApiClient.client.post(`/shops/${encodeURIComponent(slug)}/orders/${encodeURIComponent(orderId)}/payment/verify`, paymentResponse);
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
    const { data } = await ShopApiClient.client.get("/shop/dashboard", { params: { offset } });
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

  static async markCashOrderPaid(orderId) {
    const { data } = await ShopApiClient.client.patch(
      `/shop/orders/${encodeURIComponent(orderId)}/cash-payment`
    );
    return data;
  }

  static async createSubscriptionCheckout(planType) {
    const { data } = await ShopApiClient.client.post("/shop/subscriptions/checkout", { planType });
    return data.checkout;
  }

  static async verifySubscriptionPayment(paymentData) {
    const { data } = await ShopApiClient.client.post("/shop/subscriptions/verify", paymentData);
    return data.subscription;
  }

  static async registerShop(payload) {
    const { data } = await ShopApiClient.client.post("/shop/register", payload);

    return data;
  }
}

export default ShopApiClient;



