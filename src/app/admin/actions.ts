"use server";

import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { postTags, posts, tags } from "@/db/schema";
import { auth } from "@/lib/auth";
import { POSTS_TAG } from "@/lib/posts";
import { analyzeSeo, parseKeywords, type SeoTest } from "@/lib/seo/score";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { SITE } from "@/lib/format";
import { SLUG_RE as SLUG, slugify } from "@/lib/slug";


const PostInput = z.object({
  type: z.enum(["post", "page"]),
  intent: z.enum(["draft", "pending", "publish", "update"]),
  title: z.string().trim().min(1, "Add a title.").max(200),
  slug: z.string().trim().toLowerCase().max(90),
  excerpt: z.string().trim().max(400),
  content: z.string().max(200_000),
  coverImage: z
    .string()
    .trim()
    .refine((v) => v === "" || (v.startsWith("/") && !v.startsWith("//")) || v.startsWith("https://"), "Featured image must be a /path or https:// URL."),
  coverAlt: z.string().trim().max(200),
  categoryId: z.coerce.number().int().optional(),
  tags: z.string().max(1000),
  seoTitle: z.string().trim().max(200),
  seoDescription: z.string().trim().max(400),
  focusKeyword: z.string().trim().max(300),
  publishedAt: z.string().trim(),
  showToc: z.string().optional(),
});

export type FormState = { error?: string; failed?: string[] } | undefined;

export async function usedKeywords(excludeId: number | null) {
  const rows = await db
    .select({ id: posts.id, focusKeyword: posts.focusKeyword })
    .from(posts)
    .where(and(ne(posts.status, "trash"), excludeId ? ne(posts.id, excludeId) : undefined));
  return rows.map((r) => parseKeywords(r.focusKeyword)[0]).filter(Boolean) as string[];
}

async function setPostTags(postId: number, raw: string) {
  const names = [...new Set(raw.split(",").map((t) => t.trim()).filter(Boolean))].slice(0, 20);
  await db.delete(postTags).where(eq(postTags.postId, postId));
  if (!names.length) return;
  const wanted = names.map((name) => ({ name, slug: slugify(name) }));
  const valid = wanted.filter((t) => t.slug);
  await db.insert(tags).values(valid).onConflictDoNothing();
  const rows = await db.select({ id: tags.id }).from(tags).where(inArray(tags.slug, valid.map((t) => t.slug)));
  if (rows.length) await db.insert(postTags).values(rows.map((r) => ({ postId, tagId: r.id }))).onConflictDoNothing();
}

export async function savePost(id: number | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireStaff();
  const raw = Object.fromEntries(formData);
  const parsed = PostInput.safeParse({ ...raw, categoryId: raw.categoryId || undefined });
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join(" ") };
  const v = parsed.data;
  const slug = v.slug || (slugify(v.title));
  if (!SLUG.test(slug)) return { error: "The permalink may only contain a-z, 0-9 and dashes." };

  const [existing] = id ? await db.select().from(posts).where(eq(posts.id, id)) : [];
  if (id && !existing) return { error: "This item no longer exists." };

  const status =
    v.intent === "publish" ? "published" : v.intent === "pending" ? "pending" : v.intent === "draft" ? "draft" : (existing?.status ?? "draft");

  const settings = await getSettings();
  const seo = analyzeSeo({
    ...v,
    slug,
    showToc: v.showToc === "on",
    usedKeywords: await usedKeywords(id),
    siteHost: new URL(SITE.url).hostname,
  });

  // Rank Math gate: blog posts can't go live below the minimum score.
  if (v.type === "post" && status === "published" && seo.score < settings.minSeoScore) {
    const failed = seo.groups.flatMap((g) => g.tests).filter((t: SeoTest) => t.status !== "pass").map((t) => t.label);
    return {
      error: `Not published. This post's SEO score is ${seo.primary ? seo.score : "N/A"} / 100 and the minimum to publish is ${settings.minSeoScore}. Fix the items in the Rank Math panel, or Save Draft.`,
      failed,
    };
  }

  const when = v.publishedAt ? new Date(v.publishedAt) : null;
  const values = {
    type: v.type,
    title: v.title,
    slug,
    excerpt: v.excerpt,
    content: v.content,
    coverImage: v.coverImage || null,
    coverAlt: v.coverAlt,
    categoryId: v.type === "post" ? (v.categoryId ?? null) : null,
    status,
    seoTitle: v.seoTitle || null,
    seoDescription: v.seoDescription || null,
    focusKeyword: parseKeywords(v.focusKeyword).join(","),
    showToc: v.showToc === "on",
    seoScore: seo.score,
    editedInAdmin: true,
    updatedAt: new Date(),
    publishedAt:
      when && !Number.isNaN(when.getTime())
        ? when
        : (existing?.publishedAt ?? (status === "published" ? new Date() : null)),
  };

  let postId = id;
  try {
    if (id) {
      await db.update(posts).set(values).where(eq(posts.id, id));
    } else {
      const [row] = await db.insert(posts).values({ ...values, authorId: session.user.id }).returning();
      postId = row.id;
    }
  } catch (e) {
    if (String(e).includes("unique") || String((e as { cause?: unknown }).cause).includes("unique")) {
      return { error: `The permalink "${slug}" is already used by another post or page.` };
    }
    throw e;
  }
  if (v.type === "post") await setPostTags(postId!, v.tags);

  updateTag(POSTS_TAG);
  const base = v.type === "page" ? "/admin/pages" : "/admin/posts";
  redirect(`${base}/${postId}?message=${id ? (status === "published" && existing?.status !== "published" ? "published" : "updated") : status === "published" ? "published" : "saved"}`);
}

