import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const CONSENT_COOKIE = "qp_cookie_consent";

function readConsent() {
  return document.cookie.split(";").some((part) => part.trim().startsWith(`${CONSENT_COOKIE}=`));
}

function saveConsent(value) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${CONSENT_COOKIE}=${value}; path=/; max-age=31536000; SameSite=Lax${secure}`;
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => setVisible(!readConsent()), []);
  if (!visible) return null;

  const choose = (value) => {
    saveConsent(value);
    setVisible(false);
  };

  return (
    <aside className="qp-cookie-banner" role="dialog" aria-label="Cookie preferences">
      <div className="qp-cookie-copy">
        <strong>Choose your cookie preferences</strong>
        <p>QuickPrint uses an essential cookie to remember your preference. Read our <Link to="/privacy-policy">privacy policy</Link>.</p>
      </div>
      <div className="qp-cookie-actions">
        <button type="button" className="rounded-xl border px-3.5 py-2 text-xs font-bold" onClick={() => choose("essential")}>
          Only required
        </button>
        <button type="button" className="qp-btn-primary rounded-xl px-3.5 py-2 text-xs font-bold" onClick={() => choose("all")}>
          Accept all cookies
        </button>
      </div>
    </aside>
  );
}
