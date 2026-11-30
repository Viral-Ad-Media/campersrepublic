import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliateProducts, categories, postTags, posts, tags } from "@/db/schema";
import { SITE } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { trashPost, usedKeywords } from "./actions";
import { PostEditor, type EditorPost } from "./post-editor";
import { Notice, PageTitle } from "./ui";

const MSG: Record<string, string> = {
  saved: "Draft saved.",
  updated: "updated.",
  published: "published.",
};

export async function EditorPage({ type, id, message }: { type: "post" | "page"; id?: string; message?: string }) {
  await requireStaff();
  const label = type === "page" ? "Page" : "Post";
  let editorPost: EditorPost | undefined;
  if (id) {
    const n = Number(id);
    if (!Number.isInteger(n)) notFound();
    const [p] = await db.select().from(posts).where(and(eq(posts.id, n), eq(posts.type, type)));
    if (!p || p.status === "trash") notFound();
    const t = await db.select({ name: tags.name }).from(postTags).innerJoin(tags, eq(tags.id, postTags.tagId)).where(eq(postTags.postId, n));
    editorPost = {
      id: p.id,
      type: p.type,
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt,
      content: p.content,
      coverImage: p.coverImage,
      coverAlt: p.coverAlt,
      categoryId: p.categoryId,
      status: p.status,
      seoTitle: p.seoTitle,
      seoDescription: p.seoDescription,
      focusKeyword: p.focusKeyword,
      showToc: p.showToc,
      publishedAt: p.publishedAt?.toISOString() ?? null,
      tags: t.map((x) => x.name).join(", "),
    };
  }
  const [cats, used, s, products] = await Promise.all([
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(categories.name),
    usedKeywords(editorPost?.id ?? null),
    getSettings(),
    db.select().from(affiliateProducts).orderBy(desc(affiliateProducts.updatedAt)),
  ]);
  const base = type === "page" ? "/admin/pages" : "/admin/posts";

  return (
    <>
      <PageTitle title={id ? `Edit ${label}` : `Add New ${label}`} action={id ? { href: `${base}/new`, label: `Add New ${label}` } : undefined} />
      {message && MSG[message] && (
        <Notice>
          {message === "saved" ? MSG.saved : `${label} ${MSG[message]}`}{" "}
          {editorPost?.status === "published" && <Link href={`/${editorPost.slug}`} target="_blank">View {label.toLowerCase()}</Link>}
        </Notice>
      )}
      <PostEditor
        key={editorPost ? `${editorPost.id}-${message ?? ""}` : "new"}
        post={editorPost}
        type={type}
        categories={cats}
        usedKeywords={used}
        minSeoScore={s.minSeoScore}
        siteUrl={SITE.url}
        products={products.map(({ createdAt: _c, updatedAt: _u, ...p }) => p)}
        trashAction={editorPost ? trashPost.bind(null, editorPost.id, type) : undefined}
      />
    </>
  );
}
