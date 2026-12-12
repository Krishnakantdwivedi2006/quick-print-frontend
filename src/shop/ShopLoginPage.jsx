import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { GoogleIcon, FacebookIcon } from "../styles/icons";
import ShopAPIService from "../api/shopAPISevice";
import { useShopAuth } from "../context/authContext.jsx";
import CustomHeader from "../styles/CustomHeader.jsx";

const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
const facebookAppId = import.meta.env.VITE_FACEBOOK_APP_ID || "";
const facebookGraphVersion = import.meta.env.VITE_FACEBOOK_GRAPH_VERSION || "v27.0";
const COOLDOWN_SECONDS = 30;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SDK_CACHE_COOKIE = "qp_sdk_ready_v1";

const styles = {
  page: {
    backgroundColor: "var(--bg-page, #f6f8f7)",
    color: "var(--text-primary, #0f172a)",
  },
  card: {
    backgroundColor: "var(--bg-surface, #ffffff)",
    borderColor: "var(--border-subtle, #dde5e0)",
  },
  mutedBtn: {
    backgroundColor: "var(--bg-surface-muted, #eef3f0)",
    borderColor: "var(--border-subtle, #dde5e0)",
    color: "var(--text-primary, #0f172a)",
  },
  secondarySoft: {
    backgroundColor: "var(--bg-secondary-soft, #fff3e6)",
    borderColor: "var(--border-secondary, #f28c28)",
    color: "var(--text-secondary-accent, #c96a0e)",
  },
  accentSoft: {
    backgroundColor: "var(--bg-accent-soft, #e6f3ee)",
    borderColor: "var(--border-accent, #0f5c45)",
    color: "var(--text-accent, #0f5c45)",
  },
  dangerSoft: {
    backgroundColor: "var(--bg-danger-soft, #fff1f2)",
    borderColor: "var(--text-danger, #e11d48)",
    color: "var(--text-danger, #e11d48)",
  },
  portalBadge: (
    <span
      className="hidden rounded-full border px-3 py-1 text-xs font-bold sm:inline-block"
      style={{
        backgroundColor: "var(--bg-accent-soft, #e6f3ee)",
        borderColor: "var(--border-accent, #0f5c45)",
        color: "var(--text-accent, #0f5c45)",
      }}
    >
      Shop Owner Portal
    </span>
  ),
};

const FEATURE_SLIDES = [
  {
    badge: "What We Provide",
    title: "Zero-Queue Digital Print Counter",
    description:
      "Customers upload PDFs, docs, or images and set copies, color, and binding before arriving at your counter.",
    stepLabel: "01 · Customer Upload",
    highlights: [
      "Custom per-page B&W, color & binding rates",
      "Instant page count & bill estimate",
      "Direct file preview ready for printing",
    ],
  },
  {
    badge: "How It Works",
    title: "Receive, Print & Hand Over Fast",
    description:
      "Orders appear live on your dashboard with exact print specs and a pickup code—no WhatsApp file hunting.",
    stepLabel: "02 · Counter Workflow",
    highlights: [
      "Real-time queue sorted by pickup code",
      "One-tap status updates: Printing → Ready",
      "Fewer counter queues & faster handoffs",
    ],
  },
  {
    badge: "Shop Control",
    title: "Manage Rates & Counter Status",
    description:
      "Update print pricing anytime, pause incoming jobs during rush hours, and track daily print volume.",
    stepLabel: "03 · Shop Management",
    highlights: [
      "Instant pricing updates across your shop link",
      "Works on desktop counters & mobile phones",
      "Built for Light & Dark theme modes",
    ],
  },
];

// Module-level flags so scripts & SDK initialization happen once per app session
let googleScriptPromise = null;
let googleInitialized = false;
let facebookScriptPromise = null;
let facebookInitialized = false;

function readSdkCookie() {
  try {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${SDK_CACHE_COOKIE}=`));
    if (!match) return {};
    return JSON.parse(decodeURIComponent(match.split("=")[1] || "{}"));
  } catch {
    return {};
  }
}

function writeSdkCookie(patch) {
  try {
    const next = { ...readSdkCookie(), ...patch };
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${SDK_CACHE_COOKIE}=${encodeURIComponent(JSON.stringify(next))}; path=/; max-age=86400; SameSite=Lax${secure}`;
  } catch {
    /* Cookies optional */
  }
}

function loadScriptOnce(id, src, promiseRefSetter, promiseRefGetter) {
  const existingPromise = promiseRefGetter();
  if (existingPromise) return existingPromise;

  const promise = new Promise((resolve, reject) => {
    const existingEl = document.getElementById(id);
    if (existingEl?.dataset.loaded === "true") {
      resolve();
      return;
    }

    const script = existingEl || document.createElement("script");
    script.id = id;
    script.src = src;
    script.async = true;
    script.defer = true;

    const onLoad = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    const onError = () => reject(new Error(`Failed to load script: ${src}`));

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener("error", onError, { once: true });

    if (!existingEl) {
      document.body.appendChild(script);
    }
  }).catch((err) => {
    promiseRefSetter(null);
    throw err;
  });

  promiseRefSetter(promise);
  return promise;
}

