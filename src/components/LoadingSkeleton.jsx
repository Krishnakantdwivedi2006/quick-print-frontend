/** Shared loading placeholder for routes, panels, and individual controls. */
export default function LoadingSkeleton({ variant = "panel", label = "Loading content" }) {
  if (variant === "page") return (
    <main className="qp-skeleton-page" role="status" aria-label={label}>
      <span className="qp-skeleton-mark" aria-hidden="true" />
      <span className="qp-skeleton-line qp-skeleton-line-wide" aria-hidden="true" />
      <span className="qp-skeleton-line" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </main>
  );

  if (variant === "row") return (
    <div className="qp-skeleton-row" role="status" aria-label={label}>
      <span className="qp-skeleton-mark" aria-hidden="true" />
      <span className="qp-skeleton-line qp-skeleton-line-wide" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );

  return (
    <section className="qp-skeleton-panel" role="status" aria-label={label}>
      <span className="qp-skeleton-line qp-skeleton-line-wide" aria-hidden="true" />
      <span className="qp-skeleton-line" aria-hidden="true" />
      <span className="qp-skeleton-line qp-skeleton-line-short" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </section>
  );
}
