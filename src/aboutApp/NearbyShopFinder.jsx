import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatDisplayName } from "../utils/displayFormat.js";
import { Compass, ExternalLink, MapPin, Navigation, Printer, RefreshCw } from "lucide-react";
import { useTheme } from "../context/themeContext.js";
import ShopApiClient from "../api/shopAPI.js";

const CACHE_KEY = import.meta.env.VITE_CACHE_KEY ;
const TILE_SIZE = 256;
const MAP_HEIGHT_DESKTOP = 400;
const MAP_HEIGHT_MOBILE = 340;

const styles = {
  page: { backgroundColor: "var(--bg-page)", color: "var(--text-primary)" },
  surface: {
    backgroundColor: "var(--bg-surface)",
    borderColor: "var(--border-subtle)",
    boxShadow: "var(--shadow-card)",
  },
  mutedSurface: {
    backgroundColor: "var(--bg-surface-muted)",
    borderColor: "var(--border-subtle)",
    color: "var(--text-primary)",
  },
  accentText: { color: "var(--text-accent)" },
  secondaryText: { color: "var(--text-secondary)" },
  mutedText: { color: "var(--text-muted)" },
  accentSoft: {
    backgroundColor: "var(--bg-accent-soft)",
    color: "var(--text-accent)",
    borderColor: "var(--border-accent)",
  },
  dangerSoft: {
    backgroundColor: "var(--bg-danger-soft)",
    color: "var(--text-danger)",
    borderColor: "var(--text-danger)",
  },
  border: { borderColor: "var(--border-subtle)", color: "var(--text-primary)" },
};

function readCachedSearch() {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      Number.isFinite(parsed?.location?.latitude) &&
      Number.isFinite(parsed?.location?.longitude) &&
      Array.isArray(parsed?.shops)
    ) {
      return parsed;
    }
  } catch {
    try {
      sessionStorage.removeItem(CACHE_KEY);
    } catch {
      /* Storage is optional. */
    }
  }
  return null;
}

function writeCachedSearch(location, shops) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ location, shops }));
  } catch {
    /* Storage is optional. */
  }
}

