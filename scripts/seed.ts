/**
 * Loads categories, posts, tags and bundled images from /content into the database.
 * Usage: npm run db:seed                (overwrites posts with the /content versions)
 *        tsx scripts/seed.ts --missing-only   (used on every Vercel build)
 *
 * --missing-only inserts posts that aren't in the DB yet, and refreshes a seeded post only when
 * its file has a higher `revision` AND nobody has edited it in /admin. Admin edits are never overwritten.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { eq, inArray } from "drizzle-orm";
import { Pool } from "pg";
import * as schema from "../src/db/schema";
import { analyzeSeo, parseKeywords } from "../src/lib/seo/score";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const isNeon = /\.neon\.(tech|build)/.test(url);
const pool = isNeon ? null : new Pool({ connectionString: url });
const db = isNeon ? drizzleNeon(neon(url), { schema }) : drizzlePg(pool!, { schema });

const root = path.join(process.cwd(), "content");
const missingOnly = process.argv.includes("--missing-only");
const siteHost = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://campersrepublic.com").hostname;
const slugify = (v: string) => v.toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function main() {
  const cats: { slug: string; name: string; description: string }[] = JSON.parse(
    readFileSync(path.join(root, "categories.json"), "utf8"),
  );
  for (const c of cats) {
    await db
      .insert(schema.categories)
      .values(c)
      .onConflictDoUpdate({ target: schema.categories.slug, set: { name: c.name, description: c.description } });
  }
  const catRows = await db.select().from(schema.categories);
  const catId = new Map(catRows.map((c) => [c.slug, c.id]));

  // Register bundled images in the Media Library (no bytes; they're served from /public).
  const imgDir = path.join(process.cwd(), "public", "images");
  const images = [
    ...readdirSync(imgDir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => `/images/${f}`),
    ...readdirSync(path.join(imgDir, "posts")).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => `/images/posts/${f}`),
  ];
  for (const u of images) {
    const filename = path.basename(u);
    await db
      .insert(schema.media)
      .values({ url: u, filename, mime: /\.png$/i.test(u) ? "image/png" : /\.webp$/i.test(u) ? "image/webp" : "image/jpeg", alt: "" })
      .onConflictDoNothing();
  }

  const files = readdirSync(path.join(root, "posts")).filter((f) => f.endsWith(".md"));
  const parsed = files.map((f) => {
    const { data, content } = matter(readFileSync(path.join(root, "posts", f), "utf8"));
    return { data, content: content.trim(), slug: (data.slug ?? f.replace(/\.md$/, "")) as string };
  });
  const primaries = parsed.map((p) => ({ slug: p.slug, kw: parseKeywords(p.data.focusKeyword)[0]?.toLowerCase() }));

  for (const { data, content, slug } of parsed) {
    const revision = Number(data.revision ?? 1);
    const base = {
      slug,
      title: data.title as string,
      excerpt: (data.excerpt ?? "") as string,
      content,
      coverImage: (data.cover ?? null) as string | null,
      coverAlt: (data.coverAlt ?? "") as string,
      categoryId: catId.get(data.category) ?? null,
      seoTitle: (data.seoTitle ?? null) as string | null,
      seoDescription: (data.seoDescription ?? null) as string | null,
      focusKeyword: parseKeywords(data.focusKeyword).join(","),
      showToc: data.toc !== false,
    };
    const { score } = analyzeSeo({
      ...base,
      usedKeywords: primaries.filter((p) => p.slug !== slug && p.kw).map((p) => p.kw!),
      siteHost,
    });
    const values = {
      ...base,
      type: "post" as const,
      status: "published" as const,
      seoScore: score,
      seedRevision: revision,
      editedInAdmin: false,
      publishedAt: data.date ? new Date(data.date) : new Date(),
      updatedAt: data.updated ? new Date(data.updated) : new Date(),
    };

    const [existing] = await db
      .select({ id: schema.posts.id, seedRevision: schema.posts.seedRevision, editedInAdmin: schema.posts.editedInAdmin })
      .from(schema.posts)
      .where(eq(schema.posts.slug, slug));

    let postId: number;
    if (!existing) {
      const [row] = await db.insert(schema.posts).values(values).returning();
      postId = row.id;
      console.log(`inserted  ${slug} (SEO ${score})`);
    } else if (!missingOnly || (!existing.editedInAdmin && existing.seedRevision < revision)) {
      await db.update(schema.posts).set(values).where(eq(schema.posts.id, existing.id));
      postId = existing.id;
      console.log(`updated   ${slug} to revision ${revision} (SEO ${score})`);
    } else {
      console.log(`kept      ${slug}${existing.editedInAdmin ? " (edited in admin)" : ""}`);
      continue;
    }

    const tagNames: string[] = Array.isArray(data.tags) ? data.tags.map(String) : [];
    await db.delete(schema.postTags).where(eq(schema.postTags.postId, postId));
    if (tagNames.length) {
      const wanted = tagNames.map((name) => ({ name, slug: slugify(name) }));
      await db.insert(schema.tags).values(wanted).onConflictDoNothing();
      const rows = await db.select({ id: schema.tags.id }).from(schema.tags).where(inArray(schema.tags.slug, wanted.map((t) => t.slug)));
      await db.insert(schema.postTags).values(rows.map((r) => ({ postId, tagId: r.id }))).onConflictDoNothing();
    }
    if (base.coverImage && base.coverAlt) {
      await db.update(schema.media).set({ alt: base.coverAlt }).where(eq(schema.media.url, base.coverImage));
    }
  }
  await pool?.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
