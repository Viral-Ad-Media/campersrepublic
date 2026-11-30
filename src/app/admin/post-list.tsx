import Link from "next/link";
import { and, count, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, postTags, posts, tags, user } from "@/db/schema";
import { parseKeywords } from "@/lib/seo/score";
import { bulkPosts, deletePostForever, restorePost, trashPost } from "./actions";
import { Notice, PageTitle, ScoreBadge, formatWpDate } from "./ui";

const PER_PAGE = 20;

export const MESSAGES: Record<string, [string, "success" | "error" | "warning"]> = {
  trashed: ["Item moved to the Trash.", "success"],
  restored: ["Item restored from the Trash.", "success"],
  deleted: ["Item permanently deleted.", "success"],
  updated: ["Items updated.", "success"],
  "publish-blocked": ["Some posts were not published because their SEO score is below the minimum. Open them and fix the Rank Math checks first.", "warning"],
};

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export async function PostList({ type, searchParams }: { type: "post" | "page"; searchParams: SP }) {
  const status = one(searchParams.post_status);
  const s = one(searchParams.s).trim();
  const cat = Number(one(searchParams.cat)) || 0;
  const tag = one(searchParams.tag);
  const seo = one(searchParams.seo);
  const page = Math.max(1, Number(one(searchParams.paged)) || 1);
  const message = MESSAGES[one(searchParams.message)];
  const base = type === "page" ? "/admin/pages" : "/admin/posts";
  const plural = type === "page" ? "Pages" : "Posts";

  const countsRows = await db
    .select({ status: posts.status, n: count() })
    .from(posts)
    .where(eq(posts.type, type))
    .groupBy(posts.status);
  const counts = Object.fromEntries(countsRows.map((r) => [r.status, r.n])) as Record<string, number>;
  const all = (counts.draft ?? 0) + (counts.pending ?? 0) + (counts.published ?? 0);

  const where: (SQL | undefined)[] = [eq(posts.type, type), status ? eq(posts.status, status as "draft") : ne(posts.status, "trash")];
  if (s) where.push(or(ilike(posts.title, `%${s}%`), ilike(posts.content, `%${s}%`), ilike(posts.focusKeyword, `%${s}%`)));
  if (cat) where.push(eq(posts.categoryId, cat));
  if (seo === "good") where.push(sql`${posts.seoScore} >= 80`);
  if (seo === "ok") where.push(sql`${posts.seoScore} >= 50 and ${posts.seoScore} < 80`);
  if (seo === "bad") where.push(sql`${posts.seoScore} < 50`);
  if (tag) {
    where.push(
      inArray(
        posts.id,
        db.select({ id: postTags.postId }).from(postTags).innerJoin(tags, eq(tags.id, postTags.tagId)).where(eq(tags.slug, tag)),
      ),
    );
  }
  const cond = and(...where);

  const [{ total }] = await db.select({ total: count() }).from(posts).where(cond);
  const rows = await db
    .select({
      id: posts.id,
      title: posts.title,
      slug: posts.slug,
      status: posts.status,
      publishedAt: posts.publishedAt,
      updatedAt: posts.updatedAt,
      seoScore: posts.seoScore,
      focusKeyword: posts.focusKeyword,
      category: categories.name,
      categoryId: categories.id,
      author: user.name,
    })
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(user, eq(posts.authorId, user.id))
    .where(cond)
    .orderBy(desc(sql`coalesce(${posts.publishedAt}, ${posts.updatedAt})`), desc(posts.id))
    .limit(PER_PAGE)
    .offset((page - 1) * PER_PAGE);

  const ids = rows.map((r) => r.id);
  const tagRows = ids.length
    ? await db
        .select({ postId: postTags.postId, name: tags.name, slug: tags.slug })
        .from(postTags)
        .innerJoin(tags, eq(tags.id, postTags.tagId))
        .where(inArray(postTags.postId, ids))
        .orderBy(tags.name)
    : [];
  const tagsByPost = new Map<number, { name: string; slug: string }[]>();
  for (const t of tagRows) tagsByPost.set(t.postId, [...(tagsByPost.get(t.postId) ?? []), t]);
  const cats = type === "post" ? await db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(categories.name) : [];

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const qs = (over: Record<string, string | number | undefined>) => {
    const q = new URLSearchParams();
    const merged = { post_status: status, s, cat: cat || "", tag, seo, paged: page, ...over };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "paged" && v === 1)) q.set(k, String(v));
    const str = q.toString();
    return str ? `${base}?${str}` : base;
  };
  const back = qs({});
  const inTrash = status === "trash";

  const filters: [string, string, number][] = [
    ["", "All", all],
    ["published", "Published", counts.published ?? 0],
    ["draft", "Drafts", counts.draft ?? 0],
    ["pending", "Pending", counts.pending ?? 0],
    ["trash", "Trash", counts.trash ?? 0],
  ];

  const pager = (
    <div className="flex items-center gap-1.5 text-[13px]">
      <span className="mr-1">{total} item{total === 1 ? "" : "s"}</span>
      {pages > 1 && (
        <>
          <Link aria-label="First page" href={qs({ paged: 1 })} className={`wp-btn !min-h-7 !px-2 ${page === 1 ? "pointer-events-none opacity-50" : ""}`}>«</Link>
          <Link aria-label="Previous page" href={qs({ paged: Math.max(1, page - 1) })} className={`wp-btn !min-h-7 !px-2 ${page === 1 ? "pointer-events-none opacity-50" : ""}`}>‹</Link>
          <span className="px-1">{page} of {pages}</span>
          <Link aria-label="Next page" href={qs({ paged: Math.min(pages, page + 1) })} className={`wp-btn !min-h-7 !px-2 ${page === pages ? "pointer-events-none opacity-50" : ""}`}>›</Link>
          <Link aria-label="Last page" href={qs({ paged: pages })} className={`wp-btn !min-h-7 !px-2 ${page === pages ? "pointer-events-none opacity-50" : ""}`}>»</Link>
        </>
      )}
    </div>
  );

  const bulkSelect = (name: string) => (
    <span className="flex gap-1.5">
      <label className="sr-only" htmlFor={name}>Bulk actions</label>
      <select id={name} name={name} defaultValue="">
        <option value="">Bulk actions</option>
        {inTrash ? (
          <>
            <option value="restore">Restore</option>
            <option value="delete">Delete permanently</option>
          </>
        ) : (
          <>
            <option value="published">Publish</option>
            <option value="draft">Move to Draft</option>
            <option value="trash">Move to Trash</option>
          </>
        )}
      </select>
      <button className="wp-btn">Apply</button>
    </span>
  );

  return (
    <>
      <PageTitle title={plural} action={{ href: `${base}/new`, label: `Add New ${type === "page" ? "Page" : "Post"}` }} />
      {message && <Notice kind={message[1]}>{message[0]}</Notice>}

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-1 text-[13px] text-wp-muted">
          {filters
            .filter(([k, , n]) => k === "" || n > 0)
            .map(([k, label, n], i) => (
              <li key={k}>
                {i > 0 && <span className="mr-1">|</span>}
                <Link href={qs({ post_status: k, paged: 1 })} className={status === k ? "!text-[#1d2327] font-semibold" : ""}>
                  {label} <span className="text-wp-muted">({n})</span>
                </Link>
              </li>
            ))}
        </ul>
        <form action={base} className="flex gap-1.5">
          {status && <input type="hidden" name="post_status" value={status} />}
          <label htmlFor="post-search" className="sr-only">Search {plural}</label>
          <input id="post-search" type="search" name="s" defaultValue={s} />
          <button className="wp-btn">Search {plural}</button>
        </form>
      </div>

      {type === "post" && (
        <form action={base} className="mb-2 flex flex-wrap gap-1.5">
          {status && <input type="hidden" name="post_status" value={status} />}
          {s && <input type="hidden" name="s" value={s} />}
          <label htmlFor="cat-filter" className="sr-only">Filter by category</label>
          <select id="cat-filter" name="cat" defaultValue={cat || ""}>
            <option value="">All Categories</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <label htmlFor="seo-filter" className="sr-only">Filter by SEO score</label>
          <select id="seo-filter" name="seo" defaultValue={seo}>
            <option value="">All SEO Scores</option>
            <option value="good">Good (80+)</option>
            <option value="ok">OK (50–79)</option>
            <option value="bad">Bad (under 50)</option>
          </select>
          <button className="wp-btn">Filter</button>
        </form>
      )}

      <form action={bulkPosts.bind(null, type)}>
        <input type="hidden" name="back" value={back} />
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          {bulkSelect("bulk")}
          {pager}
        </div>
        <div className="overflow-x-auto">
          <table className="wp-table min-w-[720px]">
            <thead>
              <tr>
                <td className="w-8 !py-2"><span className="sr-only">Select</span></td>
                <th scope="col">Title</th>
                <th scope="col" className="w-28">Author</th>
                {type === "post" && <th scope="col" className="w-36">Categories</th>}
                {type === "post" && <th scope="col" className="w-40">Tags</th>}
                <th scope="col" className="w-40">SEO Details</th>
                <th scope="col" className="w-40">Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr><td colSpan={7} className="!py-3">No {plural.toLowerCase()} found{inTrash ? " in Trash" : ""}.</td></tr>
              )}
              {rows.map((r) => {
                const kws = parseKeywords(r.focusKeyword);
                return (
                  <tr key={r.id}>
                    <td className="!py-2.5"><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.title}`} /></td>
                    <td>
                      <strong className="text-[14px]">
                        {inTrash ? r.title : <Link href={`${base}/${r.id}`}>{r.title}</Link>}
                        {r.status !== "published" && !inTrash && <span className="font-semibold text-wp-muted"> — {r.status === "pending" ? "Pending" : "Draft"}</span>}
                      </strong>
                      <div className="row-actions">
                        {inTrash ? (
                          <>
                            <button formAction={restorePost.bind(null, r.id, type)} className="text-wp-blue hover:underline">Restore</button>
                            {" | "}
                            <button formAction={deletePostForever.bind(null, r.id, type)} className="text-[#b32d2e] hover:underline">Delete Permanently</button>
                          </>
                        ) : (
                          <>
                            <Link href={`${base}/${r.id}`}>Edit</Link>
                            {" | "}
                            <button formAction={trashPost.bind(null, r.id, type)} className="text-[#b32d2e] hover:underline">Trash</button>
                            {" | "}
                            <Link href={`/${r.slug}`} target="_blank">{r.status === "published" ? "View" : "Preview"}</Link>
                          </>
                        )}
                      </div>
                    </td>
                    <td>{r.author ?? "Campers Republic"}</td>
                    {type === "post" && (
                      <td>{r.category ? <Link href={qs({ cat: r.categoryId ?? "", paged: 1 })}>{r.category}</Link> : "Uncategorized"}</td>
                    )}
                    {type === "post" && (
                      <td>
                        {(tagsByPost.get(r.id) ?? []).map((t, i) => (
                          <span key={t.slug}>{i > 0 && ", "}<Link href={qs({ tag: t.slug, paged: 1 })}>{t.name}</Link></span>
                        ))}
                        {!tagsByPost.get(r.id)?.length && <span className="text-wp-muted">—</span>}
                      </td>
                    )}
                    <td>
                      <ScoreBadge score={r.seoScore} hasKeyword={kws.length > 0} />
                      <p className="mt-1 text-[12px] text-wp-muted">
                        <strong className="text-[#1d2327]">Keyword:</strong> {kws[0] ?? "Not set"}
                      </p>
                    </td>
                    <td className="text-[13px]">
                      {r.status === "published" ? "Published" : "Last Modified"}
                      <br />
                      {formatWpDate(r.status === "published" ? r.publishedAt : r.updatedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          {bulkSelect("bulk2")}
          {pager}
        </div>
      </form>
    </>
  );
}
