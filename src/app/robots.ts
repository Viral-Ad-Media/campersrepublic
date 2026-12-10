import type { MetadataRoute } from "next";
import { SITE } from "@/lib/format";
import { getSettings } from "@/lib/settings";

// Crawlers fetch this constantly. It only changes with the settings, which are cached and
// refreshed when the admin saves them, so it does not need to run on every request.
export const revalidate = 86400;

export default async function robots(): Promise<MetadataRoute.Robots> {
  const s = await getSettings();
  return {
    rules: s.discourageSearch
      ? { userAgent: "*", disallow: "/" }
      : { userAgent: "*", allow: "/", disallow: ["/admin", "/login", "/api/"] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
