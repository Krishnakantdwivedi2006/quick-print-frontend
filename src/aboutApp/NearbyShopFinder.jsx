import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import ShopApiClient from "../api/shopAPI.js";

function projectMapPoint(latitude, longitude, zoom) {
  const scale = 256 * (2 ** zoom);
  const clampedLatitude = Math.max(-85.0511, Math.min(85.0511, latitude));
  const sin = Math.sin((clampedLatitude * Math.PI) / 180);
  return {
    x: ((longitude + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

function NearbyMap({ location, shops, zoom, onOpenShop, onZoomIn, onZoomOut }) {
  const mapRef = useRef(null);
  const [mapWidth, setMapWidth] = useState(640);
  const mapHeight = 360;
  const mapCenter = projectMapPoint(location.latitude, location.longitude, zoom);

  useEffect(() => {
    if (!mapRef.current || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(([entry]) => setMapWidth(Math.max(300, entry.contentRect.width)));
    observer.observe(mapRef.current);
    return () => observer.disconnect();
  }, []);

  const left = mapCenter.x - mapWidth / 2;
  const top = mapCenter.y - mapHeight / 2;
  const minTileX = Math.floor(left / 256);
  const maxTileX = Math.floor((left + mapWidth) / 256);
  const minTileY = Math.floor(top / 256);
  const maxTileY = Math.floor((top + mapHeight) / 256);
  const tileCount = 2 ** zoom;
  const tiles = [];
  for (let x = minTileX; x <= maxTileX; x += 1) {
    for (let y = minTileY; y <= maxTileY; y += 1) {
      if (y < 0 || y >= tileCount) continue;
      const wrappedX = ((x % tileCount) + tileCount) % tileCount;
      tiles.push({ x: wrappedX, y, left: x * 256 - left, top: y * 256 - top });
    }
  }

  const screenPoint = (latitude, longitude) => {
    const point = projectMapPoint(latitude, longitude, zoom);
    return { left: point.x - left, top: point.y - top };
  };
  const userPoint = screenPoint(location.latitude, location.longitude);

  return (
    <div ref={mapRef} className="relative h-[360px] w-full overflow-hidden bg-slate-100" aria-label="Map of nearby print shops">
      {tiles.map((tile) => (
        <img key={`${tile.x}-${tile.y}`} src={`https://tile.openstreetmap.org/${zoom}/${tile.x}/${tile.y}.png`} alt="" draggable="false" className="pointer-events-none absolute h-64 w-64 max-w-none" style={{ left: tile.left, top: tile.top }} />
      ))}
      <div className="absolute z-[1] -translate-x-1/2 -translate-y-1/2" style={{ left: userPoint.left, top: userPoint.top }}>
        <span className="flex h-7 w-7 items-center justify-center rounded-full border-4 border-white bg-blue-600 shadow-lg" title="Your location" />
      </div>
      {shops.map((shop) => {
        const point = screenPoint(shop.latitude, shop.longitude);
        return (
          <button key={shop.id} type="button" title={`${shop.shopName} · ${shop.distanceKm.toFixed(1)} km · Open shop`} aria-label={`Open ${shop.shopName}`} onClick={() => onOpenShop(shop)} className="absolute z-[2] -translate-x-1/2 -translate-y-full rounded-full border-2 border-white bg-emerald-700 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-lg transition-transform hover:scale-105" style={{ left: point.left, top: point.top }}>
            Shop
          </button>
        );
      })}
      <div className="absolute right-3 top-3 z-[3] flex flex-col overflow-hidden rounded-lg border shadow-md" style={{ borderColor: "var(--border-subtle)" }}>
        <button type="button" disabled={zoom >= 17} onClick={onZoomIn} aria-label="Zoom in" className="h-10 w-10 bg-white text-xl font-bold text-slate-800 disabled:opacity-40">+</button>
        <button type="button" disabled={zoom <= 10} onClick={onZoomOut} aria-label="Zoom out" className="h-10 w-10 border-t bg-white text-xl font-bold text-slate-800 disabled:opacity-40" style={{ borderColor: "var(--border-subtle)" }}>−</button>
      </div>
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute bottom-1 right-1 z-[3] rounded bg-white/90 px-1.5 py-0.5 text-[10px] text-slate-700">© OpenStreetMap contributors</a>
    </div>
  );
}

function formatDistance(km) {
  return km < 1 ? `${Math.round(km * 1000)} m away` : `${km.toFixed(1)} km away`;
}

export default function NearbyShopFinder() {
  const navigate = useNavigate();
  const [location, setLocation] = useState(null);
  const [shops, setShops] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(12);

  useEffect(() => {
    let active = true;
    try {
      const savedLocation = JSON.parse(sessionStorage.getItem("qp_customer_location") || "null");
      if (Number.isFinite(savedLocation?.latitude) && Number.isFinite(savedLocation?.longitude)) {
        setLocation(savedLocation);
        setIsLoading(true);
        ShopApiClient.getNearbyShops(savedLocation.latitude, savedLocation.longitude)
          .then((result) => { if (active) setShops(result.shops || []); })
          .catch((loadError) => { if (active) setError(loadError?.message || "Could not load nearby shops."); })
          .finally(() => { if (active) setIsLoading(false); });
      }
    } catch {
      try { sessionStorage.removeItem("qp_customer_location"); } catch { /* Storage is optional. */ }
    }
    return () => { active = false; };
  }, []);

  const findShops = () => {
    if (!navigator.geolocation) {
      setError("Location access is not available in this browser.");
      return;
    }
    setIsLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const customerLocation = { latitude: coords.latitude, longitude: coords.longitude };
      setLocation(customerLocation);
      try {
        try { sessionStorage.setItem("qp_customer_location", JSON.stringify(customerLocation)); } catch { /* Search still works when browser storage is disabled. */ }
        const result = await ShopApiClient.getNearbyShops(customerLocation.latitude, customerLocation.longitude);
        setShops(result.shops || []);
      } catch (loadError) {
        setError(loadError?.message || "Could not load nearby shops.");
      } finally {
        setIsLoading(false);
      }
    }, (locationError) => {
      setIsLoading(false);
      setError(locationError.code === 1 ? "Allow location access to find shops within 5 km." : "Could not get your location. Check your browser location settings and try again.");
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };

  return (
    <section id="nearby-shops" className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="overflow-hidden rounded-3xl border" style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)", boxShadow: "var(--shadow-card)" }}>
        <div className="flex flex-col justify-between gap-5 p-5 sm:p-7 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-block rounded-md border px-2.5 py-1 text-xs font-bold uppercase tracking-wider" style={{ backgroundColor: "var(--bg-accent-soft)", borderColor: "var(--border-subtle)", color: "var(--text-accent)" }}>Find a print shop</span>
            <h2 className="mt-2.5 text-2xl font-extrabold tracking-tight sm:text-3xl">Compare nearby shops and prices</h2>
            <p className="mt-2 text-sm leading-relaxed sm:text-base" style={{ color: "var(--text-secondary)" }}>Use your location to find active QuickPrint shops within 5 km. Compare black and white and color rates, see distances on the map, then choose where to print.</p>
            <p className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>Your location is used for this search and isn’t saved to your account. Distances are straight-line estimates.</p>
          </div>
          <button type="button" disabled={isLoading} onClick={findShops} className="qp-btn-primary shrink-0 rounded-xl px-5 py-3 text-sm font-bold disabled:cursor-wait disabled:opacity-60">
            {isLoading ? "Finding nearby shops…" : location ? "Refresh my location" : "Use my location"}
          </button>
        </div>
        {error && <p role="alert" className="mx-5 mb-5 rounded-xl border px-3.5 py-2.5 text-sm font-semibold sm:mx-7" style={{ backgroundColor: "var(--bg-danger-soft)", color: "var(--text-danger)", borderColor: "var(--text-danger)" }}>{error}</p>}
        {location && (
          <div className="border-t" style={{ borderColor: "var(--border-subtle)" }}>
            {isLoading && shops.length === 0 ? (
              <p className="p-6 text-sm" style={{ color: "var(--text-secondary)" }}>Looking for active shops with saved locations and current prices…</p>
            ) : shops.length === 0 ? (
              <div className="p-5 sm:p-7">
                <p className="font-bold">No active shops found within 5 km</p>
                <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>Shops appear here after saving their location and publishing their rates.</p>
                <div className="mt-4 overflow-hidden rounded-2xl border" style={{ borderColor: "var(--border-subtle)" }}><NearbyMap location={location} shops={[]} zoom={zoom} onOpenShop={() => {}} onZoomIn={() => setZoom((value) => Math.min(17, value + 1))} onZoomOut={() => setZoom((value) => Math.max(10, value - 1))} /></div>
              </div>
            ) : (
              <div className="grid lg:grid-cols-5">
                <div className="space-y-3 p-4 sm:p-6 lg:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold">{shops.length} {shops.length === 1 ? "shop" : "shops"} found</h3>
                    <span className="text-xs" style={{ color: "var(--text-muted)" }}>Sorted by distance</span>
                  </div>
                  <ul className="max-h-[440px] space-y-2 overflow-y-auto pr-1">
                    {shops.map((shop) => {
                      return (
                        <li key={shop.id}>
                          <article className="rounded-xl border p-3.5 transition-colors" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-muted)" }}>
                            <button type="button" onClick={() => navigate(`/shop/${encodeURIComponent(shop.shopSlug)}`)} className="block w-full text-left">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <h4 className="truncate text-sm font-extrabold">{shop.shopName}</h4>
                                  <p className="mt-0.5 text-xs" style={{ color: "var(--text-secondary)" }}>{formatDistance(shop.distanceKm)}</p>
                                </div>
                                <span className="shrink-0 rounded-full px-2 py-1 text-[10px] font-bold" style={{ backgroundColor: "var(--bg-accent-soft)", color: "var(--text-accent)" }}>Open shop</span>
                              </div>
                              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                                <span style={{ color: "var(--text-secondary)" }}>B&amp;W <strong style={{ color: "var(--text-primary)" }}>₹{shop.rates.bwPerPage.toFixed(2)}/page</strong></span>
                                {shop.colorAvailable ? <span style={{ color: "var(--text-secondary)" }}>Color <strong style={{ color: "var(--text-primary)" }}>₹{shop.rates.colorPerPage.toFixed(2)}/page</strong></span> : <span style={{ color: "var(--text-muted)" }}>Color unavailable</span>}
                              </div>
                              {shop.address && <p className="mt-2 truncate text-xs" style={{ color: "var(--text-muted)" }}>{shop.address}</p>}
                            </button>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <button type="button" onClick={() => navigate(`/shop/${encodeURIComponent(shop.shopSlug)}`)} className="qp-btn-primary rounded-lg px-3 py-2 text-xs font-bold">Choose this shop</button>
                              <a href={`https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-2 text-xs font-bold" style={{ borderColor: "var(--border-subtle)" }}>Directions</a>
                            </div>
                          </article>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <div className="border-t lg:col-span-3 lg:border-l lg:border-t-0" style={{ borderColor: "var(--border-subtle)" }}>
                  <NearbyMap location={location} shops={shops} zoom={zoom} onOpenShop={(shop) => navigate(`/shop/${encodeURIComponent(shop.shopSlug)}`)} onZoomIn={() => setZoom((value) => Math.min(17, value + 1))} onZoomOut={() => setZoom((value) => Math.max(10, value - 1))} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
