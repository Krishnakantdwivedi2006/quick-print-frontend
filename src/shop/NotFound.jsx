import { useNavigate } from "react-router-dom";

export default function NotFound({
  message = "This print route or shop page does not exist or is still under construction while we roll out new print-queue and counter features.",
  slug,
}) {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between overflow-hidden selection:bg-sky-500/30 selection:text-sky-200">
      {/* Subtle Ambient Glows */}
      <div className="pointer-events-none absolute -top-36 left-1/2 -translate-x-1/2 w-[560px] h-[560px] rounded-full bg-sky-500/10 blur-[130px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-[420px] h-[420px] rounded-full bg-amber-500/10 blur-[120px]" />

      {/* Top Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="flex items-center gap-3 text-left group cursor-pointer"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400 group-hover:scale-110 transition-transform" />
          <span className="text-sm font-semibold tracking-wider uppercase text-slate-200">
            QuickPrint Portal
          </span>
        </button>

        <div className="flex items-center gap-2 text-xs font-mono text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-full">
          <span>404</span>
          <span className="text-slate-600">/</span>
          <span>UNDER CONSTRUCTION</span>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-2xl mx-auto px-6 py-12 text-center flex flex-col items-center">
        <p className="text-xs font-mono uppercase tracking-[0.2em] text-sky-400 mb-3">
          Route Status • Page Not Found
        </p>

        <h1 className="text-7xl sm:text-8xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-white via-slate-200 to-slate-600 select-none">
          404
        </h1>

        <h2 className="mt-4 text-2xl sm:text-3xl font-bold tracking-tight text-white">
          Page Missing or Under Construction
        </h2>

        <p className="mt-4 text-sm sm:text-base text-slate-400 leading-relaxed max-w-xl">
          {message}
        </p>

        {slug && (
          <p className="mt-3 text-xs font-mono text-slate-400 bg-slate-900/90 px-3.5 py-1.5 rounded-full">
            Requested shop slug: <span className="text-sky-300">{slug}</span>
          </p>
        )}

        {/* Primary & Secondary Actions */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="px-6 py-3 rounded-xl bg-sky-500 text-slate-950 font-semibold text-sm hover:bg-sky-400 active:scale-[0.99] transition cursor-pointer"
          >
            Back to Home
          </button>

          <button
            type="button"
            onClick={() => navigate("/shop/login")}
            className="px-6 py-3 rounded-xl bg-slate-900 text-slate-200 font-medium text-sm hover:bg-slate-800 active:scale-[0.99] transition cursor-pointer"
          >
            Shop Login
          </button>

          <button
            type="button"
            onClick={() => navigate("/shop/register")}
            className="px-6 py-3 rounded-xl bg-transparent text-slate-400 font-medium text-sm hover:text-white transition cursor-pointer"
          >
            Register Shop
          </button>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span>Print Queue &amp; Counter Workflow • Official Notice</span>
        <span className="font-mono">HTTP 404 • BUILD IN PROGRESS</span>
      </footer>
    </div>
  );
}