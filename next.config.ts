import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Vercel bills each generated image variant. Keep a variant for 31 days once it has
    // been made. The default is far shorter, so the same images were regenerated all month.
    minimumCacheTTL: 2678400,
  },
  // Trailing slashes are removed by the last redirect below instead, so old WordPress URLs
  // ("/2022/09/17/slug/") reach their page in one hop rather than two.
  skipTrailingSlashRedirect: true,
  // Media Library uploads go through server actions. Vercel caps request bodies at 4.5 MB.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return {
      // Old WordPress / Rank Math / Yoast / core sitemap URLs that Google still has on file.
      // They serve the current sitemap directly (200, no redirect), so crawlers get valid XML.
      beforeFiles: [
        { source: "/sitemap_index.xml", destination: "/sitemap.xml" },
        { source: "/wp-sitemap.xml", destination: "/sitemap.xml" },
        { source: "/:name(wp-sitemap-.+)\\.xml", destination: "/sitemap.xml" },
        { source: "/:name([a-z_]+-sitemap\\d*)\\.xml", destination: "/sitemap.xml" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      // The Vercel address must not compete with the real domain in search results.
      {
        source: "/:path*",
        has: [{ type: "host", value: "campersrepublic.vercel.app" }],
        destination: "https://www.campersrepublic.com/:path*",
        permanent: true,
      },
      // Old WordPress date permalinks (with or without the trailing slash) -> flat slugs, in one hop
      {
        source: "/:year(\\d{4})/:month(\\d{2})/:day(\\d{2})/:slug/",
        destination: "/:slug",
        permanent: true,
      },
      { source: "/category/:slug/", destination: "/:slug", permanent: true },
      // Old WordPress date permalinks -> flat slugs
      {
        source: "/:year(\\d{4})/:month(\\d{2})/:day(\\d{2})/:slug",
        destination: "/:slug",
        permanent: true,
      },
      { source: "/category/:slug", destination: "/:slug", permanent: true },
      { source: "/wp-admin/:path*", destination: "/admin", permanent: false },
      { source: "/wp-login.php", destination: "/login", permanent: false },
      // Everything else: drop the trailing slash (what Next.js does by default).
      { source: "/:path+/", destination: "/:path+", permanent: true },
    ];
  },
};

export default nextConfig;
