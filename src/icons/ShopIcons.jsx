const baseProps = {
  xmlns: "http://www.w3.org/2000/svg",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "2",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true",
};

export function PricingIcon({ className = "w-4 h-4 shrink-0 text-indigo-500" }) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M6 3h12" />
      <path d="M6 8h12" />
      <path d="m6 13 8.5 8" />
      <path d="M6 13h3" />
      <path d="M9 13c6.667 0 6.667-10 0-10" />
    </svg>
  );
}

export function BankAccountIcon({ className = "w-4 h-4 shrink-0 text-indigo-500" }) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M3 21h18" />
      <path d="M3 10h18" />
      <path d="M5 6l7-3 7 3" />
      <path d="M4 10v11" />
      <path d="M20 10v11" />
      <path d="M8 14v3" />
      <path d="M12 14v3" />
      <path d="M16 14v3" />
    </svg>
  );
}

export function EditShopIcon({ className = "w-4 h-4 shrink-0 text-indigo-500" }) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

export function QrCodeIcon({ className = "w-4 h-4 shrink-0 text-indigo-500" }) {
  return (
    <svg {...baseProps} className={className}>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3z" />
      <path d="M20 14v3" />
      <path d="M14 20h7" />
    </svg>
  );
}

export function AddShopIcon({ className = "w-4 h-4 shrink-0 text-indigo-500" }) {
  return (
    <svg {...baseProps} className={className}>
      <path d="M3 9l1-5h16l1 5" />
      <path d="M5 9v11h14V9" />
      <path d="M12 12v6" />
      <path d="M9 15h6" />
    </svg>
  );
}

export function SunIcon() {
  return (
    <svg
      className="w-4 h-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

export function MoonIcon() {
  return (
    <svg
      className="w-4 h-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function UnlockIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Lifted shackle */}
      <path
        d="M8 10.5V7a4 4 0 0 1 7.8-1.25"
        strokeWidth="2.1"
      />
      {/* Subtle shackle collar */}
      <path d="M6.75 10.5h2.5" strokeWidth="2.2" />

      {/* Padlock body */}
      <rect
        x="4.5"
        y="10.5"
        width="15"
        height="10.5"
        rx="2.75"
        fill="currentColor"
        fillOpacity="0.1"
        strokeWidth="2"
      />

      {/* Inner top edge bevel */}
      <path
        d="M7.25 12.25h9.5"
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />

      {/* Keyhole silhouette */}
      <circle cx="12" cy="15" r="1.35" fill="currentColor" stroke="none" />
      <path
        d="M11.35 15.8L11 18.25h2l-.35-2.45z"
        fill="currentColor"
        stroke="none"
      />
    </svg>
  );
}