function projectMapPoint(latitude, longitude, zoom) {
  const scale = TILE_SIZE * 2 ** zoom;
  const clampedLatitude = Math.max(-85.0511, Math.min(85.0511, latitude));
  const sin = Math.sin((clampedLatitude * Math.PI) / 180);
  return {
    x: ((longitude + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

function formatDistance(km) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

function getDistributedShopPoints(shops, screenPointFn) {
  const placed = [];
  return shops.map((shop) => {
    const base = screenPointFn(shop.latitude, shop.longitude);
    const nearbyCount = placed.filter(
      (p) => Math.abs(p.left - base.left) < 92 && Math.abs(p.top - base.top) < 34
    ).length;

    const offsetLeft = nearbyCount === 0 ? 0 : nearbyCount % 2 === 1 ? -44 : 44;
    const offsetTop = nearbyCount * -34;
    const adjusted = { left: base.left + offsetLeft, top: base.top + offsetTop };
    placed.push(adjusted);
    return { shop, point: adjusted };
  });
}

const NearbyMap = memo(function NearbyMap({
  location,
  shops,
  selectedShopId,
  onSelectShop,
  onOpenShop,
  onZoomIn,
  onZoomOut,
  zoom,
}) {
  const mapRef = useRef(null);
  const [mapSize, setMapSize] = useState({ width: 640, height: MAP_HEIGHT_DESKTOP });

  useEffect(() => {
    const el = mapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;

    const updateSize = (width) => {
      const nextWidth = Math.max(300, Math.round(width));
      const nextHeight = nextWidth < 640 ? MAP_HEIGHT_MOBILE : MAP_HEIGHT_DESKTOP;
      setMapSize((prev) =>
        prev.width === nextWidth && prev.height === nextHeight
          ? prev
          : { width: nextWidth, height: nextHeight }
      );
    };

    updateSize(el.getBoundingClientRect().width);
    const observer = new ResizeObserver(([entry]) => {
      updateSize(entry.contentRect.width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { tiles, userPoint, shopPins } = useMemo(() => {
    const mapCenter = projectMapPoint(location.latitude, location.longitude, zoom);
    const left = mapCenter.x - mapSize.width / 2;
    const top = mapCenter.y - mapSize.height / 2;
    const minTileX = Math.floor(left / TILE_SIZE);
    const maxTileX = Math.floor((left + mapSize.width) / TILE_SIZE);
    const minTileY = Math.floor(top / TILE_SIZE);
    const maxTileY = Math.floor((top + mapSize.height) / TILE_SIZE);
    const tileCount = 2 ** zoom;

    const nextTiles = [];
    for (let x = minTileX; x <= maxTileX; x += 1) {
      for (let y = minTileY; y <= maxTileY; y += 1) {
        if (y < 0 || y >= tileCount) continue;
        const wrappedX = ((x % tileCount) + tileCount) % tileCount;
        nextTiles.push({
          key: `${zoom}-${wrappedX}-${y}`,
          src: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${y}.png`,
          left: x * TILE_SIZE - left,
          top: y * TILE_SIZE - top,
        });
      }
    }

    const toScreen = (lat, lng) => {
      const pt = projectMapPoint(lat, lng, zoom);
      return { left: pt.x - left, top: pt.y - top };
    };

    return {
      tiles: nextTiles,
      userPoint: toScreen(location.latitude, location.longitude),
      shopPins: getDistributedShopPoints(shops, toScreen),
    };
  }, [location.latitude, location.longitude, mapSize.height, mapSize.width, shops, zoom]);

  return (
    <div
      ref={mapRef}
      className="relative h-[340px] w-full overflow-hidden sm:h-[400px]"
      style={styles.mutedSurface}
      aria-label="Map of nearby print shops"
    >
      {tiles.map((tile) => (
        <img
          key={tile.key}
          src={tile.src}
          alt=""
          draggable="false"
          decoding="async"
          className="pointer-events-none absolute h-64 w-64 max-w-none select-none contrast-[0.97]"
          style={{ left: tile.left, top: tile.top }}
        />
      ))}

      {/* Current user pin */}
      <div
        className="pointer-events-none absolute z-[2] -translate-x-1/2 -translate-y-1/2"
        style={{ left: userPoint.left, top: userPoint.top }}
      >
        <div className="relative flex items-center justify-center">
          <span className="absolute h-9 w-9 rounded-full bg-blue-500/20 ring-1 ring-blue-500/40" />
          <span className="relative flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white bg-blue-600 shadow-md" />

        </div>
      </div>

      {/* All active shop pointers (shop name only) */}

      {shopPins.map(({ shop, point }) => {
        const isSelected = selectedShopId === shop.id;

        return (
          <div
            key={shop.id}
            className="absolute -translate-x-1/2 -translate-y-full transition-transform duration-150"
            style={{ left: point.left, top: point.top, zIndex: isSelected ? 12 : 4 }}
          >
            <button
              type="button"
              onMouseEnter={() => onSelectShop?.(shop.id)}
              onFocus={() => onSelectShop?.(shop.id)}
              onClick={() => onOpenShop(shop)}
              aria-label={`Open ${formatDisplayName(shop.shopName)}`}
              className="group flex flex-col items-center focus:outline-none"
            >
              <span
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-extrabold tracking-tight shadow-md transition-transform duration-150 ${isSelected ? "scale-105" : "group-hover:-translate-y-0.5"
                  }`}
                style={
                  isSelected
                    ? {
                      backgroundColor: "var(--bg-secondary)",
                      color: "var(--text-on-secondary)",
                      borderColor: "var(--text-on-secondary)",
                    }
                    : {
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border-accent)",
                    }
                }
              >
                <Printer
                  className="h-3 w-3 shrink-0"
                  style={{ color: isSelected ? "var(--text-on-secondary)" : "var(--text-accent)" }}
                />
                <span className="max-w-[140px] truncate">{formatDisplayName(shop.shopName)}</span>
              </span>

              <span
                className="h-2 w-0.5"
                style={{ backgroundColor: isSelected ? "var(--bg-secondary)" : "var(--bg-accent)" }}
              />
              <span
                className="h-2.5 w-2.5 rounded-full border-2 border-white shadow"
                style={{
                  ...(isSelected ? styles.mutedSurface : {}),
                  borderColor: isSelected ? "var(--border-secondary)" : "var(--border-accent)",
                }}
              />
            </button>
          </div>
        );
      })}

      {/* Zoom controls */}
      <div
        className="absolute right-3 top-3 z-[20] flex flex-col overflow-hidden rounded-xl border shadow-md"
        style={styles.surface}
      >
        <button
          type="button"
          disabled={zoom >= 17}
          onClick={onZoomIn}
          aria-label="Zoom in"
          className="flex h-9 w-9 items-center justify-center text-lg font-bold transition-opacity hover:opacity-80 disabled:opacity-40"
        >
          +
        </button>
        <button
          type="button"
          disabled={zoom <= 10}
          onClick={onZoomOut}
          aria-label="Zoom out"
          className="flex h-9 w-9 items-center justify-center border-t text-lg font-bold transition-opacity hover:opacity-80 disabled:opacity-40"
          style={styles.border}
        >
          −
        </button>
      </div>

      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        className="absolute bottom-2 right-2 z-[20] rounded-md border px-2 py-0.5 text-[10px] font-medium opacity-90 hover:opacity-100"
        style={styles.surface}
      >
        © OpenStreetMap contributors
      </a>
    </div>
  );
});

export default function NearbyShopFinder() {
  useTheme();
  const navigate = useNavigate();

  const initialCache = useMemo(() => readCachedSearch(), []);
  const [location, setLocation] = useState(() => initialCache?.location ?? null);
  const [shops, setShops] = useState(() => initialCache?.shops ?? []);
  const [selectedShopId, setSelectedShopId] = useState(() => initialCache?.shops?.[0]?.id ?? null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(15);

  const findShops = useCallback(() => {
    if (isLoading) return;
    if (!navigator.geolocation) {
      setError("Location access is not available in this browser.");
      return;
    }

    setIsLoading(true);
    setError("");

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const customerLocation = {
          latitude: coords.latitude,
          longitude: coords.longitude,
        };

        try {
          const result = await ShopApiClient.getNearbyShops(
            customerLocation.latitude,
            customerLocation.longitude
          );
          const activeShops = (result.shops || []).filter(
            (shop) =>
              shop?.isActive !== false &&
              Number.isFinite(shop?.latitude) &&
              Number.isFinite(shop?.longitude)
          );

          writeCachedSearch(customerLocation, activeShops);
          setLocation(customerLocation);
          setShops(activeShops);
          setSelectedShopId(activeShops[0]?.id ?? null);
        } catch (loadError) {
          setLocation(customerLocation);
          setError(loadError?.message || "Could not load nearby shops.");
        } finally {
          setIsLoading(false);
        }
      },
      (locationError) => {
        setIsLoading(false);
        setError(
          locationError.code === 1
            ? "Allow location access to find shops within 5 km."
            : "Could not get your location. Check your browser location settings and try again."
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }, [isLoading]);

  const openShop = useCallback(
    (shop) => navigate(`/shop/${encodeURIComponent(shop.shopSlug)}`),
    [navigate]
  );

  const handleZoomIn = useCallback(() => setZoom((v) => Math.min(17, v + 1)), []);
  const handleZoomOut = useCallback(() => setZoom((v) => Math.max(10, v - 1)), []);

  return (
    <section id="nearby-shops" className="mx-auto max-w-6xl px-0 py-4 sm:px-6 sm:py-14">
      <div
        className="overflow-hidden border-y transition-all sm:rounded-3xl sm:border"
        style={styles.surface}
      >
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 px-4 py-5 sm:gap-5 sm:p-8 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
              style={styles.accentSoft}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Nearby Print Shops · 5 km radius</span>
            </div>

            <h2 className="mt-2.5 text-xl font-extrabold tracking-tight sm:mt-3 sm:text-3xl">
              Find a print shop near you
            </h2>

            <p className="mt-2 text-xs leading-relaxed" style={styles.mutedText}>
              Your location is used for this search and isn’t saved to your account. Distances are straight-line estimates.
            </p>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={findShops}
            className="qp-btn-primary inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-sm transition-all sm:w-auto disabled:cursor-wait disabled:opacity-60"
          >
            {location ? (
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            ) : (
              <MapPin className="h-4 w-4" />
            )}
            <span>
              {isLoading
                ? "Finding nearby shops…"
                : location
                  ? "Refresh my location"
                  : "Use my location"}
            </span>
          </button>
        </div>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="mx-4 mb-4 rounded-xl border px-4 py-3 text-sm font-semibold sm:mx-8 sm:mb-6 sm:rounded-2xl"
            style={styles.dangerSoft}
          >
            {error}
          </div>
        )}

        {/* Results & Map */}
        {location && (
          <div className="border-t" style={styles.border}>
            {shops.length === 0 && !isLoading ? (
              <div className="px-4 py-5 sm:p-8">
                <div className="mb-4 px-1 py-2 sm:rounded-2xl sm:border sm:p-4" style={styles.mutedSurface}>
                  <p className="text-sm font-bold">No active shops found within 5 km</p>
                  <p className="mt-1 text-xs" style={styles.secondaryText}>
                    Shops appear here after saving their location and publishing active print rates.
                  </p>
                </div>
                <div className="overflow-hidden sm:rounded-2xl sm:border" style={styles.border}>
                  <NearbyMap
                    location={location}
                    shops={[]}
                    selectedShopId={null}
                    zoom={zoom}
                    onOpenShop={openShop}
                    onZoomIn={handleZoomIn}
                    onZoomOut={handleZoomOut}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-col-reverse lg:grid lg:grid-cols-12">
                {/* Boxless flat list on mobile, bordered cards on desktop */}
                <div className="lg:col-span-5 sm:p-6">
                  <div className="flex items-center justify-between gap-2 px-4 py-3 sm:mb-3.5 sm:px-1 sm:py-0">
                    <span className="text-xs font-bold uppercase tracking-wider" style={styles.mutedText}>
                      {shops.length} {shops.length === 1 ? "shop" : "shops"} nearby
                    </span>
                    <span className="text-xs font-medium" style={styles.mutedText}>
                      Nearest first
                    </span>
                  </div>

                  <ul className="max-h-[420px] space-y-2 overflow-y-auto px-2 pb-3 sm:max-h-[400px] sm:space-y-2.5 sm:px-0 sm:pb-0 sm:pr-1">
                    {shops.map((shop) => {
                      const isSelected = selectedShopId === shop.id;

                      return (
                        <li key={shop.id}>
                          <article
                            onMouseEnter={() => setSelectedShopId(shop.id)}
                            onFocus={() => setSelectedShopId(shop.id)}
                            onClick={() => setSelectedShopId(shop.id)}
                            className="group px-3 py-3.5 transition-colors sm:rounded-2xl sm:border sm:p-4"
                            style={{
                              ...(isSelected ? styles.mutedSurface : {}),
                              borderColor: isSelected
                                ? "var(--border-accent)"
                                : "var(--border-subtle)",
                            }}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openShop(shop);
                                  }}
                                  className="block truncate text-left text-sm font-extrabold tracking-tight"
                                >
                                  {formatDisplayName(shop.shopName)}
                                </button>
                                <div
                                  className="mt-1 flex flex-wrap items-center gap-2 text-xs"
                                  style={styles.secondaryText}
                                >
                                  <span className="inline-flex items-center gap-1 font-semibold">
                                    <MapPin className="h-3.5 w-3.5" style={styles.accentText} />
                                    {formatDistance(shop.distanceKm)} away
                                  </span>
                                  {shop.address && (
                                    <>
                                      <span style={styles.mutedText}>•</span>
                                      <span className="max-w-[190px] truncate" style={styles.mutedText}>
                                        {shop.address}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>

                              <span
                                className="shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold"
                                style={styles.accentSoft}
                              >
                                Open shop
                              </span>
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                              <span style={styles.secondaryText}>
                                B&amp;W: <strong>₹{shop.rates.bwPerPage.toFixed(2)}</strong>
                              </span>
                              {shop.colorAvailable ? (
                                <span style={styles.secondaryText}>
                                  Color: <strong>₹{shop.rates.colorPerPage.toFixed(2)}</strong>
                                </span>
                              ) : (
                                <span className="text-[11px]" style={styles.mutedText}>
                                  Color unavailable
                                </span>
                              )}
                            </div>

                            <div className="mt-3 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openShop(shop);
                                }}
                                className="qp-btn-primary flex-1 rounded-xl px-3.5 py-2 text-xs font-bold transition-transform active:scale-[0.99]"
                              >
                                Select shop
                              </button>
                              <a
                                href={`https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`Directions to ${formatDisplayName(shop.shopName)}`}
                                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-opacity hover:opacity-85"
                                style={styles.mutedSurface}
                              >
                                <Navigation className="h-3.5 w-3.5" />
                                <span>Directions</span>
                                <ExternalLink className="h-3 w-3 opacity-60" />
                              </a>
                            </div>
                          </article>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Map panel */}
                <div className="border-b lg:col-span-7 lg:border-b-0 lg:border-l" style={styles.border}>
                  <NearbyMap
                    location={location}
                    shops={shops}
                    selectedShopId={selectedShopId}
                    onSelectShop={setSelectedShopId}
                    onOpenShop={openShop}
                    zoom={zoom}
                    onZoomIn={handleZoomIn}
                    onZoomOut={handleZoomOut}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
