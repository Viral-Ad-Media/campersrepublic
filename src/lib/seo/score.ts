/**
 * Rank Math style SEO analysis for a Markdown post.
 * Pure functions, so the editor (live score) and the server (publish gate, seed) share it.
 */
import { isAffiliateLink, isInternalLink, linkHost } from "./links";

export type TestStatus = "pass" | "warn" | "fail";

export type SeoTest = {
  id: string;
  label: string;
  status: TestStatus;
  message: string;
  points: number;
  max: number;
};

export type SeoGroup = { id: string; name: string; tests: SeoTest[] };

export type SeoInput = {
  title: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  excerpt?: string | null;
  slug: string;
  content: string;
  /** Comma separated, primary first (same format as Rank Math's rank_math_focus_keyword). */
  focusKeyword: string;
  coverImage?: string | null;
  coverAlt?: string | null;
  /** Primary keywords already used by other posts. */
  usedKeywords?: string[];
  siteHost?: string;
  /** Table of contents switched on for this post (default true). */
  showToc?: boolean;
};

export type SeoResult = {
  score: number;
  rating: "good" | "ok" | "bad" | "none";
  groups: SeoGroup[];
  stats: {
    words: number;
    primaryCount: number;
    primaryDensity: number;
    secondaryCount: number;
    secondaryDensity: number;
    h2: number;
    internalLinks: number;
    externalLinks: number;
    images: number;
  };
  primary: string;
  secondary: string;
};

export const GOOD_SCORE = 80;

