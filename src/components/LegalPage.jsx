import { Link } from "react-router-dom";
import SiteFooter from "./SiteFooter.jsx";

export default function LegalPage({ title, intro, children }) {
  return (
    <div className="qp-page flex min-h-screen flex-col" style={{ backgroundColor: "var(--bg-page)", color: "var(--text-primary)" }}>
      <header className="sticky top-0 z-20 border-b backdrop-blur" style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <div className="mx-auto flex min-h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2.5 font-extrabold tracking-tight">
            <span className="qp-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">Q</span>
            <span className="truncate text-base sm:text-lg">QuickPrint</span>
          </Link>
          <Link to="/" className="shrink-0 text-sm font-semibold underline-offset-4 hover:underline" style={{ color: "var(--text-accent)" }}>Home</Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-8 border-b pb-6" style={{ borderColor: "var(--border-subtle)" }}>
          <p className="mb-2 text-xs font-bold uppercase tracking-[.16em]" style={{ color: "var(--text-accent)" }}>QuickPrint · Support &amp; Policies</p>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
          {intro && <p className="mt-3 max-w-3xl text-sm leading-7 sm:text-base" style={{ color: "var(--text-secondary)" }}>{intro}</p>}
        </div>
        <article className="qp-legal-content max-w-4xl space-y-7 text-sm leading-7 sm:text-base">
          {children}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
