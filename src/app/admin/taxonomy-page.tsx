import Link from "next/link";
import { notFound } from "next/navigation";
import { count, eq, ilike } from "drizzle-orm";
import { db } from "@/db";
import { categories, postTags, posts, tags } from "@/db/schema";
import { requireStaff } from "@/lib/session";
import { deleteTerm, deleteTerms, saveTerm } from "./taxonomy-actions";
import { FormRow, Notice, PageTitle } from "./ui";

const MSG: Record<string, [string, "success" | "error"]> = {
  added: ["Item added.", "success"],
  updated: ["Item updated.", "success"],
  deleted: ["Items deleted.", "success"],
  invalid: ["Add a name. The slug may only contain a-z, 0-9 and dashes.", "error"],
  "slug-taken": ["That slug is already used by another category, tag, post or page.", "error"],
};

type Tax = "categories" | "tags";
const LABEL = { categories: ["Categories", "Category"], tags: ["Tags", "Tag"] } as const;

async function rowsFor(tax: Tax, s: string) {
  if (tax === "categories") {
    return db
      .select({ id: categories.id, name: categories.name, slug: categories.slug, description: categories.description, count: count(posts.id) })
      .from(categories)
      .leftJoin(posts, eq(posts.categoryId, categories.id))
      .where(s ? ilike(categories.name, `%${s}%`) : undefined)
      .groupBy(categories.id)
      .orderBy(categories.name);
  }
  return db
    .select({ id: tags.id, name: tags.name, slug: tags.slug, description: tags.description, count: count(postTags.postId) })
    .from(tags)
    .leftJoin(postTags, eq(postTags.tagId, tags.id))
    .where(s ? ilike(tags.name, `%${s}%`) : undefined)
    .groupBy(tags.id)
    .orderBy(tags.name);
}

export async function TaxonomyList({ tax, s = "", message }: { tax: Tax; s?: string; message?: string }) {
  await requireStaff();
  const [plural, singular] = LABEL[tax];
  const rows = await rowsFor(tax, s);
  const m = message ? MSG[message] : undefined;
  const filterParam = tax === "categories" ? "cat" : "tag";

  return (
    <>
      <PageTitle title={plural} />
      {m && <Notice kind={m[1]}>{m[0]}</Notice>}
      <div className="grid gap-8 lg:grid-cols-[minmax(260px,35%)_1fr]">
        <form action={saveTerm.bind(null, tax, null)} className="space-y-4">
          <h2 className="text-[1.3em] font-semibold text-[#1d2327]">Add New {singular}</h2>
          <label className="block">
            Name
            <input type="text" name="name" required className="mt-1 w-full" />
            <span className="mt-1 block text-[13px] text-wp-muted">The name is how it appears on your site.</span>
          </label>
          <label className="block">
            Slug
            <input type="text" name="slug" className="mt-1 w-full" />
            <span className="mt-1 block text-[13px] text-wp-muted">The &ldquo;slug&rdquo; is the URL-friendly version of the name. Lowercase letters, numbers and hyphens only.</span>
          </label>
          <label className="block">
            Description
            <textarea name="description" rows={5} className="mt-1 w-full" />
            <span className="mt-1 block text-[13px] text-wp-muted">Shown on the {singular.toLowerCase()} page and used as its meta description.</span>
          </label>
          <button className="wp-btn wp-btn-primary">Add New {singular}</button>
        </form>

        <div>
          <form action={`/admin/${tax}`} className="mb-2 flex justify-end gap-1.5">
            <label htmlFor="tax-search" className="sr-only">Search {plural}</label>
            <input id="tax-search" type="search" name="s" defaultValue={s} />
            <button className="wp-btn">Search {plural}</button>
          </form>
          <form action={deleteTerms.bind(null, tax)}>
            <div className="mb-2 flex gap-1.5">
              <label htmlFor="tax-bulk" className="sr-only">Bulk actions</label>
              <select id="tax-bulk" name="bulk" defaultValue="">
                <option value="">Bulk actions</option>
                <option value="delete">Delete</option>
              </select>
              <button className="wp-btn">Apply</button>
              <span className="ml-auto self-center">{rows.length} items</span>
            </div>
            <div className="overflow-x-auto">
              <table className="wp-table min-w-[520px]">
                <thead>
                  <tr>
                    <td className="w-8"><span className="sr-only">Select</span></td>
                    <th scope="col">Name</th>
                    <th scope="col">Description</th>
                    <th scope="col">Slug</th>
                    <th scope="col" className="w-16 text-right">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && <tr><td colSpan={5}>No {plural.toLowerCase()} found.</td></tr>}
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.name}`} /></td>
                      <td>
                        <strong><Link href={`/admin/${tax}/${r.id}`}>{r.name}</Link></strong>
                        <div className="row-actions">
                          <Link href={`/admin/${tax}/${r.id}`}>Edit</Link>
                          {" | "}
                          <button formAction={deleteTerm.bind(null, tax, r.id)} className="text-[#b32d2e] hover:underline">Delete</button>
                          {" | "}
                          <Link href={tax === "categories" ? `/${r.slug}` : `/tag/${r.slug}`} target="_blank">View</Link>
                        </div>
                      </td>
                      <td className="text-wp-muted">{r.description ? r.description.slice(0, 120) : "—"}</td>
                      <td>{r.slug}</td>
                      <td className="text-right"><Link href={`/admin/posts?${filterParam}=${tax === "categories" ? r.id : r.slug}`}>{r.count}</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </form>
        </div>
      </div>
    </>
  );
}

export async function TaxonomyEdit({ tax, id, message }: { tax: Tax; id: string; message?: string }) {
  await requireStaff();
  const n = Number(id);
  const t = tax === "categories" ? categories : tags;
  const [row] = Number.isInteger(n) ? await db.select().from(t).where(eq(t.id, n)) : [];
  if (!row) notFound();
  const [, singular] = LABEL[tax];
  const m = message ? MSG[message] : undefined;
  return (
    <>
      <PageTitle title={`Edit ${singular}`} />
      {m && <Notice kind={m[1]}>{m[0]}</Notice>}
      <form action={saveTerm.bind(null, tax, row.id)}>
        <table className="w-full max-w-3xl">
          <tbody>
            <FormRow label="Name" htmlFor="name" help="The name is how it appears on your site.">
              <input id="name" type="text" name="name" defaultValue={row.name} required className="w-full max-w-md" />
            </FormRow>
            <FormRow label="Slug" htmlFor="slug" help="Lowercase letters, numbers and hyphens only.">
              <input id="slug" type="text" name="slug" defaultValue={row.slug} className="w-full max-w-md" />
            </FormRow>
            <FormRow label="Description" htmlFor="description">
              <textarea id="description" name="description" rows={5} defaultValue={row.description} className="w-full max-w-xl" />
            </FormRow>
          </tbody>
        </table>
        <div className="mt-4 flex items-center gap-4">
          <button className="wp-btn wp-btn-primary">Update</button>
          <button formAction={deleteTerm.bind(null, tax, row.id)} className="wp-btn-link-delete">Delete</button>
        </div>
      </form>
    </>
  );
}
