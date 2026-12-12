import { memo, useEffect, useState } from "react";

const HERO_IMAGE_SRC =
  "https://res.cloudinary.com/dcsqj5jci/image/upload/v1796451653/hero-xerox-realistic.avif";
// import heroFallbackImg from "../assets/hero-xerox-realistic.avif";
const HERO_FALLBACK_SRC = "/assets/hero-xerox-realistic.avif";
const HERO_IMAGE_ALT =
  "Photocopy counter handing over bound printouts beside a commercial laser copier";
const HERO_CACHE_NAME = "qp-hero-cache-v1";

// Module-level cache so re-mounts reuse the resolved URL without re-fetching
let cachedHeroUrl = null;
let inflightCachePromise = null;

async function resolveCachedHeroSrc(cdnUrl, fallbackUrl) {
  if (cachedHeroUrl) return cachedHeroUrl;
  if (inflightCachePromise) return inflightCachePromise;

  inflightCachePromise = (async () => {
    try {
      if (typeof window !== "undefined" && "caches" in window) {
        const cache = await caches.open(HERO_CACHE_NAME);
        let response = await cache.match(cdnUrl);

        if (!response) {
          const networkResponse = await fetch(cdnUrl, { mode: "cors" });
          if (networkResponse.ok) {
            await cache.put(cdnUrl, networkResponse.clone());
            response = networkResponse;
          }
        }

        if (response && response.ok) {
          const blob = await response.blob();
          cachedHeroUrl = URL.createObjectURL(blob);
          return cachedHeroUrl;
        }
      }
    } catch {
      // CDN or Cache API failed; fall back below
    } finally {
      inflightCachePromise = null;
    }

    // If fetch/cache didn't succeed, let <img> try cdnUrl first and fall back via onError
    return cdnUrl || fallbackUrl;
  })();

  return inflightCachePromise;
}

export const HeroImage = memo(function HeroImage({
  src = HERO_IMAGE_SRC,
  fallbackSrc = HERO_FALLBACK_SRC,
  alt = HERO_IMAGE_ALT,
  className = "w-full h-full object-cover object-center block",
}) {
  const [imgSrc, setImgSrc] = useState(() => cachedHeroUrl || src || fallbackSrc);
  const [usedFallback, setUsedFallback] = useState(false);

  useEffect(() => {
    let active = true;

    if (cachedHeroUrl) {
      setImgSrc(cachedHeroUrl);
      setUsedFallback(false);
      return undefined;
    }

    if (!src) {
      setImgSrc(fallbackSrc);
      setUsedFallback(true);
      return undefined;
    }

    resolveCachedHeroSrc(src, fallbackSrc).then((resolvedSrc) => {
      if (active && resolvedSrc && !usedFallback) {
        setImgSrc(resolvedSrc);
      }
    });

    return () => {
      active = false;
    };
  }, [src, fallbackSrc, usedFallback]);

  const handleError = () => {
    if (!usedFallback && fallbackSrc && imgSrc !== fallbackSrc) {
      cachedHeroUrl = null;
      setUsedFallback(true);
      setImgSrc(fallbackSrc);
    }
  };

  return (
    <img
      src={imgSrc}
      alt={alt}
      onError={handleError}
      className={className}
      decoding="async"
      fetchPriority="high"
      loading="eager"
    />
  );
});