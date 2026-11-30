import Link from "next/link";
import { and, count, desc, eq, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import { affiliateProducts, categories, media, posts, tags } from "@/db/schema";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { quickDraft } from "./actions";
import { Notice, PageTitle, Postbox, ScoreBadge, formatWpDate } from "./ui";

export const metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ message?: string; denied?: string }> }) {
  const session = await requireStaff();
  const { message, denied } = await searchParams;
  const s = await getSettings();
  const live = and(eq(posts.type, "post"), ne(posts.status, "trash"));

  const [[postCount], [pageCount], [catCount], [tagCount], [mediaCount], [productCount], recent, drafts, [seoStats], needsWork] = await Promise.all([
    db.select({ n: count() }).from(posts).where(and(eq(posts.type, "post"), eq(posts.status, "published"))),
    db.select({ n: count() }).from(posts).where(and(eq(posts.type, "page"), eq(posts.status, "published"))),
    db.select({ n: count() }).from(categories),
    db.select({ n: count() }).from(tags),
    db.select({ n: count() }).from(media),
    db.select({ n: count() }).from(affiliateProducts),
    db.select({ id: posts.id, title: posts.title, publishedAt: posts.publishedAt, type: posts.type }).from(posts)
      .where(eq(posts.status, "published")).orderBy(desc(posts.publishedAt)).limit(6),
    db.select({ id: posts.id, title: posts.title, updatedAt: posts.updatedAt, content: posts.content }).from(posts)
      .where(and(eq(posts.type, "post"), eq(posts.status, "draft"))).orderBy(desc(posts.updatedAt)).limit(3),
    db.select({
      avg: sql<number>`coalesce(round(avg(${posts.seoScore})), 0)`.mapWith(Number),
      good: sql<number>`count(*) filter (where ${posts.seoScore} >= 80)`.mapWith(Number),
      ok: sql<number>`count(*) filter (where ${posts.seoScore} >= 50 and ${posts.seoScore} < 80)`.mapWith(Number),
      bad: sql<number>`count(*) filter (where ${posts.seoScore} < 50)`.mapWith(Number),
    }).from(posts).where(live),
    db.select({ id: posts.id, title: posts.title, seoScore: posts.seoScore, focusKeyword: posts.focusKeyword }).from(posts)
      .where(and(live, sql`${posts.seoScore} < ${s.minSeoScore}`)).orderBy(posts.seoScore).limit(5),
  ]);
  const total = seoStats.good + seoStats.ok + seoStats.bad || 1;

  return (
    <>
      <PageTitle title="Dashboard" />
      {denied && <Notice kind="error">Sorry, you are not allowed to access that page.</Notice>}
      {message === "quick-draft" && <Notice>Draft saved. <Link href="/admin/posts?post_status=draft">View drafts</Link></Notice>}
      {message === "quick-draft-empty" && <Notice kind="error">Add a title to save a quick draft.</Notice>}

      <section className="postbox mb-5 px-6 py-6 sm:px-8">
        <h2 className="!border-0 !p-0 text-[21px] !font-normal text-[#1d2327]">Welcome to {s.siteTitle}!</h2>
        <p className="mt-1 text-[16px] text-wp-muted">Here are some links to get you started, {session.user.name || "there"}:</p>
        <div className="mt-5 grid gap-6 sm:grid-cols-3">
          <div>
            <h3 className="text-[16px] font-semibold text-[#1d2327]">Get Started</h3>
            <Link href="/admin/posts/new" className="wp-btn wp-btn-primary mt-3 !min-h-10 !px-4 !text-[14px]">Write your first blog post</Link>
          </div>
          <div>
            <h3 className="text-[16px] font-semibold text-[#1d2327]">Next Steps</h3>
            <ul className="mt-2 space-y-1.5 text-[14px]">
              <li><Link href="/admin/pages/new">Add an About page</Link></li>
              <li><Link href="/admin/products/new">Add an affiliate product</Link></li>
              <li><Link href="/" target="_blank">View your site</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-[16px] font-semibold text-[#1d2327]">More Actions</h3>
            <ul className="mt-2 space-y-1.5 text-[14px]">
              <li><Link href="/admin/seo">Check SEO scores</Link></li>
              <li><Link href="/admin/media">Manage media</Link></li>
              {session.role === "admin" && <li><Link href="/admin/settings">Site settings</Link></li>}
            </ul>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <div className="space-y-5">
          <Postbox title="At a Glance">
            <ul className="grid grid-cols-2 gap-y-2 text-[14px]">
              <li>📌 <Link href="/admin/posts">{postCount.n} Posts</Link></li>
              <li>📄 <Link href="/admin/pages">{pageCount.n} Pages</Link></li>
              <li>🗂 <Link href="/admin/categories">{catCount.n} Categories</Link></li>
              <li>🏷 <Link href="/admin/tags">{tagCount.n} Tags</Link></li>
              <li>🖼 <Link href="/admin/media">{mediaCount.n} Media items</Link></li>
              <li>🛒 <Link href="/admin/products">{productCount.n} Affiliate products</Link></li>
            </ul>
            {s.discourageSearch && <p className="mt-3 text-[13px] text-wp-red">Search engines discouraged</p>}
          </Postbox>

          <Postbox title="Activity">
            <h3 className="mb-2 text-[13px] text-wp-muted">Recently Published</h3>
            <ul className="space-y-1.5">
              {recent.map((r) => (
                <li key={r.id} className="grid grid-cols-[130px_1fr] gap-2">
                  <span className="text-wp-muted">{r.publishedAt?.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                  <Link href={`/admin/${r.type}s/${r.id}`} className="truncate">{r.title}</Link>
                </li>
              ))}
            </ul>
          </Postbox>
        </div>

        <div className="space-y-5">
          <Postbox title="Rank Math Overview">
            <div className="flex flex-wrap items-center gap-6">
              <div className="text-center">
                <ScoreBadge score={seoStats.avg} size="lg" />
                <p className="mt-1 text-[12px] text-wp-muted">Average post score</p>
              </div>
              <div className="min-w-48 flex-1">
                <div className="flex h-3 overflow-hidden rounded-full bg-wp-light" aria-hidden>
                  <span className="bg-rm-good" style={{ width: `${(seoStats.good / total) * 100}%` }} />
                  <span className="bg-rm-ok" style={{ width: `${(seoStats.ok / total) * 100}%` }} />
                  <span className="bg-rm-bad" style={{ width: `${(seoStats.bad / total) * 100}%` }} />
                </div>
                <ul className="mt-2 flex flex-wrap gap-x-4 text-[13px]">
                  <li><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-rm-good" />Good: {seoStats.good}</li>
                  <li><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-rm-ok" />Fair: {seoStats.ok}</li>
                  <li><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-rm-bad" />Poor: {seoStats.bad}</li>
                </ul>
              </div>
            </div>
            <h3 className="mt-4 text-[13px] font-semibold">Posts below {s.minSeoScore} (can&apos;t be published)</h3>
            {needsWork.length ? (
              <ul className="mt-1.5 space-y-1.5">
                {needsWork.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <Link href={`/admin/posts/${p.id}`} className="truncate">{p.title}</Link>
                    <ScoreBadge score={p.seoScore} hasKeyword={!!p.focusKeyword} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-[13px] text-rm-good">✓ Every post meets the minimum score.</p>
            )}
            <p className="mt-3"><Link href="/admin/seo">Open the SEO Analyzer →</Link></p>
          </Postbox>

          <Postbox title="Quick Draft">
            <form action={quickDraft} className="space-y-2.5">
              <label className="block">
                <span>Title</span>
                <input type="text" name="title" className="mt-1 w-full" />
              </label>
              <label className="block">
                <span>Content</span>
                <textarea name="content" rows={3} placeholder="What's on your mind?" className="mt-1 w-full" />
              </label>
              <button className="wp-btn wp-btn-primary">Save Draft</button>
            </form>
            {drafts.length > 0 && (
              <>
                <h3 className="mt-4 text-[13px] font-semibold">Your Recent Drafts</h3>
                <ul className="mt-1.5 space-y-2">
                  {drafts.map((d) => (
                    <li key={d.id}>
                      <Link href={`/admin/posts/${d.id}`}>{d.title}</Link>{" "}
                      <span className="text-wp-muted">{formatWpDate(d.updatedAt)}</span>
                      <p className="line-clamp-1 text-wp-muted">{d.content.slice(0, 140)}</p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Postbox>
        </div>
      </div>
    </>
  );
}
