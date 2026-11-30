import type { AffiliateProduct } from "@/db/schema";

export type ProductBoxData = Pick<
  AffiliateProduct,
  "name" | "image" | "url" | "price" | "rating" | "badge" | "description" | "pros" | "cons" | "buttonText" | "layout" | "accentColor" | "buttonColor" | "sponsored"
>;

const HEX = /^#[0-9a-f]{6}$/i;
const safeColor = (c: string, fallback: string) => (HEX.test(c) ? c : fallback);
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) || (u.startsWith("/") && !u.startsWith("//")) ? u : "#");
const lines = (v: string) => v.split("\n").map((l) => l.trim()).filter(Boolean);

function Stars({ rating }: { rating: number }) {
  if (!rating) return null;
  const value = Math.max(0, Math.min(50, rating)) / 10;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-neutral-600" aria-label={`Rated ${value} out of 5`}>
      <span className="relative inline-block leading-none tracking-[2px] text-neutral-300" aria-hidden>
        ★★★★★
        <span className="absolute inset-0 overflow-hidden text-amber-500" style={{ width: `${(value / 5) * 100}%` }}>★★★★★</span>
      </span>
      {value.toFixed(1)}
    </span>
  );
}

/** Affiliate product box. The image and button both link to the product URL. */
export function ProductBox({ p }: { p: ProductBoxData }) {
  const accent = safeColor(p.accentColor, "#d9772b");
  const button = safeColor(p.buttonColor, "#2f5638");
  const href = safeUrl(p.url);
  const rel = p.sponsored ? "sponsored nofollow noopener" : "noopener";
  const pros = lines(p.pros);
  const cons = lines(p.cons);
  const img = p.image ? (
    <a href={href} target="_blank" rel={rel} className="block h-full w-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.image} alt={p.name} loading="lazy" className="mx-auto h-full max-h-56 w-full rounded-lg object-contain" />
    </a>
  ) : null;
  const cta = (
    <a
      href={href}
      target="_blank"
      rel={rel}
      className="inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-bold text-white no-underline shadow-sm transition hover:brightness-110"
      style={{ backgroundColor: button }}
    >
      {p.buttonText || "Check price"} →
    </a>
  );

  if (p.layout === "compact") {
    return (
      <div className="not-prose my-6 flex items-center gap-4 rounded-xl border bg-white p-3" style={{ borderColor: accent }}>
        {p.image && <div className="h-16 w-16">{img}</div>}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-neutral-900">{p.name}</p>
          <div className="flex flex-wrap items-center gap-2"><Stars rating={p.rating} />{p.price && <span className="text-sm font-semibold">{p.price}</span>}</div>
        </div>
        {cta}
      </div>
    );
  }

  const card = p.layout === "card";
  return (
    <div className="not-prose relative my-8 overflow-hidden rounded-2xl border-2 bg-white shadow-sm" style={{ borderColor: accent }}>
      {p.badge && (
        <span className="absolute left-0 top-0 rounded-br-xl px-3 py-1 text-xs font-bold uppercase tracking-wide text-white" style={{ backgroundColor: accent }}>
          {p.badge}
        </span>
      )}
      <div className={card ? "p-5 pt-9 text-center" : "grid gap-5 p-5 pt-9 sm:grid-cols-[200px_1fr]"}>
        {img && <div className={card ? "mx-auto mb-4 h-48 w-full max-w-xs overflow-hidden" : "flex h-48 min-w-0 items-center overflow-hidden sm:h-full sm:max-h-64"}>{img}</div>}
        <div className="min-w-0">
          <p className="font-serif text-xl font-bold text-neutral-900">{p.name}</p>
          <div className={`mt-1 flex flex-wrap items-center gap-3 ${card ? "justify-center" : ""}`}>
            <Stars rating={p.rating} />
            {p.price && <span className="font-semibold text-neutral-800">{p.price}</span>}
          </div>
          {p.description && <p className="mt-3 text-[15px] leading-relaxed text-neutral-700">{p.description}</p>}
          {(pros.length > 0 || cons.length > 0) && (
            <div className={`mt-4 grid gap-4 text-left text-sm sm:grid-cols-2`}>
              {pros.length > 0 && (
                <div>
                  <p className="font-semibold text-green-700">Pros</p>
                  <ul className="mt-1 space-y-1">{pros.map((x) => <li key={x} className="flex gap-1.5"><span className="text-green-600">✓</span>{x}</li>)}</ul>
                </div>
              )}
              {cons.length > 0 && (
                <div>
                  <p className="font-semibold text-red-700">Cons</p>
                  <ul className="mt-1 space-y-1">{cons.map((x) => <li key={x} className="flex gap-1.5"><span className="text-red-600">✕</span>{x}</li>)}</ul>
                </div>
              )}
            </div>
          )}
          <div className="mt-5">{cta}</div>
        </div>
      </div>
    </div>
  );
}
