import { Link } from "react-router-dom";
import { useTheme } from "../context/themeContext.js";
import { SunIcon, MoonIcon } from "../icons/ShopIcons.jsx";

const headerStyles = {
  surface: { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" },
  muted: { color: "var(--text-muted)" },
  border: { borderColor: "var(--border-subtle)", color: "var(--text-primary)" },
};

const detailsUrl = "/shop/onboarding/details";

export default function ShopHeader({
  title,
  subtitle,
  shopName,
  shopSlug,
  actions,
  children,
  compactMobile = false,
  highlightTitle = false,
  mobileMenuButton,
  mobileStatus,
}) {
  const { theme, toggleTheme } = useTheme();
  const label = (title || shopName || "Shop setup").toUpperCase();
  const slugPath = shopSlug ? `/${shopSlug}` : "";

  return (
    <header className="qp-shop-header sticky top-0 z-30 border-b backdrop-blur" style={headerStyles.surface}>
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-3 py-2 sm:px-6 lg:px-8">
        <div className="min-w-0 flex-1 lg:flex-none">
          <p
            className={`${highlightTitle ? "qp-shop-header-title " : ""}truncate font-extrabold uppercase`}
          >
            {label}
          </p>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs" style={headerStyles.muted}>
            {subtitle && <span className="truncate">{subtitle}</span>}
            {shopSlug && (
              <Link
                to={detailsUrl}
                title="Edit shop details and name"
                className="truncate underline-offset-2 hover:underline"
                style={{ color: "var(--text-primary)" }}
              >
                {slugPath}
              </Link>
            )}
            {!subtitle && !shopSlug && <span className="truncate">QuickPrint shop</span>}
          </div>
        </div>

        {compactMobile && (
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            {mobileStatus}
            {mobileMenuButton}
          </div>
        )}

        <div
          className={`max-w-full shrink-0 items-center justify-end gap-2 ${
            compactMobile ? "hidden lg:flex" : "flex flex-wrap"
          }`}
        >
          {children}
          {actions}
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-xl border p-2.5"
            style={headerStyles.border}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          >
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </div>
    </header>
  );
}