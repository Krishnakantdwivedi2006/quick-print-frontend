import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useTheme } from "../context/themeContext.js";
import { SunIcon, MoonIcon } from "../icons/ShopIcons.jsx";
import { formatDisplayName } from "../utils/displayFormat.js";

const headerStyles = {
  surface: { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" },
  muted: { color: "var(--text-muted)" },
  secondary: { color: "var(--text-secondary)" },
  border: { borderColor: "var(--border-subtle)", color: "var(--text-primary)" },
  mutedBtn: {
    backgroundColor: "var(--bg-surface-muted)",
    borderColor: "var(--border-subtle)",
    color: "var(--text-primary)",
  },
  badge: {
    backgroundColor: "var(--bg-secondary-soft)",
    borderColor: "var(--border-secondary)",
    color: "var(--text-secondary-accent)",
  },
  badgeDot: { backgroundColor: "var(--bg-secondary)" },
  brandMark: {
    backgroundColor: "var(--bg-accent)",
    color: "var(--text-on-accent)",
  },
};

const detailsUrl = "/shop/onboarding/details";

export default function ShopHeader({
  title,
  subtitle,
  shopName,
  shopSlug,
  brandMark,
  brandTo = "/",
  badge,
  navLinks = [],
  backTo,
  onBack,
  backLabel = "Back",
  actions,
  children,
  compactMobile = false,
  highlightTitle = false,
  mobileMenuButton,
  mobileStatus,
}) {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [headerVisible, setHeaderVisible] = useState(true);
  const idleTimer = useRef(null);

  useEffect(() => {
    let lastScrollY = window.scrollY;
    const onScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY < 16 || currentScrollY < lastScrollY - 3) {
        setHeaderVisible(true);
      } else if (currentScrollY > lastScrollY + 3) {
        setHeaderVisible(false);
      }
      lastScrollY = currentScrollY;
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => setHeaderVisible(true), 220);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(idleTimer.current);
    };
  }, []);

  const isBrandMode = Boolean(brandMark || navLinks.length > 0 || badge);
  const showBackButton = Boolean(backTo || onBack);
  const label = isBrandMode
    ? title || shopName || "QuickPrint"
    : formatDisplayName(title || shopName || "Shop setup");
  const slugPath = shopSlug ? `/${shopSlug}` : "";

  const handleBack = useCallback(() => {
    if (backTo) {
      navigate(backTo);
      return;
    }

    if (typeof onBack === "function") {
      onBack();
      return;
    }

    if (onBack) {
      if (window.history.state?.idx > 0 || window.history.length > 1) {
        navigate(-1);
      } else {
        navigate(brandTo);
      }
    }
  }, [backTo, brandTo, navigate, onBack]);

  return (
    <header
      className={`${isBrandMode ? "" : "qp-shop-header "}sticky top-0 z-30 border-b backdrop-blur transition-transform duration-200`}
      style={{ ...headerStyles.surface, transform: headerVisible ? "translateY(0)" : "translateY(-110%)", pointerEvents: headerVisible ? "auto" : "none" }}
    >
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 lg:flex-none">
          {showBackButton && (
            <button
              type="button"
              onClick={handleBack}
              aria-label={backLabel}
              title={backLabel}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold transition-colors hover:opacity-85"
              style={headerStyles.mutedBtn}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">{backLabel}</span>
            </button>
          )}

          {isBrandMode ? (
            <Link to={brandTo} className="flex min-w-0 items-center gap-2.5">
              {brandMark && (
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-extrabold shadow-xs"
                  style={headerStyles.brandMark}
                >
                  {brandMark}
                </span>
              )}
              <span className="flex min-w-0 items-center gap-2 truncate">
                <span className="truncate text-base font-extrabold tracking-tight sm:text-lg">
                  {label}
                </span>
                {badge && (
                  <span
                    className="hidden items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold md:inline-flex"
                    style={headerStyles.badge}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={headerStyles.badgeDot}
                    />
                    {badge}
                  </span>
                )}
              </span>
            </Link>
          ) : (
            <div className="min-w-0 flex-1 lg:flex-none">
              <p
                className={`${highlightTitle ? "qp-shop-header-title " : ""}truncate font-extrabold uppercase`}
              >
                {label}
              </p>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs" style={headerStyles.muted}>
                {subtitle && <span className="truncate">{formatDisplayName(subtitle)}</span>}
                {shopSlug && (
                  <Link
                    to={detailsUrl}
                    title="Edit shop details and address"
                    className="truncate underline-offset-2 hover:underline"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {slugPath}
                  </Link>
                )}
                {!subtitle && !shopSlug && <span className="truncate">QuickPrint shop</span>}
              </div>
            </div>
          )}
        </div>

        {compactMobile && (
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            {mobileStatus}
            {mobileMenuButton}
          </div>
        )}

        <div
          className={`max-w-full shrink-0 items-center justify-end gap-2.5 sm:gap-4 ${
            compactMobile ? "hidden lg:flex" : "flex flex-wrap"
          }`}
        >
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="hidden text-sm font-semibold transition-colors sm:inline-block"
              style={headerStyles.secondary}
            >
              {item.label}
            </a>
          ))}

          {children}

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border transition-colors"
            style={isBrandMode ? headerStyles.mutedBtn : headerStyles.border}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </button>

          {actions}
        </div>
      </div>
    </header>
  );
}
