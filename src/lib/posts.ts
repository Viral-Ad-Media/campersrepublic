import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { affiliateProducts, categories, posts, postTags, tags } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { productIdsIn } from "./shortcodes";

export const POSTS_TAG = "posts";

const listColumns = {
  id: posts.id,
  slug: posts.slug,
  title: posts.title,
  excerpt: posts.excerpt,
  coverImage: posts.coverImage,
  publishedAt: posts.publishedAt,
  updatedAt: posts.updatedAt,
  categorySlug: categories.slug,
  categoryName: categories.name,
  readingMinutes: sql<number>`greatest(1, round(coalesce(array_length(regexp_split_to_array(trim(${posts.content}), '\\s+'), 1), 0) / 230.0))`.mapWith(Number),
};

export type PostSummary = {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string | null;
  publishedAt: Date | null;
  updatedAt: Date;
  categorySlug: string | null;
  categoryName: string | null;
  readingMinutes: number;
};

// unstable_cache serialises to JSON, so revive Date fields.
const revive = <T extends { publishedAt: Date | null; updatedAt: Date }>(
  p: T,
): T => ({
  ...p,
  publishedAt: p.publishedAt ? new Date(p.publishedAt) : null,
  updatedAt: new Date(p.updatedAt),
});

const cached = <A extends unknown[], R>(
  fn: (...a: A) => Promise<R>,
  key: string,
) => unstable_cache(fn, [key], { tags: [POSTS_TAG], revalidate: 86400 });

export const getPublishedPosts = cached(
  async (limit?: number): Promise<PostSummary[]> => {
    const q = db
      .select(listColumns)
      .from(posts)
      .leftJoin(categories, eq(posts.categoryId, categories.id))
      .where(and(eq(posts.status, "published"), eq(posts.type, "post")))
      .orderBy(desc(posts.publishedAt));
    return limit ? q.limit(limit) : q;
  },
  "published-posts",
);

export const getPostsByCategory = cached(
  async (categorySlug: string): Promise<PostSummary[]> =>
    db
      .select(listColumns)
      .from(posts)
      .innerJoin(categories, eq(posts.categoryId, categories.id))
      .where(
        and(eq(posts.status, "published"), eq(posts.type, "post"), eq(categories.slug, categorySlug)),
      )
      .orderBy(desc(posts.publishedAt)),
  "posts-by-category",
);

export const getPublishedPost = cached(async (slug: string) => {
  const [row] = await db
    .select({
      ...listColumns,
      type: posts.type,
      content: posts.content,
      coverAlt: posts.coverAlt,
      showToc: posts.showToc,
      seoTitle: posts.seoTitle,
      seoDescription: posts.seoDescription,
    })
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(and(eq(posts.slug, slug), eq(posts.status, "published")))
    .limit(1);
  if (!row) return null;
  const postTagRows = await db
    .select({ slug: tags.slug, name: tags.name })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .where(eq(postTags.postId, row.id))
    .orderBy(tags.name);
  const ids = productIdsIn(row.content);
  const productRows = ids.length ? await db.select().from(affiliateProducts).where(inArray(affiliateProducts.id, ids)) : [];
  const products = Object.fromEntries(productRows.map(({ createdAt: _c, updatedAt: _u, ...p }) => [p.id, p]));
  return { ...row, tags: postTagRows, products };
}, "published-post");

export const getTagWithPosts = cached(async (tagSlug: string) => {
  const [tag] = await db.select().from(tags).where(eq(tags.slug, tagSlug)).limit(1);
  if (!tag) return null;
  const rows: PostSummary[] = await db
    .select(listColumns)
    .from(posts)
    .innerJoin(postTags, eq(postTags.postId, posts.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .where(and(eq(postTags.tagId, tag.id), eq(posts.status, "published"), eq(posts.type, "post")))
    .orderBy(desc(posts.publishedAt));
  return { tag, posts: rows };
}, "tag-posts");

export const getCategories = cached(
  async () =>
    db
      .select({
        id: categories.id,
        slug: categories.slug,
        name: categories.name,
        description: categories.description,
        count: sql<number>`count(${posts.id}) filter (where ${posts.status} = 'published' and ${posts.type} = 'post')`.mapWith(Number),
      })
      .from(categories)
      .leftJoin(posts, eq(posts.categoryId, categories.id))
      .groupBy(categories.id)
      .orderBy(categories.name),
  "categories",
);

export async function loadPosts(limit?: number) {
  return (await getPublishedPosts(limit)).map(revive);
}
export async function loadCategoryPosts(slug: string) {
  return (await getPostsByCategory(slug)).map(revive);
}
export async function loadPost(slug: string) {
  const p = await getPublishedPost(slug);
  return p ? revive(p) : null;
}
export async function loadTag(slug: string) {
  const t = await getTagWithPosts(slug);
  return t ? { tag: t.tag, posts: t.posts.map(revive) } : null;
}