async function setStatus(ids: number[], status: "draft" | "published" | "trash") {
  if (!ids.length) return;
  if (status === "published") {
    // Only publish posts that already meet the minimum SEO score.
    const { minSeoScore } = await getSettings();
    const rows = await db.select({ id: posts.id, type: posts.type, seoScore: posts.seoScore }).from(posts).where(inArray(posts.id, ids));
    ids = rows.filter((r) => r.type === "page" || r.seoScore >= minSeoScore).map((r) => r.id);
    if (!ids.length) return 0;
  }
  await db.update(posts).set({ status, updatedAt: new Date(), editedInAdmin: true }).where(inArray(posts.id, ids));
  if (status === "published") {
    // Keep original publish dates; fill in missing ones.
    await db.update(posts).set({ publishedAt: new Date() }).where(and(inArray(posts.id, ids), isNull(posts.publishedAt)));
  }
  updateTag(POSTS_TAG);
  return ids.length;
}

export async function trashPost(id: number, type: "post" | "page") {
  await requireStaff();
  await setStatus([id], "trash");
  redirect(`/admin/${type}s?message=trashed`);
}

export async function restorePost(id: number, type: "post" | "page") {
  await requireStaff();
  await setStatus([id], "draft");
  redirect(`/admin/${type}s?post_status=trash&message=restored`);
}

export async function deletePostForever(id: number, type: "post" | "page") {
  await requireStaff();
  await db.delete(posts).where(and(eq(posts.id, id), eq(posts.status, "trash")));
  updateTag(POSTS_TAG);
  redirect(`/admin/${type}s?post_status=trash&message=deleted`);
}

export async function bulkPosts(type: "post" | "page", formData: FormData) {
  await requireStaff();
  const action = String(formData.get("bulk") || formData.get("bulk2") || "");
  const ids = formData.getAll("ids").map(Number).filter(Number.isInteger);
  const back = String(formData.get("back") || `/admin/${type}s`);
  const sep = back.includes("?") ? "&" : "?";
  if (!ids.length || !action) redirect(back);
  if (action === "delete") {
    await db.delete(posts).where(and(inArray(posts.id, ids), eq(posts.status, "trash")));
    updateTag(POSTS_TAG);
    redirect(`${back}${sep}message=deleted`);
  }
  if (action === "trash" || action === "draft" || action === "published") {
    const n = await setStatus(ids, action);
    if (action === "published" && n !== ids.length) redirect(`${back}${sep}message=publish-blocked`);
    redirect(`${back}${sep}message=${action === "trash" ? "trashed" : "updated"}`);
  }
  if (action === "restore") {
    await setStatus(ids, "draft");
    redirect(`${back}${sep}message=restored`);
  }
  redirect(back);
}

export async function quickDraft(formData: FormData) {
  const session = await requireStaff();
  const title = String(formData.get("title") ?? "").trim().slice(0, 200);
  const content = String(formData.get("content") ?? "").slice(0, 20000);
  if (!title) redirect("/admin?message=quick-draft-empty");
  let slug = (slugify(title)) || `draft-${Date.now()}`;
  const [clash] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug));
  if (clash) slug = `${slug}-${Date.now().toString(36)}`;
  await db.insert(posts).values({ type: "post", title, slug, content, status: "draft", authorId: session.user.id, editedInAdmin: true });
  redirect("/admin?message=quick-draft");
}

export async function signOut() {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}
