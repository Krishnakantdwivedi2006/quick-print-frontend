import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTheme } from "../context/themeContext.js";
import { SunIcon, MoonIcon } from "../icons/ShopIcons.jsx";

export default function LandingPage() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const [shopInput, setShopInput] = useState("");
  const [lookupError, setLookupError] = useState("");

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState("");
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const extractShopSlug = (rawValue) => {
    const raw = String(rawValue || "").trim();
    if (!raw) return "";
    const match = raw.match(/\/shop\/([a-zA-Z0-9_-]+)/);
    return (match ? match[1] : raw)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  };

  const stopScanner = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScannerOpen(false);
  };

  const handleStartQrScan = async () => {
    setLookupError("");
    setScannerError("");

    if (!navigator.mediaDevices?.getUserMedia || !("BarcodeDetector" in window)) {
      setScannerError(
        "Camera QR scanning isn't supported in this browser. Type or paste the shop link above."
      );
      return;
    }

    try {
      setScannerOpen(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
      const scanLoop = async () => {
        if (!videoRef.current || !streamRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          if (codes.length > 0 && codes[0].rawValue) {
            const slug = extractShopSlug(codes[0].rawValue);
            stopScanner();
            if (slug) {
              setShopInput(slug);
              navigate(`/shop/${slug}`);
              return;
            }
            setLookupError("QR code did not contain a valid shop slug.");
            return;
          }
        } catch {
          // Ignore frame detection errors while scanning
        }
        requestAnimationFrame(scanLoop);
      };
      requestAnimationFrame(scanLoop);
    } catch {
      stopScanner();
      setScannerError("Camera access was blocked or unavailable.");
    }
  };

  useEffect(() => {
    return () => stopScanner();
  }, []);

  const handleOpenShop = (e) => {
    e.preventDefault();
    const raw = shopInput.trim();
    if (!raw) {
      setLookupError("Enter a shop slug or paste a shop URL (e.g. sharma-xerox).");
      return;
    }

    const match = raw.match(/\/shop\/([a-zA-Z0-9_-]+)/);
    const cleanedSlug = (match ? match[1] : raw)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (!cleanedSlug) {
      setLookupError("Please enter a valid shop name or slug.");
      return;
    }

    setLookupError("");
    navigate(`/shop/${cleanedSlug}`);
  };

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: "var(--bg-page)",
        color: "var(--text-primary)",
      }}
    >
      {/* Top Navigation Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 min-w-0">
            <div
              className="h-9 w-9 shrink-0 rounded-xl font-extrabold flex items-center justify-center shadow-xs"
              style={{
                backgroundColor: "var(--bg-accent)",
                color: "var(--text-on-accent)",
              }}
            >
              QP
            </div>
            <div className="truncate flex items-center gap-2">
              <span className="font-extrabold text-base sm:text-lg tracking-tight">
                QuickPrint
              </span>
              <span
                className="hidden md:inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full border"
                style={{
                  backgroundColor: "var(--bg-secondary-soft)",
                  borderColor: "var(--border-secondary)",
                  color: "var(--text-secondary-accent)",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: "var(--bg-secondary)" }}
                />
                Smart Shop Printing
              </span>
            </div>
          </Link>

          <nav className="flex items-center gap-2.5 sm:gap-4">
            <a
              href="#how-it-works"
              className="hidden sm:inline-block text-sm font-semibold transition-colors"
              style={{ color: "var(--text-secondary)" }}
            >
              How It Works
            </a>
            <a
              href="#about-founder"
              className="hidden sm:inline-block text-sm font-semibold transition-colors"
              style={{ color: "var(--text-secondary)" }}
            >
              About
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              className="h-9 w-9 inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface-muted)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </button>

            <Link
              to="/shop/login"
              className="qp-btn-primary inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-xl px-4 py-2 text-sm font-bold shadow-xs transition-colors hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            >
              Login / Register
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section: Content Left on Tab/Laptop, Image Right on Tab/Laptop, Image Below on Phone */}
        <section
          className="border-b"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-10 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-center">
            {/* Left Side on Tab/Laptop (Top on Phone) */}
            <div className="order-1 md:col-span-6 space-y-4">
              <div
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold"
                style={{
                  backgroundColor: "var(--bg-secondary-soft)",
                  borderColor: "var(--border-secondary)",
                  color: "var(--text-secondary-accent)",
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: "var(--bg-secondary)" }}
                />
                <span>Zero Counter Queues</span>
                <span>•</span>
                <span>Instant Printout Pickup</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.06]">
                Scan. Upload.{" "}
                <span style={{ color: "var(--text-accent)" }}>
                  Skip the Queue.
                </span>
              </h1>

              <p
                className="text-sm sm:text-base leading-relaxed max-w-xl"
                style={{ color: "var(--text-secondary)" }}
              >
                Scan the shop QR code, send files from your phone, check exact
                xerox and binding rates, and pick up ready sheets fast.
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">

                <a
                  href="#how-it-works"
                  className="qp-btn-primary inline-flex items-center justify-center rounded-xl font-bold text-xs sm:text-sm px-4 py-2.5 shadow-xs transition-colors"
                >
                  How to Scan &amp; Print
                </a>

                <Link
                  to="/nearby-shops"
                  className="qp-btn-secondary inline-flex items-center justify-center rounded-xl font-bold text-xs sm:text-sm px-4 py-2.5 shadow-xs transition-colors"
                >
                  Explore Nearby Shops
                </Link>

              </div>

              <div
                className="grid grid-cols-3 gap-2.5 sm:gap-4 pt-3 border-t max-w-lg"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                {[
                  {
                    title: "PDF / DOC / IMG",
                    subtitle: "Phone-to-counter",
                  },
                  {
                    title: "Live Rates",
                    subtitle: "B&W, Color & Bind",
                  },
                  {
                    title: "Auto Cleanup",
                    subtitle: "Files cleared after print",
                  },
                ].map((item) => (
                  <div key={item.title} className="min-w-0 flex flex-col">
                    <p className="text-[15px] sm:text-lg font-extrabold leading-tight tracking-tight break-words">
                      {item.title}
                    </p>
                    <p
                      className="mt-1 text-[11px] sm:text-xs font-medium leading-snug break-words"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {item.subtitle}
                    </p>
                  </div>
                ))}
              </div>

              {/* Compact Quick Shop Jumper */}
              <div className="w-full pt-0.5">
                <div className="grid grid-cols-[minmax(0,1fr)_4.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_5rem]">
                  {/* Left: input and Open Shop button */}
                  <form
                    onSubmit={handleOpenShop}
                    className="flex min-w-0 flex-col gap-2"
                  >
                    <input
                      id="shop-slug-input"
                      type="text"
                      placeholder="Enter shop slug (e.g. sharma-xerox)"
                      value={shopInput}
                      onChange={(e) => {
                        setShopInput(e.target.value);
                        setLookupError("");
                      }}
                      className="qp-input w-full min-w-0 rounded-xl border px-3.5 py-2.5 text-sm font-semibold"
                    />

                    <button
                      type="submit"
                      className="qp-btn-primary w-full rounded-xl px-4 py-2.5 text-xs font-bold transition-colors sm:text-sm"
                    >
                      Open Shop →
                    </button>
                  </form>

                  {/* Right: fills exactly the form's two-row height */}
                  <button
                    type="button"
                    onClick={scannerOpen ? stopScanner : handleStartQrScan}
                    aria-label={scannerOpen ? "Close QR scanner" : "Scan shop QR code"}
                    title={scannerOpen ? "Close QR scanner" : "Scan shop QR code"}
                    className="flex min-h-0 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold text-white shadow-xs transition-colors sm:text-xs"
                    style={{
                      backgroundColor: "#F28C28",
                      border: "1px solid #F28C28",
                    }}
                  >
                    <svg
                      className="h-7 w-7 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
                      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
                      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
                      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
                      <path d="M7 12h10">
                        <animate
                          attributeName="d"
                          values="M7 8h10;M7 16h10;M7 8h10"
                          dur="1.4s"
                          repeatCount="indefinite"
                        />
                      </path>
                    </svg>

                    <span>{scannerOpen ? "Close" : "Scan QR"}</span>
                  </button>
                </div>

                {scannerOpen && (
                  <div
                    className="mt-2 overflow-hidden rounded-xl border p-2"
                    style={{
                      backgroundColor: "var(--bg-surface-muted)",
                      borderColor: "#F28C28",
                    }}
                  >
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      className="h-44 w-full rounded-lg object-cover"
                    />
                  </div>
                )}

                {(lookupError || scannerError) && (
                  <p
                    className="mt-2 text-xs font-semibold"
                    style={{ color: "var(--text-danger)" }}
                  >
                    {lookupError || scannerError}
                  </p>
                )}
              </div>
            </div>



            {/* Right Side on Tab/Laptop (Below Hero Content on Phone) */}
            <div className="order-2 md:col-span-6 space-y-2.5">
              <div
                className="overflow-hidden rounded-2xl border aspect-[4/3] max-h-[380px] w-full"
                style={{
                  borderColor: "var(--border-subtle)",
                  boxShadow: "var(--shadow-card)",
                  backgroundColor: "var(--bg-surface-muted)",
                }}
              >
                {/* <img
                  src={heroXeroxImg}
                  alt="Photocopy counter handing over bound printouts beside a commercial laser copier"
                  className="w-full h-full object-cover object-center block"
                /> */}
                <img
                  src="https://res.cloudinary.com/dcsqj5jci/image/upload/v1796451653/hero-xerox-realistic.avif"
                  alt="Photocopy counter handing over bound printouts beside a commercial laser copier"
                  className="w-full h-full object-cover object-center block"
                />
              </div>

              <div
                className="rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: "var(--bg-surface-muted)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                <span>
                  QR standee opens{" "}
                  <code
                    className="font-semibold px-1.5 py-0.5 rounded border"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-primary)",
                    }}
                  >
                    /shop/your-shop
                  </code>
                </span>
                <Link
                  to="/shop/login"
                  className="font-bold"
                  style={{ color: "var(--text-accent)" }}
                >
                  Onboard Shop in 3 Steps →
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* How to Scan & Get Instant Printout */}
        <section
          id="how-it-works"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16"
        >
          <div className="max-w-2xl mb-10">
            <span
              className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border"
              style={{
                backgroundColor: "var(--bg-accent-soft)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-accent)",
              }}
            >
              Customer Guide
            </span>
            <h2
              className="mt-2.5 text-2xl sm:text-4xl font-extrabold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              How to Scan &amp; Get Instant Printouts
            </h2>
            <p
              className="mt-2 text-sm sm:text-base"
              style={{ color: "var(--text-secondary)" }}
            >
              No app installation required. Follow these four quick steps right
              from your smartphone.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                step: "01",
                title: "Scan the Shop QR Code",
                desc: "Open your phone camera or any QR scanner app, point it at the QR code placed on the shop counter or standee, and tap the link to open that shop's page.",
              },
              {
                step: "02",
                title: "Upload Your Files",
                desc: "Select PDF, Word (.doc/.docx), PowerPoint (.ppt/.pptx), or image files (.jpg, .png, .webp). Video files are blocked to keep printing fast and clean.",
              },
              {
                step: "03",
                title: "Choose Print & Binding Options",
                desc: "Pick Black & White or Color (if offered by the shop), paper size, copies, duplex, and spiral or stick-file binding—with live pricing calculated from that shop's rate card.",
              },
              {
                step: "04",
                title: "Pay & Collect With Code",
                desc: "Complete payment and receive a pickup code. If the shop has auto-print enabled for completed payments, your job queues right away—then collect your printout at the counter.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="qp-card rounded-2xl border p-6 flex flex-col justify-between"
              >
                <div>
                  <span
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border font-extrabold text-sm"
                    style={{
                      backgroundColor: "var(--bg-secondary-soft)",
                      borderColor: "var(--border-secondary)",
                      color: "var(--text-secondary-accent)",
                    }}
                  >
                    {item.step}
                  </span>
                  <h3
                    className="mt-4 text-lg font-bold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    {item.title}
                  </h3>
                  <p
                    className="mt-2 text-sm leading-relaxed"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Built for Shops + About Founder */}
        <section
          id="about-founder"
          className="border-y"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* About Creator */}
            <div
              className="lg:col-span-6 rounded-2xl border p-6 sm:p-8 space-y-4"
              style={{
                backgroundColor: "var(--bg-surface-muted)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <span
                className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border"
                style={{
                  backgroundColor: "var(--bg-secondary-soft)",
                  borderColor: "var(--border-secondary)",
                  color: "var(--text-secondary-accent)",
                }}
              >
                About the Creator
              </span>
              <h2
                className="text-2xl sm:text-3xl font-extrabold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Krishna Kant Dwivedi
              </h2>
              <p
                className="text-sm sm:text-base leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Hi, I&apos;m{" "}
                <strong style={{ color: "var(--text-primary)" }}>
                  Krishna Kant Dwivedi
                </strong>
                . I developed this platform to reduce everyday workload in
                photocopy and print shops—eliminating crowded counters, chaotic
                WhatsApp/USB file transfers, repetitive verbal instructions, and
                manual price arguments.
              </p>
              <p
                className="text-sm sm:text-base leading-relaxed"
                style={{ color: "var(--text-secondary)" }}
              >
                Each shop gets its own QR link, custom pricing, service toggles
                (color, spiral binding, stick file binding), optional auto-print
                for paid orders, and automatic cloud file deletion after
                printing so shops stay organized without heavy infrastructure
                costs.
              </p>
              <div className="pt-2">
                <Link
                  to="/shop/login"
                  className="qp-btn-primary inline-flex items-center justify-center rounded-xl text-sm font-bold px-5 py-3 transition-colors"
                >
                  Onboard Your Photocopy Shop →
                </Link>
              </div>
            </div>

            {/* Why Shop Owners Adopt It */}
            <div className="lg:col-span-6 space-y-4">
              <span
                className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-md border"
                style={{
                  backgroundColor: "var(--bg-accent-soft)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-accent)",
                }}
              >
                For Photocopy &amp; Print Shops
              </span>
              <h3
                className="text-2xl font-extrabold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Designed to Lighten Counter Workload
              </h3>

              <div className="space-y-3">
                {[
                  {
                    title: "Dedicated QR Code Per Shop",
                    desc: "Every shop has a unique /shop/<shop_slug> link so orders never mix up between counters or branches.",
                  },
                  {
                    title: "Full Control Over Rates & Services",
                    desc: "Update B&W and color per-page rates, spiral or stick-file charges, and service availability anytime.",
                  },
                  {
                    title: "Auto-Print Option for Paid Orders",
                    desc: "Enable auto-print for completed payments so paid print jobs move smoothly with minimal manual clicking.",
                  },
                  {
                    title: "Privacy & Storage Hygiene",
                    desc: "Uploaded customer files are removed from cloud storage once printed, protecting customer privacy and saving storage.",
                  },
                ].map((benefit) => (
                  <div
                    key={benefit.title}
                    className="qp-card rounded-xl border p-4"
                  >
                    <p
                      className="text-sm font-bold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {benefit.title}
                    </p>
                    <p
                      className="mt-1 text-xs sm:text-sm"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      {benefit.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer with Direct Contact Info */}
      <footer
        className="border-t"
        style={{
          backgroundColor: "var(--bg-surface-muted)",
          borderColor: "var(--border-subtle)",
          color: "var(--text-secondary)",
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1">
            <p
              className="font-extrabold text-base"
              style={{ color: "var(--text-primary)" }}
            >
              QuickPrint — Developed by Krishna Kant Dwivedi
            </p>
            <p
              className="text-xs sm:text-sm"
              style={{ color: "var(--text-muted)" }}
            >
              Simplifying photocopy &amp; print shop operations with instant QR ordering.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 text-sm">
            <a
              href="mailto:godkrishnakant@gmail.com"
              className="font-semibold transition-colors"
              style={{ color: "var(--text-accent)" }}
            >
              ✉ godkrishnakant@gmail.com
            </a>
            <a
              href="tel:+919424319324"
              className="font-semibold transition-colors"
              style={{ color: "var(--text-primary)" }}
            >
              📞 +91 9424319324
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
