/** Hosts whose links are paid/affiliate links. They get rel="sponsored nofollow". */
const AFFILIATE_HOSTS = [
  "amazon.",
  "amzn.to",
  "amzn.com",
  "shareasale.com",
  "awin1.com",
  "avantlink.com",
  "go.skimresources.com",
  "click.linksynergy.com",
  "anrdoezrs.net",
  "jdoqocy.com",
  "tkqlhce.com",
  "dpbolvw.net",
  "kqzyfj.com",
];

export function linkHost(href: string): string | null {
  if (!/^https?:\/\//i.test(href)) return null;
  try {
    return new URL(href).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function isAffiliateLink(href: string) {
  const host = linkHost(href);
  return !!host && AFFILIATE_HOSTS.some((h) => (h.endsWith(".") ? host.startsWith(h) || host.includes(`.${h}`) : host === h || host.endsWith(`.${h}`)));
}

export function isInternalLink(href: string, siteHost?: string) {
  if (href.startsWith("/") && !href.startsWith("//")) return true;
  if (href.startsWith("#")) return false;
  const host = linkHost(href);
  return !!host && !!siteHost && host === siteHost.replace(/^www\./, "");
}
