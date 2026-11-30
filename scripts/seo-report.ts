/** Prints the Rank Math style score of every /content post. Usage: npx tsx scripts/seo-report.ts [slug] */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { analyzeSeo, parseKeywords } from "../src/lib/seo/score";

const dir = path.join(process.cwd(), "content", "posts");
const only = process.argv[2];
const posts = readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => {
  const { data, content } = matter(readFileSync(path.join(dir, f), "utf8"));
  return { slug: f.replace(/\.md$/, ""), data, content };
});
for (const p of posts) {
  if (only && p.slug !== only) continue;
  const a = analyzeSeo({
    title: p.data.title, seoTitle: p.data.seoTitle, seoDescription: p.data.seoDescription, excerpt: p.data.excerpt,
    slug: p.slug, content: p.content, focusKeyword: p.data.focusKeyword ?? "", coverImage: p.data.cover, coverAlt: p.data.coverAlt,
    showToc: p.data.toc !== false, siteHost: "campersrepublic.com",
    usedKeywords: posts.filter((x) => x.slug !== p.slug).map((x) => parseKeywords(x.data.focusKeyword)[0]).filter(Boolean) as string[],
  });
  const fails = a.groups.flatMap((g) => g.tests).filter((t) => t.status !== "pass").map((t) => `${t.id}(${t.points}/${t.max})`);
  console.log(`${String(a.score).padStart(3)}  ${p.slug}  [${a.primary} | ${a.secondary}] words=${a.stats.words} kw=${a.stats.primaryCount} (${a.stats.primaryDensity}%) sec=${a.stats.secondaryCount}  ${fails.join(" ")}`);
}