export function parseKeywords(value: string | null | undefined): string[] {
  const seen = new Set<string>();
  return String(value ?? "")
    .split(",")
    .map((k) => k.replace(/\s+/g, " ").trim())
    .filter((k) => {
      const key = k.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 5);
}

export function ratingFor(score: number, hasKeyword = true): SeoResult["rating"] {
  if (!hasKeyword) return "none";
  return score >= GOOD_SCORE ? "good" : score >= 50 ? "ok" : "bad";
}

/* ---------- Markdown helpers ---------- */

type Heading = { level: number; text: string; line: number };

function withoutCode(md: string) {
  return md.replace(/```[\s\S]*?```/g, " ").replace(/`[^`]*`/g, " ");
}

function headingsOf(md: string): Heading[] {
  return withoutCode(md)
    .split("\n")
    .map((l, i) => ({ m: l.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/), i }))
    .filter((x) => x.m)
    .map(({ m, i }) => ({ level: m![1].length, text: plain(m![2]), line: i }));
}

function imagesOf(md: string) {
  return [...withoutCode(md).matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map((m) => ({ alt: m[1], src: m[2] }));
}

function linksOf(md: string) {
  const text = withoutCode(md);
  const links = [...text.matchAll(/(?<!!)\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)].map((m) => m[1]);
  const auto = [...text.matchAll(/<(https?:\/\/[^>\s]+)>/g)].map((m) => m[1]);
  return [...links, ...auto];
}

/** Visible text: what a reader sees once the Markdown is rendered. */
export function plain(md: string) {
  return withoutCode(md)
    .replace(/\[product[^\]]*\]/g, " ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, " ")
    .replace(/[|*_~>#]/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/[’‘]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(text: string) {
  return (text.match(/[a-z0-9]+(?:['-][a-z0-9]+)*/gi) ?? []).length;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function countPhrase(text: string, phrase: string) {
  if (!phrase) return 0;
  const p = phrase.split(/\s+/).filter(Boolean).map(escapeRe).join("\\s+");
  return (text.match(new RegExp(`(?<![a-z0-9])${p}(?![a-z0-9])`, "gi")) ?? []).length;
}

const has = (text: string | null | undefined, phrase: string) => !!phrase && countPhrase(plain(text ?? ""), phrase) > 0;

function paragraphsOf(md: string) {
  return withoutCode(md)
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter((b) => b && !/^(#{1,6}\s|\||[-*+]\s|\d+[.)]\s|!\[|<|\[product)/.test(b));
}

/** Section after the last H2, which is where the conclusion lives. */
function lastSection(md: string, headings: Heading[]) {
  const h2 = headings.filter((h) => h.level === 2);
  if (!h2.length) return "";
  return withoutCode(md).split("\n").slice(h2[h2.length - 1].line).join("\n");
}

const POWER_WORDS = [
  "best", "ultimate", "essential", "proven", "complete", "easy", "simple", "expert", "honest", "top",
  "must-have", "smart", "secret", "powerful", "perfect", "guaranteed", "free", "new", "amazing", "epic",
  "effortless", "instant", "insider", "definitive", "surprising", "stunning", "cozy", "comfortable", "affordable",
];
const SENTIMENT_WORDS = [
  "best", "better", "great", "love", "amazing", "awesome", "perfect", "favorite", "favourite", "happy",
  "comfortable", "cozy", "easy", "fun", "wonderful", "worst", "avoid", "mistakes", "never", "warning",
  "pros", "cons", "honest", "beautiful", "relaxing", "safe", "stress-free",
];
const hasWord = (text: string, list: string[]) => list.some((w) => countPhrase(text, w) > 0);

/* ---------- Analysis ---------- */

function test(id: string, label: string, max: number, ratio: number, message: string): SeoTest {
  const r = Math.max(0, Math.min(1, ratio));
  return { id, label, max, points: Math.round(max * r * 10) / 10, status: r >= 1 ? "pass" : r > 0 ? "warn" : "fail", message };
}

export function analyzeSeo(input: SeoInput): SeoResult {
  const [primary = "", secondary = ""] = parseKeywords(input.focusKeyword);
  const seoTitle = (input.seoTitle || input.title || "").trim();
  const description = (input.seoDescription || input.excerpt || "").trim();
  const content = input.content ?? "";
  const text = plain(content);
  const words = countWords(text);
  const headings = headingsOf(content);
  const subheadings = headings.filter((h) => h.level === 2 || h.level === 3);
  const h2 = headings.filter((h) => h.level === 2);
  const images = imagesOf(content);
  const links = linksOf(content);
  const internal = links.filter((l) => isInternalLink(l, input.siteHost));
  const external = links.filter((l) => !isInternalLink(l, input.siteHost) && linkHost(l));
  const dofollow = external.filter((l) => !isAffiliateLink(l));
  const primaryCount = countPhrase(text, primary);
  const secondaryCount = countPhrase(text, secondary);
  const density = words ? (primaryCount / words) * 100 : 0;
  const secondaryDensity = words ? (secondaryCount / words) * 100 : 0;
  const pct = (n: number) => `${n.toFixed(2)}%`;
  const kw = primary ? `"${primary}"` : "the focus keyword";
  const noKw = !primary;

  // Basic SEO (38)
  const opening = text.slice(0, Math.max(200, Math.ceil(text.length * 0.1)));
  const slugWords = primary.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const lengthRatio = words >= 2500 ? 1 : words >= 2000 ? 0.7 : words >= 1500 ? 0.6 : words >= 1000 ? 0.4 : words >= 600 ? 0.2 : 0;
  const tLen = seoTitle.length;
  const dLen = description.length;

  const basic: SeoTest[] = [
    test("kw-title", "Focus keyword in the SEO title", 8, !noKw && has(seoTitle, primary) ? 1 : 0,
      !noKw && has(seoTitle, primary) ? `Hurray! You're using ${kw} in the SEO title.` : `Add ${kw} to the SEO title.`),
    test("kw-description", "Focus keyword in the meta description", 4, !noKw && has(description, primary) ? 1 : 0,
      !noKw && has(description, primary) ? `${kw} is used in the meta description.` : `Add ${kw} to your SEO meta description.`),
    test("kw-url", "Focus keyword in the URL", 5, !noKw && slugWords && input.slug.includes(slugWords) ? 1 : 0,
      !noKw && slugWords && input.slug.includes(slugWords) ? `${kw} is used in the URL.` : `Use ${kw} in the URL (slug).`),
    test("kw-opening", "Focus keyword at the beginning of the content", 5, !noKw && countPhrase(opening, primary) > 0 ? 1 : 0,
      !noKw && countPhrase(opening, primary) > 0 ? `${kw} appears in the first 10% of the content.` : `Use ${kw} near the beginning of your content.`),
    test("kw-content", "Focus keyword in the content", 4, primaryCount > 0 ? 1 : 0,
      primaryCount > 0 ? `${kw} is found in the content.` : `${kw} doesn't appear in the content.`),
    test("length", "Content length", 8, lengthRatio,
      `Content is ${words} words long. ${lengthRatio >= 1 ? "Good job!" : words < 600 ? "Consider using at least 600 words." : "Rank Math gives full points at 2,500 words."}`),
    test("title-length", "SEO title length", 2, tLen >= 40 && tLen <= 60 ? 1 : tLen > 0 && tLen <= 70 ? 0.5 : 0,
      `SEO title is ${tLen} characters. ${tLen >= 40 && tLen <= 60 ? "Good length." : "Aim for 40 to 60 characters so Google doesn't cut it off."}`),
    test("description-length", "Meta description length", 2, dLen >= 120 && dLen <= 160 ? 1 : dLen >= 70 && dLen <= 180 ? 0.5 : 0,
      `Meta description is ${dLen} characters. ${dLen >= 120 && dLen <= 160 ? "Good length." : "Aim for 120 to 160 characters."}`),
  ];

  // Additional (33)
  const kwInSub = !noKw && subheadings.some((h) => has(h.text, primary));
  const alts = [...images.map((i) => i.alt), input.coverImage ? input.coverAlt ?? "" : ""];
  const kwInAlt = !noKw && alts.some((a) => has(a, primary));
  const densityRatio = noKw ? 0 : density >= 1 && density <= 2.5 ? 1 : density >= 0.5 && density < 1 ? 0.5 : density > 2.5 && density <= 3 ? 0.5 : 0;
  const used = (input.usedKeywords ?? []).map((k) => k.toLowerCase());
  const secSub = !!secondary && subheadings.some((h) => has(h.text, secondary));

  const additional: SeoTest[] = [
    test("kw-subheading", "Focus keyword in subheadings", 4, kwInSub ? 1 : 0,
      kwInSub ? `${kw} is in one or more subheadings (H2 or H3).` : `Use ${kw} in at least one H2 or H3 subheading.`),
    test("kw-alt", "Focus keyword in image alt text", 3, kwInAlt ? 1 : 0,
      kwInAlt ? `${kw} is used in an image alt attribute.` : `Add an image with ${kw} in its alt text (the featured image counts).`),
    test("density", "Keyword density", 6, densityRatio,
      noKw ? "Set a focus keyword to check density." :
        `Keyword density is ${pct(density)} (${primaryCount} times in ${words} words). ${densityRatio >= 1 ? "Great!" : density > 2.5 ? "That's too high; it looks like keyword stuffing. Aim for 1% to 2.5%." : "Aim for 1% to 2.5%."}`),
    test("url-length", "URL length", 2, input.slug.length <= 75 ? 1 : 0,
      `URL is ${input.slug.length} characters long. ${input.slug.length <= 75 ? "Kudos!" : "Keep it under 75 characters."}`),
    test("external-links", "Linking to external sources", 3, external.length ? 1 : 0,
      external.length ? `You're linking to ${external.length} external resource${external.length > 1 ? "s" : ""}.` : "Link out to at least one useful external resource."),
    test("dofollow", "External DoFollow link", 2, dofollow.length ? 1 : 0,
      dofollow.length ? "At least one external link is DoFollow." : "Add an external link that isn't an affiliate (sponsored) link."),
    test("internal-links", "Internal links", 4, internal.length ? 1 : 0,
      internal.length ? `You're linking to ${internal.length} other page${internal.length > 1 ? "s" : ""} on this site.` : "Add internal links to related guides on this site."),
    test("kw-unique", "Focus keyword not used before", 4, !noKw && !used.includes(primary.toLowerCase()) ? 1 : 0,
      noKw ? "Set a focus keyword." : used.includes(primary.toLowerCase()) ? `${kw} is already the focus keyword of another post.` : `You haven't used ${kw} as a focus keyword before.`),
    test("secondary-count", "Secondary keyword in the content", 3, !secondary ? 0 : secondaryCount >= 2 ? 1 : secondaryCount === 1 ? 0.5 : 0,
      !secondary ? "Add a secondary focus keyword after the primary one, separated by a comma." :
        `"${secondary}" appears ${secondaryCount} time${secondaryCount === 1 ? "" : "s"}${secondaryCount >= 2 ? "." : ". Use it at least twice."}`),
    test("secondary-subheading", "Secondary keyword in a subheading", 2, secSub ? 1 : 0,
      secSub ? `"${secondary}" is used in a subheading.` : secondary ? `Use "${secondary}" in an H2 or H3.` : "Add a secondary focus keyword."),
  ];

  // Title readability (8)
  const startsWith = !noKw && seoTitle.toLowerCase().indexOf(primary.toLowerCase()) >= 0 && seoTitle.toLowerCase().indexOf(primary.toLowerCase()) <= seoTitle.length / 2;
  const titleTests: SeoTest[] = [
    test("kw-title-start", "Focus keyword near the start of the SEO title", 3, startsWith ? 1 : 0,
      startsWith ? `${kw} is in the first half of the SEO title.` : `Move ${kw} closer to the beginning of the SEO title.`),
    test("title-power", "Power word in the title", 2, hasWord(seoTitle, POWER_WORDS) ? 1 : 0,
      hasWord(seoTitle, POWER_WORDS) ? "Your title contains a power word. Good!" : "Add a power word such as \"essential\", \"proven\" or \"complete\"."),
    test("title-number", "Number in the title", 2, /\d/.test(seoTitle) ? 1 : 0,
      /\d/.test(seoTitle) ? "You're using a number in the title." : "Titles with a number (like \"7 tips\") tend to get more clicks."),
    test("title-sentiment", "Positive or negative sentiment in the title", 1, hasWord(seoTitle, SENTIMENT_WORDS) ? 1 : 0,
      hasWord(seoTitle, SENTIMENT_WORDS) ? "Your title has a positive or negative sentiment." : "Add an emotional word (like \"best\", \"easy\" or \"mistakes\")."),
  ];

  // Content readability (21)
  const paragraphs = paragraphsOf(content).map((p) => countWords(plain(p)));
  const longest = paragraphs.length ? Math.max(...paragraphs) : 0;
  const conclusion = lastSection(content, headings);
  const hasH1 = headings.some((h) => h.level === 1);
  const productBoxes = (content.match(/^\[product id="\d+"\]\s*$/gm) ?? []).length;
  const mediaCount = images.length + productBoxes;
  const mediaRatio = mediaCount ? 1 : input.coverImage ? 0.5 : 0;
  const coverOk = !!input.coverImage && !!(input.coverAlt ?? "").trim();
  const readability: SeoTest[] = [
    test("toc", "Table of contents", 3, input.showToc !== false && h2.length >= 3 ? 1 : 0,
      input.showToc === false ? "The table of contents is switched off for this post. Turn it on in the Table of Contents box." :
        h2.length >= 3 ? "A table of contents is added automatically from your H2 headings." : "Add at least 3 H2 sections so a table of contents is generated."),
    test("short-paragraphs", "Short paragraphs", 4, longest <= 120 ? 1 : 0,
      longest <= 120 ? "You're using short, readable paragraphs." : `Your longest paragraph is ${longest} words. Keep paragraphs under 120 words.`),
    test("media", "Images or videos in the content", 4, mediaRatio,
      mediaCount ? `Your content has ${mediaCount} image${mediaCount > 1 ? "s" : ""} or product box${mediaCount > 1 ? "es" : ""}.` : input.coverImage ? "Only the featured image is set. Add an image or video inside the article." : "Add images or videos to the content."),
    test("featured-image", "Featured image with alt text", 4, coverOk ? 1 : input.coverImage ? 0.5 : 0,
      coverOk ? "The featured image has alt text." : input.coverImage ? "Add alt text to the featured image." : "Set a featured image."),
    test("kw-conclusion", "Focus keyword in the conclusion", 3, !noKw && countPhrase(plain(conclusion), primary) > 0 ? 1 : 0,
      !noKw && countPhrase(plain(conclusion), primary) > 0 ? `${kw} appears in the final section.` : `Mention ${kw} again in the final section.`),
    test("no-h1", "No extra H1 in the content", 3, hasH1 ? 0 : 1,
      hasH1 ? "Remove the H1 (#) from the content. The post title is already the H1." : "The post title is the only H1. Good."),
  ];

  const groups: SeoGroup[] = [
    { id: "basic", name: "Basic SEO", tests: basic },
    { id: "additional", name: "Additional", tests: additional },
    { id: "title", name: "Title Readability", tests: titleTests },
    { id: "content", name: "Content Readability", tests: readability },
  ];
  const score = noKw ? 0 : Math.round(groups.flatMap((g) => g.tests).reduce((s, t) => s + t.points, 0));

  return {
    score,
    rating: ratingFor(score, !noKw),
    groups,
    primary,
    secondary,
    stats: {
      words,
      primaryCount,
      primaryDensity: Math.round(density * 100) / 100,
      secondaryCount,
      secondaryDensity: Math.round(secondaryDensity * 100) / 100,
      h2: h2.length,
      internalLinks: internal.length,
      externalLinks: external.length,
      images: mediaCount,
    },
  };
}

/** Headings for the auto table of contents. Matches the ids rehype adds on the post page. */
export function tocOf(md: string) {
  return headingsOf(md)
    .filter((h) => h.level === 2)
    .map((h) => ({ text: h.text, id: slugifyHeading(h.text) }));
}

export function slugifyHeading(text: string) {
  return text
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
