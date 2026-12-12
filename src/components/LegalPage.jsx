import { Link } from "react-router-dom";
import SiteFooter from "./SiteFooter.jsx";
import CustomHeader from "../styles/CustomHeader.jsx"

export default function LegalPage({ title, intro, children }) {
  return (
    <div className="qp-page flex min-h-screen flex-col" style={{ backgroundColor: "var(--bg-page)", color: "var(--text-primary)" }}>
     <CustomHeader
             title="QuickPrint"
             brandMark="QP"
             brandTo="/"
             onBack
             backLabel="Back"
           />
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
