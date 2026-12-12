
import NearbyShopFinder from "./NearbyShopFinder.jsx";
import CustomHeader from "../styles/CustomHeader.jsx";

export default function NearbyShopsPage() {
  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--bg-page)", color: "var(--text-primary)" }}>
      <CustomHeader
        title="QuickPrint"
        brandMark="QP"
        backTo="/"
        backLabel="Home"
      />


      <main>
        <NearbyShopFinder />
      </main>
      <footer className="border-t px-4 py-5 text-center text-xs" style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}>
        Choose a nearby shop to open its QuickPrint order page.
      </footer>
    </div>
  );
}
