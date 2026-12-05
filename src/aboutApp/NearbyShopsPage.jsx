import { Link } from "react-router-dom";
import NearbyShopFinder from "./NearbyShopFinder.jsx";

export default function NearbyShopsPage() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-page)", color: "var(--text-primary)" }}>
      <header className="border-b" style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 font-extrabold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: "var(--bg-accent)", color: "var(--text-on-accent)" }}>QP</span>
            <span>QuickPrint</span>
          </Link>
          <Link to="/" className="rounded-xl border px-3.5 py-2 text-xs font-bold" style={{ borderColor: "var(--border-subtle)" }}>Back to home</Link>
        </div>
      </header>
      <main>
        <NearbyShopFinder />
      </main>
      <footer className="border-t px-4 py-5 text-center text-xs" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
        Choose a nearby shop to open its QuickPrint order page.
      </footer>
    </div>
  );
}