const FeatureSlider = memo(function FeatureSlider() {
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return undefined;
    const interval = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % FEATURE_SLIDES.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [isPaused]);

  const currentSlide = FEATURE_SLIDES[activeSlide] || FEATURE_SLIDES[0];

  return (
    <aside
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      aria-label="Platform overview and workflow"
      className="qp-login-slider relative flex-col justify-between overflow-hidden p-8 xl:p-10"
      style={{
        backgroundColor: "var(--bg-accent, #0f5c45)",
        color: "#ffffff",
      }}
    >
      <div className="relative z-10 flex items-center justify-between">
        <span
          className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider"
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.16)",
            color: "#ffffff",
          }}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: "var(--bg-secondary, #f28c28)" }}
          />
          {currentSlide.badge}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() =>
              setActiveSlide((prev) => (prev - 1 + FEATURE_SLIDES.length) % FEATURE_SLIDES.length)
            }
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-base font-bold text-white transition-colors hover:bg-white/20"
            style={{ backgroundColor: "rgba(255, 255, 255, 0.12)" }}
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => setActiveSlide((prev) => (prev + 1) % FEATURE_SLIDES.length)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-base font-bold text-white transition-colors hover:bg-white/20"
            style={{ backgroundColor: "rgba(255, 255, 255, 0.12)" }}
          >
            ›
          </button>
        </div>
      </div>

      <div className="relative z-10 my-6">
        <div
          className="rounded-2xl border p-5 shadow-lg"
          style={{
            backgroundColor: "var(--bg-surface, #ffffff)",
            borderColor: "var(--border-subtle, #dde5e0)",
            color: "var(--text-primary, #0f172a)",
          }}
        >
          <div
            className="mb-4 flex items-center justify-between border-b pb-3"
            style={{ borderColor: "var(--border-subtle, #dde5e0)" }}
          >
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </div>
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-extrabold"
              style={styles.secondarySoft}
            >
              {currentSlide.stepLabel}
            </span>
          </div>

          {activeSlide === 0 && (
            <div className="space-y-3">
              <div
                className="flex items-center justify-between rounded-xl border p-3"
                style={styles.mutedBtn}
              >
                <div>
                  <p className="text-xs font-extrabold">Final_Thesis_Report.pdf</p>
                  <p className="text-[11px]" style={{ color: "var(--text-muted, #64748b)" }}>
                    42 pages · B&amp;W Double-Sided · Spiral Bind
                  </p>
                </div>
                <span className="rounded-lg px-2.5 py-1 text-xs font-extrabold" style={styles.accentSoft}>
                  ₹94
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: "B&W / pg", val: "₹2" },
                  { label: "Color / pg", val: "₹10" },
                  { label: "Binding", val: "₹20" },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border p-2.5" style={styles.mutedBtn}>
                    <p
                      className="text-[11px] font-semibold"
                      style={{ color: "var(--text-muted, #64748b)" }}
                    >
                      {item.label}
                    </p>
                    <p
                      className="mt-0.5 text-sm font-extrabold"
                      style={{ color: "var(--text-accent, #0f5c45)" }}
                    >
                      {item.val}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSlide === 1 && (
            <div className="space-y-2.5">
              {[
                { code: "#QP-408", customer: "Aarav S. · 18 pages Color", status: "Ready", accent: true },
                { code: "#QP-409", customer: "Priya M. · 65 pages B&W", status: "Printing", accent: false },
                { code: "#QP-410", customer: "Rohan K. · 4 pages ID Card", status: "Queued", accent: false },
              ].map((order) => (
                <div
                  key={order.code}
                  className="flex items-center justify-between rounded-xl border px-3 py-2.5"
                  style={styles.mutedBtn}
                >
                  <div>
                    <p className="text-xs font-extrabold">{order.code}</p>
                    <p className="text-[11px]" style={{ color: "var(--text-secondary, #475569)" }}>
                      {order.customer}
                    </p>
                  </div>
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={order.accent ? styles.accentSoft : styles.secondarySoft}
                  >
                    {order.status}
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeSlide === 2 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border p-3" style={styles.mutedBtn}>
                  <p
                    className="text-[11px] font-semibold"
                    style={{ color: "var(--text-muted, #64748b)" }}
                  >
                    Today&apos;s Orders
                  </p>
                  <p className="mt-1 text-xl font-extrabold">48 Jobs</p>
                </div>
                <div className="rounded-xl border p-3" style={styles.mutedBtn}>
                  <p
                    className="text-[11px] font-semibold"
                    style={{ color: "var(--text-muted, #64748b)" }}
                  >
                    Counter Status
                  </p>
                  <p
                    className="mt-1 text-sm font-extrabold"
                    style={{ color: "var(--text-accent, #0f5c45)" }}
                  >
                    ● Accepting Prints
                  </p>
                </div>
              </div>
              <ul className="space-y-1.5 pt-1">
                {currentSlide.highlights.map((point) => (
                  <li
                    key={point}
                    className="flex items-center gap-2 text-xs font-semibold"
                    style={{ color: "var(--text-secondary, #475569)" }}
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: "var(--bg-secondary, #f28c28)" }}
                    />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="relative z-10 space-y-4">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-white">
            {currentSlide.title}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-white/90">
            {currentSlide.description}
          </p>
        </div>

        <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Feature slides">
          {FEATURE_SLIDES.map((slide, index) => (
            <button
              key={slide.title}
              type="button"
              role="tab"
              aria-selected={activeSlide === index}
              aria-label={`Slide ${index + 1}: ${slide.title}`}
              onClick={() => setActiveSlide(index)}
              className="h-2 cursor-pointer rounded-full transition-all"
              style={{
                width: activeSlide === index ? "24px" : "8px",
                backgroundColor:
                  activeSlide === index ? "var(--bg-secondary, #f28c28)" : "rgba(255, 255, 255, 0.45)",
              }}
            />
          ))}
        </div>
      </div>
    </aside>
  );
});

export default function ShopLoginPage({ onLoginSuccess, onFacebookAuth }) {
  const navigate = useNavigate();
  const { setToken, clearToken } = useShopAuth();

  const otpRefs = useRef([]);
  const googleHiddenBtnRef = useRef(null);
  const googleHandlerRef = useRef(null);

  const [authIntent, setAuthIntent] = useState("login");
  const [email, setEmail] = useState("");
  const [isHuman, setIsHuman] = useState(false);
  const [verificationOpen, setVerificationOpen] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const [lastRequestAt, setLastRequestAt] = useState(0);

  const [pendingSetup, setPendingSetup] = useState(null);
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [address, setAddress] = useState("");

  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isFacebookLoading, setIsFacebookLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isCreatingShop, setIsCreatingShop] = useState(false);
  const [fieldError, setFieldError] = useState("");
  const [statusBanner, setStatusBanner] = useState({ type: "", text: "" });

  // Restore cached shop profile hint if available (never bypasses real token check)
  const cachedShopHint = useMemo(() => {
    try {
      const raw = localStorage.getItem("qp_active_shop");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed?.email ? parsed : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (cooldownLeft <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownLeft((previous) => (previous <= 1 ? 0 : previous - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownLeft]);

  const completeLoginSession = useCallback(
    (payloadData, fallbackEmail) => {
      const sessionToken = payloadData?.accessToken || payloadData?.token || payloadData?.sessionToken;
      if (!sessionToken) {
        setStatusBanner({
          type: "error",
          text: "The server did not return a valid session. Please sign in again.",
        });
        return;
      }

      const shopNameValue =
        payloadData?.shop?.shopName ||
        payloadData?.shop?.name ||
        payloadData?.shop_name ||
        shopName ||
        "";

      const activeShop = {
        id: payloadData?.shop?.id || null,
        email: payloadData?.shop?.owner_email || payloadData?.profile?.email || fallbackEmail,
        shop_name: shopNameValue,
        owner_name: payloadData?.shop?.owner_name || payloadData?.profile?.name || "",
        initials: payloadData?.profile?.initials || "",
        logged_in_at: new Date().toISOString(),
      };

      if (!setToken(sessionToken, payloadData?.refreshToken || null)) {
        setStatusBanner({
          type: "error",
          text: "The sign-in token is invalid or expired. Please sign in again.",
        });
        return;
      }
      sessionStorage.removeItem("qp_dashboard_unlock");
      sessionStorage.removeItem("qp_dashboard_live");

      try {
        localStorage.setItem("qp_active_shop", JSON.stringify(activeShop));
        sessionStorage.setItem("qp_shop_auth", "true");
        writeSdkCookie({ lastAuthProvider: payloadData?.provider || "session" });
      } catch {
        /* Storage optional */
      }
      toast.success("Signed in successfully.");

      if (typeof onLoginSuccess === "function") {
        onLoginSuccess(activeShop);
      } else {
        const shopSlugValue =
          payloadData?.shop?.shop_slug ||
          payloadData?.shop?.shopSlug ||
          payloadData?.shop_slug ||
          shopNameValue
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "") ||
          "quickprint";
        navigate(`/shop/${shopSlugValue}/dashboard`);
      }
    },
    [navigate, onLoginSuccess, setToken, shopName]
  );

  const enterNewShopSetup = useCallback(
    (profile) => {
      if (!profile.setupToken) {
        setStatusBanner({
          type: "error",
          text: "Account verification did not return a setup token. Please verify again.",
        });
        return;
      }

      if (!setToken(profile.setupToken)) {
        setStatusBanner({
          type: "error",
          text: "The account verification token is invalid or expired. Please verify again.",
        });
        return;
      }

      setPendingSetup({
        provider: profile.provider,
        avatarUrl: profile.avatarUrl || null,
        ownerEmail: profile.ownerEmail || "",
      });
      setOwnerName(profile.ownerName || "");
      setStatusBanner({
        type: "info",
        text: profile.ownerEmail
          ? `Verified ${profile.ownerEmail}. Complete your shop details below to finish registering.`
          : "Account verified. Complete your shop details below to finish registering.",
      });
    },
    [setToken]
  );

  useEffect(() => {
    googleHandlerRef.current = async (googleResponse) => {
      const idToken = googleResponse?.credential;
      if (!idToken) {
        setStatusBanner({
          type: "error",
          text: "Google sign-in did not return a credential. Please try again.",
        });
        return;
      }

      setFieldError("");
      setStatusBanner({ type: "", text: "" });
      setIsGoogleLoading(true);

      try {
        await ShopAPIService.signInWithGoogle({
          idToken,
          onNewShop: enterNewShopSetup,
          onAuthenticated: completeLoginSession,
          setStatusBanner,
          setFieldError,
        });
      } finally {
        setIsGoogleLoading(false);
      }
    };
  }, [completeLoginSession, enterNewShopSetup]);

  const ensureGoogleReady = useCallback(async () => {
    if (!clientId) return false;
    await loadScriptOnce(
      "google-gsi-script",
      "https://accounts.google.com/gsi/client",
      (p) => {
        googleScriptPromise = p;
      },
      () => googleScriptPromise
    );

    if (!window.google?.accounts?.id) return false;

    if (!googleInitialized) {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (res) => googleHandlerRef.current?.(res),
      });
      googleInitialized = true;
      writeSdkCookie({ gsi: true });
    }

    if (googleHiddenBtnRef.current && !googleHiddenBtnRef.current.hasChildNodes()) {
      window.google.accounts.id.renderButton(googleHiddenBtnRef.current, {
        theme: "outline",
        size: "large",
      });
    }
    return true;
  }, []);

  const ensureFacebookReady = useCallback(async () => {
    if (!facebookAppId) return false;
    await loadScriptOnce(
      "facebook-jssdk",
      "https://connect.facebook.net/en_US/sdk.js",
      (p) => {
        facebookScriptPromise = p;
      },
      () => facebookScriptPromise
    );

    if (!window.FB) return false;

    if (!facebookInitialized) {
      window.FB.init({
        appId: facebookAppId,
        cookie: true,
        xfbml: false,
        version: facebookGraphVersion,
      });
      facebookInitialized = true;
      writeSdkCookie({ fb: true });
    }
    return true;
  }, []);

  // Warm SDKs in background once on mount without blocking initial paint
  useEffect(() => {
    void ensureGoogleReady().catch(() => {});
    void ensureFacebookReady().catch(() => {});
  }, [ensureFacebookReady, ensureGoogleReady]);

  const resetEmailAuthForm = useCallback(() => {
    clearToken();
    setEmail("");
    setIsHuman(false);
    setVerificationOpen(false);
    setOtpInput("");
    setFieldError("");
    setStatusBanner({ type: "", text: "" });
  }, [clearToken]);

  const handleGoogleButtonClick = useCallback(async () => {
    resetEmailAuthForm();
    if (!clientId) {
      setStatusBanner({
        type: "error",
        text: "Google Sign-In is not configured. Please use email sign-in or contact support.",
      });
      return;
    }

    setIsGoogleLoading(true);
    try {
      const ready = await ensureGoogleReady();
      if (!ready) {
        setStatusBanner({
          type: "error",
          text: "Google Sign-In is still loading. Please try again in a moment.",
        });
        return;
      }

      const hiddenBtn = googleHiddenBtnRef.current?.querySelector("div[role='button']");
      if (hiddenBtn) {
        hiddenBtn.click();
      } else {
        window.google.accounts.id.prompt();
      }
    } finally {
      setIsGoogleLoading(false);
    }
  }, [ensureGoogleReady, resetEmailAuthForm]);

  const handleFacebookButtonClick = useCallback(async () => {
    resetEmailAuthForm();

    if (typeof onFacebookAuth === "function") {
      onFacebookAuth();
      return;
    }

    if (!facebookAppId) {
      setStatusBanner({
        type: "error",
        text: "Facebook Sign-In is not configured.",
      });
      return;
    }

    setIsFacebookLoading(true);
    try {
      const ready = await ensureFacebookReady();
      if (!ready || !window.FB) {
        setIsFacebookLoading(false);
        setStatusBanner({
          type: "error",
          text: "Facebook Sign-In is still loading. Please try again in a moment.",
        });
        return;
      }

      window.FB.login(
        (response) => {
          const accessToken = response?.authResponse?.accessToken;
          if (!accessToken) {
            setIsFacebookLoading(false);
            setStatusBanner({
              type: "info",
              text: "Facebook sign-in was cancelled.",
            });
            return;
          }

          ShopAPIService.signInWithFacebook({
            accessToken,
            onNewShop: enterNewShopSetup,
            onAuthenticated: completeLoginSession,
            setStatusBanner,
            setFieldError,
          }).finally(() => setIsFacebookLoading(false));
        },
        { scope: "email, public_profile" }
      );
    } catch {
      setIsFacebookLoading(false);
      setStatusBanner({
        type: "error",
        text: "Could not initialize Facebook Sign-In.",
      });
    }
  }, [completeLoginSession,  enterNewShopSetup, ensureFacebookReady, onFacebookAuth, resetEmailAuthForm]);

  const handleBack = useCallback(() => {
    if (pendingSetup) {
      clearToken();
      setPendingSetup(null);
      setFieldError("");
      setStatusBanner({ type: "", text: "" });
      return;
    }
    navigate("/");
  }, [clearToken, navigate, pendingSetup]);

  const getValidatedEmail = useCallback(() => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      setFieldError("Please enter your shop email address.");
      return null;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setFieldError("Please enter a valid email address.");
      return null;
    }
    if (!isHuman) {
      setFieldError("Please confirm you're not a bot to continue.");
      return null;
    }

    setFieldError("");
    return cleanEmail;
  }, [email, isHuman]);

  const canSendOtp = useCallback(() => {
    if (isSending || cooldownLeft > 0) return false;
    const elapsedSeconds = Math.floor((Date.now() - lastRequestAt) / 1000);
    if (lastRequestAt > 0 && elapsedSeconds < COOLDOWN_SECONDS) {
      setCooldownLeft(COOLDOWN_SECONDS - elapsedSeconds);
      return false;
    }
    return true;
  }, [cooldownLeft, isSending, lastRequestAt]);

  const sendOtp = useCallback(async () => {
    setFieldError("");
    setStatusBanner({ type: "", text: "" });

    const cleanEmail = getValidatedEmail();
    if (!cleanEmail) return false;

    if (!canSendOtp()) {
      setStatusBanner({
        type: "info",
        text: `Please wait ${cooldownLeft || COOLDOWN_SECONDS} seconds before requesting another code.`,
      });
      return false;
    }

    setIsSending(true);
    try {
      const result = await ShopAPIService.sendOtp({
        email: cleanEmail,
        humanVerified: isHuman,
        setStatusBanner,
        setFieldError,
      });

      if (!result?.ok) return false;

      setLastRequestAt(Date.now());
      setCooldownLeft(COOLDOWN_SECONDS);
      setVerificationOpen(true);
      setStatusBanner({
        type: "success",
        text: `Verification code sent to ${cleanEmail}.`,
      });
      setTimeout(() => otpRefs.current[0]?.focus(), 50);
      return true;
    } finally {
      setIsSending(false);
    }
  }, [canSendOtp, cooldownLeft, getValidatedEmail, isHuman]);

  const verifyOtp = useCallback(async () => {
    setStatusBanner({ type: "", text: "" });

    const cleanEmail = getValidatedEmail();
    if (!cleanEmail) return;

    const cleanOtp = otpInput.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setFieldError("Enter all 6 digits of the verification code.");
      return;
    }

    setFieldError("");
    setIsVerifying(true);

    try {
      await ShopAPIService.verifyOtp({
        email: cleanEmail,
        otp: cleanOtp,
        humanVerified: isHuman,
        onNewShop: enterNewShopSetup,
        onAuthenticated: completeLoginSession,
        setStatusBanner,
        setFieldError,
      });
    } finally {
      setIsVerifying(false);
    }
  }, [completeLoginSession, enterNewShopSetup, getValidatedEmail, isHuman, otpInput]);

  const handleCreateNewShop = useCallback(
    async (event) => {
      event.preventDefault();
      setStatusBanner({ type: "", text: "" });

      const trimmedName = shopName.trim();
      const trimmedOwner = ownerName.trim();
      const verifiedEmail = pendingSetup?.ownerEmail?.trim() || "";

      if (!trimmedName) {
        setFieldError("Please enter your shop name.");
        return;
      }
      if (!trimmedOwner) {
        setFieldError("Please enter the shop owner's name.");
        return;
      }
      if (!verifiedEmail) {
        setStatusBanner({
          type: "error",
          text: "Verified owner email is missing. Please verify your email or social account again.",
        });
        return;
      }

      setFieldError("");
      setIsCreatingShop(true);

      try {
        const payload = {
          shopName: trimmedName,
          ownerName: trimmedOwner,
          address: address?.trim() || null,
        };

        await ShopAPIService.registerNewShop({
          payload,
          fallbackShopName: trimmedName,
          ownerEmail: verifiedEmail,
          onAuthenticated: completeLoginSession,
          setStatusBanner,
          setFieldError,
        });
      } finally {
        setIsCreatingShop(false);
      }
    },
    [address, completeLoginSession, ownerName, pendingSetup?.ownerEmail, shopName]
  );

  const isOtpSubmitDisabled = useMemo(() => {
    const hasEmail = email.trim() !== "";
    const isOtpComplete = /^\d{6}$/.test(otpInput.trim());
    return (
      isSending ||
      isVerifying ||
      !hasEmail ||
      !isHuman ||
      (verificationOpen && !isOtpComplete)
    );
  }, [email, isHuman, isSending, isVerifying, otpInput, verificationOpen]);

  const handleOtpSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      if (verificationOpen) {
        await verifyOtp();
      } else {
        await sendOtp();
      }
    },
    [sendOtp, verificationOpen, verifyOtp]
  );

  const handleOtpChange = useCallback((index, value) => {
    const digit = value.replace(/\D/g, "").slice(-1);
    setOtpInput((prev) => {
      const nextOtp = prev.split("");
      nextOtp[index] = digit;
      return nextOtp.join("").slice(0, 6);
    });
    setFieldError("");

    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }, []);

  const handleOtpPaste = useCallback((event) => {
    const pastedCode = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);

    if (!pastedCode) return;

    event.preventDefault();
    setOtpInput(pastedCode);
    setFieldError("");
    otpRefs.current[Math.min(pastedCode.length, 5)]?.focus();
  }, []);

  const handleResendOtp = useCallback(async () => {
    if (cooldownLeft > 0 || isSending) return;
    setOtpInput("");
    await sendOtp();
    otpRefs.current[0]?.focus();
  }, [cooldownLeft, isSending, sendOtp]);

  const bannerStyle = useMemo(() => {
    if (statusBanner.type === "success") return styles.accentSoft;
    if (statusBanner.type === "error") return styles.dangerSoft;
    return styles.secondarySoft;
  }, [statusBanner.type]);

  return (
    <div className="qp-page flex min-h-screen flex-col" style={styles.page}>
      <div ref={googleHiddenBtnRef} className="hidden" aria-hidden="true" />

      <CustomHeader
        title="QuickPrint"
        brandMark="QP"
        brandTo="/"
        onBack={handleBack}
        backLabel="Back"
        actions={styles.portalBadge}
      />

      <main className="flex min-h-0 flex-1 items-center justify-center px-4 py-4 sm:px-6">
        <div
          className="qp-card qp-login-split overflow-hidden rounded-3xl border"
          style={styles.card}
        >
          {/* LEFT COLUMN: Auth / New Shop Setup */}
          <div className="qp-login-form-col flex flex-col justify-between p-6 sm:p-9 lg:p-10">
            <div className="space-y-6">
              <div>
                {pendingSetup && (
                  <p
                    className="mb-2 inline-flex rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-widest"
                    style={styles.secondarySoft}
                  >
                    Step 1 of 3 · REGISTER SHOP
                  </p>
                )}

                <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {pendingSetup
                    ? "Register Your Shop"
                    : authIntent === "register"
                      ? "Sign up"
                      : "Sign in"}
                </h1>

                <p className="mt-1.5 text-sm" style={{ color: "var(--text-secondary, #475569)" }}>
                  {pendingSetup
                    ? "Enter your shop details below. Default print pricing is created automatically."
                    : authIntent === "register"
                      ? "Verify your email or social account first to set up your shop:"
                      : cachedShopHint?.email
                        ? `Welcome back (${cachedShopHint.email})! Select a method to sign in:`
                        : "Welcome back! Select a method to sign in or create a new shop:"}
                </p>
              </div>

              {statusBanner.text && (
                <div
                  role={statusBanner.type === "error" ? "alert" : "status"}
                  aria-live={statusBanner.type === "error" ? "assertive" : "polite"}
                  className="relative rounded-xl border py-3 pr-9 pl-4 text-xs font-semibold sm:text-sm"
                  style={bannerStyle}
                >
                  <span>{statusBanner.text}</span>
                  <button
                    type="button"
                    onClick={() => setStatusBanner({ type: "", text: "" })}
                    aria-label="Dismiss alert"
                    className="absolute top-2.5 right-2.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md text-sm font-bold opacity-80 transition-opacity hover:opacity-100"
                  >
                    ×
                  </button>
                </div>
              )}

              {!pendingSetup ? (
                <div className="space-y-5">
                  <div className="qp-social-grid">
                    <button
                      type="button"
                      disabled={isGoogleLoading}
                      onClick={handleGoogleButtonClick}
                      className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                      style={styles.mutedBtn}
                    >
                      <GoogleIcon />
                      <span>{isGoogleLoading ? "Connecting..." : "Google"}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isFacebookLoading}
                      onClick={handleFacebookButtonClick}
                      className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-60"
                      style={styles.mutedBtn}
                    >
                      <FacebookIcon />
                      <span>{isFacebookLoading ? "Connecting..." : "Facebook"}</span>
                    </button>
                  </div>

                  <div className="relative flex items-center py-0.5">
                    <div
                      className="grow border-t"
                      style={{ borderColor: "var(--border-subtle, #dde5e0)" }}
                    />
                    <span
                      className="mx-3 shrink text-xs font-medium"
                      style={{ color: "var(--text-muted, #64748b)" }}
                    >
                      or continue with email
                    </span>
                    <div
                      className="grow border-t"
                      style={{ borderColor: "var(--border-subtle, #dde5e0)" }}
                    />
                  </div>

                  <form onSubmit={handleOtpSubmit} className="space-y-4" noValidate>
                    <div>
                      <label htmlFor="shop-login-email" className="sr-only">
                        Email address
                      </label>
                      <div className="relative">
                        <span
                          className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center"
                          style={{ color: "var(--text-muted, #64748b)" }}
                        >
                          <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                            />
                          </svg>
                        </span>
                        <input
                          id="shop-login-email"
                          type="email"
                          autoComplete="email"
                          required
                          placeholder="Email"
                          value={email}
                          readOnly={verificationOpen}
                          aria-describedby={fieldError ? "shop-login-error" : undefined}
                          aria-invalid={Boolean(fieldError)}
                          onChange={(event) => {
                            setEmail(event.target.value);
                            setFieldError("");
                          }}
                          className="qp-input w-full rounded-xl border py-3 pr-4 pl-10 text-sm font-semibold read-only:cursor-not-allowed read-only:opacity-75"
                        />
                      </div>
                      {verificationOpen && (
                        <button
                          type="button"
                          onClick={resetEmailAuthForm}
                          className="mt-2 cursor-pointer text-xs font-bold hover:underline"
                          style={{ color: "var(--text-secondary-accent, #c96a0e)" }}
                        >
                          Use a different email
                        </button>
                      )}
                    </div>

                    <label
                      htmlFor="shop-human-verification"
                      className="flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-xl border-2 border-[#ccc] bg-[#eee] px-3 py-2 text-[#171717] sm:gap-3 sm:px-3.5 sm:py-2.5"
                    >
                      <input
                        id="shop-human-verification"
                        type="checkbox"
                        checked={isHuman}
                        onChange={(event) => {
                          setIsHuman(event.target.checked);
                          setFieldError("");
                        }}
                        className="h-6 w-6 shrink-0 cursor-pointer appearance-none rounded-lg border-2 border-[#ccc] bg-white checked:border-[#ccc] checked:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1685e9] sm:h-7 sm:w-7"
                        style={{
                          backgroundImage: isHuman
                            ? "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath d='m5 17 8 8L28 6' fill='none' stroke='%235caf64' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")"
                            : "none",
                          backgroundSize: "70%",
                          backgroundPosition: "center",
                          backgroundRepeat: "no-repeat",
                        }}
                      />

                      <span className="flex-1 text-sm font-normal sm:text-base">
                        I’m not a robot
                      </span>

                      <span
                        className="select-none text-lg leading-none text-[#1685e9] sm:text-xl"
                        aria-hidden="true"
                      >
                        ↻
                      </span>
                    </label>

                    {verificationOpen && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex items-center justify-between">
                          <label
                            className="text-xs font-bold uppercase tracking-wider"
                            style={{ color: "var(--text-muted, #64748b)" }}
                          >
                            6-digit verification code
                          </label>
                          <button
                            type="button"
                            disabled={isSending || cooldownLeft > 0}
                            onClick={handleResendOtp}
                            className="cursor-pointer text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50"
                            style={{ color: "var(--text-secondary-accent, #c96a0e)" }}
                          >
                            {cooldownLeft > 0 ? `Resend in ${cooldownLeft}s` : "Resend OTP"}
                          </button>
                        </div>

                        <div
                          className="flex justify-between gap-2"
                          role="group"
                          aria-label="Six digit verification code"
                        >
                          {Array.from({ length: 6 }, (_, index) => (
                            <input
                              key={index}
                              ref={(element) => {
                                otpRefs.current[index] = element;
                              }}
                              aria-label={`Code digit ${index + 1}`}
                              type="text"
                              inputMode="numeric"
                              autoComplete={index === 0 ? "one-time-code" : "off"}
                              aria-invalid={Boolean(fieldError)}
                              pattern="[0-9]*"
                              maxLength={1}
                              value={otpInput[index] || ""}
                              onChange={(event) => handleOtpChange(index, event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === "Backspace" && !otpInput[index] && index > 0) {
                                  otpRefs.current[index - 1]?.focus();
                                }
                                if (event.key === "ArrowLeft" && index > 0) {
                                  otpRefs.current[index - 1]?.focus();
                                }
                                if (event.key === "ArrowRight" && index < 5) {
                                  otpRefs.current[index + 1]?.focus();
                                }
                              }}
                              onPaste={handleOtpPaste}
                              className="qp-input h-11 min-w-0 flex-1 rounded-xl border text-center text-base font-extrabold"
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {fieldError && (
                      <p
                        id="shop-login-error"
                        role="alert"
                        className="text-xs font-semibold"
                        style={{ color: "var(--text-danger, #e11d48)" }}
                      >
                        {fieldError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={isOtpSubmitDisabled}
                      className="qp-btn-primary w-full cursor-pointer rounded-xl px-5 py-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSending
                        ? "Sending OTP..."
                        : isVerifying
                          ? "Verifying..."
                          : verificationOpen
                            ? "Sign in"
                            : "Send OTP"}
                    </button>
                  </form>
                </div>
              ) : (
                <form onSubmit={handleCreateNewShop} className="space-y-3.5" noValidate>
                  {pendingSetup.ownerEmail && (
                    <div
                      className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold"
                      style={styles.accentSoft}
                    >
                      <span className="truncate">
                        Verified: <span className="underline">{pendingSetup.ownerEmail}</span>
                      </span>
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold leading-none"
                        style={{
                          backgroundColor: "var(--bg-accent, #0f5c45)",
                          color: "var(--text-on-accent, #ffffff)",
                        }}
                      >
                        ✓
                      </span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="new-shop-name"
                      className="mb-1 block text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--text-muted, #64748b)" }}
                    >
                      Shop Name *
                    </label>
                    <input
                      id="new-shop-name"
                      type="text"
                      required
                      placeholder="e.g. QuickCopy Xerox & Print"
                      value={shopName}
                      onChange={(event) => {
                        setShopName(event.target.value);
                        setFieldError("");
                      }}
                      className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="new-owner-name"
                      className="mb-1 block text-xs font-bold uppercase tracking-wider"
                      style={{ color: "var(--text-muted, #64748b)" }}
                    >
                      Owner Name *
                    </label>
                    <input
                      id="new-owner-name"
                      type="text"
                      required
                      placeholder="Full name"
                      value={ownerName}
                      onChange={(event) => {
                        setOwnerName(event.target.value);
                        setFieldError("");
                      }}
                      className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="new-shop-address"
                        className="mb-1 block text-xs font-bold uppercase tracking-wider"
                        style={{ color: "var(--text-muted, #64748b)" }}
                      >
                        Shop Address (Optional)
                      </label>
                      <input
                        id="new-shop-address"
                        type="text"
                        placeholder="e.g. Near College Gate, MG Road"
                        value={address}
                        onChange={(event) => setAddress(event.target.value)}
                        className="qp-input w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold"
                      />
                    </div>
                  </div>

                  {fieldError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold"
                      style={{ color: "var(--text-danger, #e11d48)" }}
                    >
                      {fieldError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={isCreatingShop}
                    className="qp-btn-primary w-full cursor-pointer rounded-xl px-5 py-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isCreatingShop ? "Creating Shop..." : "Create Shop & Open Dashboard"}
                  </button>
                </form>
              )}
            </div>

            <div
              className="mt-6 border-t pt-4 text-center text-xs sm:text-sm"
              style={{
                borderColor: "var(--border-subtle, #dde5e0)",
                color: "var(--text-secondary, #475569)",
              }}
            >
              {pendingSetup ? (
                <button
                  type="button"
                  onClick={() => {
                    setPendingSetup(null);
                    setShopName("");
                    setOwnerName("");
                    setAddress("");
                    resetEmailAuthForm();
                  }}
                  className="cursor-pointer font-bold hover:underline"
                  style={{ color: "var(--text-accent, #0f5c45)" }}
                >
                  ← Use a different account
                </button>
              ) : authIntent === "login" ? (
                <span>
                  Don&apos;t have a shop yet?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthIntent("register");
                      setFieldError("");
                      setStatusBanner({ type: "", text: "" });
                    }}
                    className="cursor-pointer font-bold hover:underline"
                    style={{ color: "var(--text-accent, #0f5c45)" }}
                  >
                    Create an account
                  </button>
                </span>
              ) : (
                <span>
                  Already have a shop?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthIntent("login");
                      setFieldError("");
                      setStatusBanner({ type: "", text: "" });
                    }}
                    className="cursor-pointer font-bold hover:underline"
                    style={{ color: "var(--text-accent, #0f5c45)" }}
                  >
                    Sign in
                  </button>
                </span>
              )}
            </div>
          </div>

          <FeatureSlider />
        </div>
      </main>
    </div>
  );
}
