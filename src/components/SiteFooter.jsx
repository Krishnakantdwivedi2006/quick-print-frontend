import { Link } from "react-router-dom";

const links = [
  ["/contact", "Contact Us"],
  ["/privacy-policy", "Privacy Policy"],
  ["/terms", "Terms & Conditions"],
  ["/refund-policy", "Refund & Cancellation"],
];

export default function SiteFooter() {
  return (
    <footer className="qp-site-footer  border-t" style={{ backgroundColor: "var(--bg-surface-muted)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-7 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:py-8">
        <div className="space-y-1">
          <p className="font-extrabold text-base" style={{ color: "var(--text-primary)" }}>QuickPrint — Developed by Krishna Kant Dwivedi</p>
          <p className="text-xs sm:text-sm" style={{ color: "var(--text-muted)" }}>Simplifying photocopy &amp; print shop operations with instant QR ordering.</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs sm:text-sm">
            <a href="mailto:godkrishnakant@gmail.com" className="font-semibold" style={{ color: "var(--text-accent)" }}>godkrishnakant@gmail.com</a>
            <a href="tel:+919424319324" className="font-semibold" style={{ color: "var(--text-primary)" }}>+91 9424319324</a>
          </div>
        </div>
        <nav aria-label="Legal and support" className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {links.map(([to, label]) => <Link key={to} to={to} className="font-semibold underline-offset-4 hover:underline" style={{ color: "var(--text-primary)" }}>{label}</Link>)}
        </nav>
      </div>
    </footer>
  );
}
