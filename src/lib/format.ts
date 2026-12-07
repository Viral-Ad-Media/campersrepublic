/** The production address Google should index. campersrepublic.com (no www) 308-redirects here. */
export const PRODUCTION_URL = "https://www.campersrepublic.com";

/**
 * Canonical site URL for sitemaps, robots.txt, canonical tags and JSON-LD.
 * A *.vercel.app value (or none) falls back to the production domain, so a stale
 * NEXT_PUBLIC_SITE_URL can never put the Vercel address in front of Google.
 * Local development (localhost) keeps its own URL.
 */
function siteUrl() {
  const raw = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/+$/, "");
  if (!raw) return PRODUCTION_URL;
  try {
    const host = new URL(raw).hostname;
    if (host.endsWith(".vercel.app")) return PRODUCTION_URL;
    // The apex redirects to www, so never emit it.
    if (host === "campersrepublic.com") return PRODUCTION_URL;
    return raw;
  } catch {
    return PRODUCTION_URL;
  }
}

export const SITE = {
  name: "Campers Republic",
  url: siteUrl(),
  description:
    "Practical camping guides, gear advice and checklists for tent campers, RVers and glampers.",
};

export function formatDate(d: Date | null) {
  if (!d) return "";
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function readingTime(markdown: string) {
  const words = markdown.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}
