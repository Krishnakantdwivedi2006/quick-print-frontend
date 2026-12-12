import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const TOKEN_KEY = "qp_shop_token";
const REFRESH_TOKEN_KEY = "qp_shop_refresh_token";
const AuthContext = createContext(null);

function removeStoredSession() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem("qp_active_shop");
    sessionStorage.removeItem("qp_shop_auth");
  } catch {
    // Continue in memory when browser storage is unavailable.
  }
}

function decodeToken(token, allowExpired = false) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) return null;

    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));

    if (!claims?.email || !Number.isFinite(claims.exp) || (!allowExpired && claims.exp * 1000 <= Date.now())) {
      return null;
    }
    return claims;
  } catch {
    return null;
  }
}

function readSession() {
  let token;
  let hasRefreshToken = false;
  try {
    token = localStorage.getItem(TOKEN_KEY);
    hasRefreshToken = Boolean(localStorage.getItem(REFRESH_TOKEN_KEY));
  } catch {
    return null;
  }

  if (!token) return null;
  const claims = decodeToken(token, hasRefreshToken);
  if (!claims) {
    removeStoredSession();
    return null;
  }

  // Older shop tokens may not have tokenUse, but do include shopId.
  const isAuthenticated = claims.tokenUse === "shop_access" || (!claims.tokenUse && Boolean(claims.shopId));
  return {
    token,
    claims,
    isAuthenticated,
    user: {
      email: claims.email,
      name: claims.name || claims.ownerName || "",
      initials: claims.initials || "",
      shopId: claims.shopId || null,
      shopSlug: claims.shopSlug || "",
      shopName: claims.shopName || "",
      tokenUse: claims.tokenUse || "shop_access",
    },
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);

  const setToken = useCallback((token, refreshToken = null) => {
    const claims = decodeToken(token, Boolean(refreshToken));
    if (!claims) {
      removeStoredSession();
      setSession(null);
      return false;
    }

    try {
      localStorage.setItem(TOKEN_KEY, token);
      if (refreshToken && claims.tokenUse === "shop_access") {
        localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
      } else {
        localStorage.removeItem(REFRESH_TOKEN_KEY);
      }
    } catch {
      setSession(null);
      return false;
    }
    const nextSession = readSession();
    setSession(nextSession);
    if (!nextSession?.isAuthenticated) sessionStorage.removeItem("qp_shop_auth");
    return true;
  }, []);

  const clearToken = useCallback(() => {
    removeStoredSession();
    setSession(null);
  }, []);

  useEffect(() => {
    const syncSession = (event) => {
      if (event.key === TOKEN_KEY) setSession(readSession());
    };
    window.addEventListener("storage", syncSession);
    const syncRefresh = () => setSession(readSession());
    window.addEventListener("qp:auth-updated", syncRefresh);
    return () => {
      window.removeEventListener("storage", syncSession);
      window.removeEventListener("qp:auth-updated", syncRefresh);
    };
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem(REFRESH_TOKEN_KEY)) return undefined;
    } catch {
      return undefined;
    }
    const expiresAt = session?.claims?.exp;
    if (!expiresAt) return undefined;
    const timeout = window.setTimeout(
      clearToken,
      Math.max(0, expiresAt * 1000 - Date.now())
    );
    return () => window.clearTimeout(timeout);
  }, [session, clearToken]);

  const value = useMemo(() => ({
    token: session?.token || null,
    claims: session?.claims || null,
    user: session?.user || null,
    isAuthenticated: Boolean(session?.isAuthenticated),
    isSetupVerified: session?.claims?.tokenUse === "shop_setup",
    setToken,
    clearToken,
  }), [session, setToken, clearToken]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useShopAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useShopAuth must be used inside AuthProvider.");
  return context;
}
