import ShopApiClient from "./shopAPI";
import { reportApiError } from "../utils/apiErrorHandler";

class ShopAPIService {

  static async signInWithGoogle({
    idToken,
    onNewShop,
    onAuthenticated,
    setStatusBanner,
    setFieldError,
  }) {
    try {
      const data = await ShopApiClient.verifyGoogleAccount(idToken);


      if (data?.isNewShop) {
        const profile = data.profile || data.googleProfile || data.socialProfile || {};
        onNewShop?.({
          provider: "google",
          setupToken: data.token,
          avatarUrl: profile.avatarUrl || null,
          ownerEmail: profile.email || profile.ownerEmail || "",
          ownerName: profile.name || profile.ownerName || "",
        });
        return { ok: true, data };
      }

      onAuthenticated?.(data, data.shop?.owner_email || data.profile?.email || "");
      return { ok: true, data };
    } catch (error) {
      reportApiError(error, {
        setStatusBanner,
        setFieldError,
        fallbackMessage: "Could not sign in with Google.",
      });
      return { ok: false };
    }
  }

  static async signInWithFacebook({
    accessToken,
    onNewShop,
    onAuthenticated,
    setStatusBanner,
    setFieldError,
  }) {
    try {
      const data = await ShopApiClient.verifyFacebookAccount(accessToken);
      if (data?.isNewShop) {
        const profile = data.profile || data.socialProfile || data.googleProfile || {};
        onNewShop?.({
          provider: "facebook",
          setupToken: data.token,
          avatarUrl: profile.avatarUrl || null,
          ownerEmail: profile.email || profile.ownerEmail || "",
          ownerName: profile.name || profile.ownerName || "",
        });
        return { ok: true, data };
      }

      onAuthenticated?.(data, data.shop?.owner_email || data.profile?.email || "");
      return { ok: true, data };
    } catch (error) {
      reportApiError(error, {
        setStatusBanner,
        setFieldError,
        fallbackMessage: "Could not sign in with Facebook.",
      });
      return { ok: false };
    }
  }

  static async sendOtp({
    email,
    humanVerified,
    setStatusBanner,
    setFieldError,
  }) {
    try {
      await ShopApiClient.sendOtp({ email, humanVerified });
      return { ok: true };
    } catch (error) {
      reportApiError(error, {
        setStatusBanner,
        setFieldError,
        fallbackMessage: "Failed to send the verification code.",
      });
      return { ok: false };
    }
  }

  static async verifyOtp({
    email,
    otp,
    humanVerified = false,
    onNewShop,
    onAuthenticated,
    setStatusBanner,
    setFieldError,
  }) {
    try {
      const data = await ShopApiClient.verifyOtp({ email, otp, humanVerified });
      if (data?.isNewShop) {
        onNewShop?.({
          provider: "email",
          setupToken: data.token,
          ownerEmail: data.profile?.email || email,
          ownerName: data.profile?.name || "",
        });
        return { ok: true, data };
      }

      onAuthenticated?.(data, data.shop?.owner_email || data.profile?.email || email);
      return { ok: true, data };
    } catch (error) {
      reportApiError(error, {
        setStatusBanner,
        setFieldError,
        fallbackMessage: "Invalid verification code.",
      });
      return { ok: false };
    }
  }

  static async registerNewShop({
    payload,
    fallbackShopName,
    ownerEmail,
    onAuthenticated,
    setStatusBanner,
    setFieldError,
  }) {
    try {
      const data = await ShopApiClient.registerShop(payload);
      onAuthenticated?.(
        {
          ...data,
          token: data.accessToken || data.token,
          shop: {
            ...data.shop,
            shop_name: data.shop?.shop_name || data.shop?.name || fallbackShopName,
          },
        },
        ownerEmail
      );
      return { ok: true, data };
    } catch (error) {
      reportApiError(error, {
        setStatusBanner,
        setFieldError,
        fallbackMessage: "Shop registration failed.",
      });
      return { ok: false };
    }
  }

}

export default ShopAPIService;
