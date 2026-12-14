import type { Metadata, Viewport } from "next";
import { SITE } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(SITE.url),
    title: { default: `${s.siteTitle}: ${s.tagline}`, template: `%s ${s.titleSeparator} ${s.siteTitle}` },
    description: s.siteDescription,
    applicationName: s.siteTitle,
    openGraph: { siteName: s.siteTitle, type: "website", locale: "en_US" },
    twitter: { card: "summary_large_image" },
    robots: s.discourageSearch ? { index: false, follow: false } : undefined,
  };
}

export const viewport: Viewport = { themeColor: "#24422b" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
