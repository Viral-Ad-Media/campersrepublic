import Link from "next/link";
import { notFound } from "next/navigation";
import { eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { media, posts } from "@/db/schema";
import { SITE } from "@/lib/format";
import { requireStaff } from "@/lib/session";
import { deleteMedia, updateMedia } from "../actions";
import { FormRow, Notice, PageTitle, formatWpDate } from "../../ui";

export const metadata = { title: "Edit Media" };

export default async function EditMedia({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string }> }) {
  await requireStaff();
  const [{ id }, { message }] = await Promise.all([params, searchParams]);
  const n = Number(id);
  const [m] = Number.isInteger(n)
    ? await db.select({ id: media.id, url: media.url, filename: media.filename, alt: media.alt, mime: media.mime, size: media.size, createdAt: media.createdAt, hasData: sql<boolean>`${media.data} is not null` }).from(media).where(eq(media.id, n))
    : [];
  if (!m) notFound();
  const usedIn = await db
    .select({ id: posts.id, title: posts.title, type: posts.type })
    .from(posts)
    .where(or(eq(posts.coverImage, m.url), ilike(posts.content, `%${m.url}%`)));

  return (
    <>
      <PageTitle title="Edit Media" action={{ href: "/admin/media/new", label: "Add New Media File" }} />
      {message === "updated" && <Notice>Media file updated.</Notice>}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="postbox flex items-center justify-center bg-[#f6f7f7] p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.url} alt={m.alt} className="max-h-[70vh] max-w-full" />
        </div>
        <div className="space-y-5">
          <form action={updateMedia.bind(null, m.id)} className="postbox">
            <h2>Attachment details</h2>
            <div className="space-y-1 p-3 text-[13px]">
              <p><strong>Uploaded on:</strong> {formatWpDate(m.createdAt)}</p>
              <p className="break-all"><strong>File name:</strong> {m.filename}</p>
              <p><strong>File type:</strong> {m.mime}</p>
              {m.size > 0 && <p><strong>File size:</strong> {Math.round(m.size / 1024)} KB</p>}
              <table className="mt-2 w-full"><tbody>
                <FormRow label="Alternative Text" htmlFor="alt" help="Describe the image for screen readers and Google Images.">
                  <textarea id="alt" name="alt" rows={2} defaultValue={m.alt} className="w-full" />
                </FormRow>
                <FormRow label="File URL" htmlFor="url">
                  <input id="url" type="text" readOnly value={`${SITE.url}${m.url}`} className="w-full !text-[12px]" />
                </FormRow>
              </tbody></table>
            </div>
            <div className="flex items-center justify-between border-t border-wp-light bg-[#f6f7f7] px-3 py-2.5">
              {m.hasData ? <button formAction={deleteMedia.bind(null, m.id)} className="wp-btn-link-delete">Delete permanently</button> : <span className="text-[12px] text-wp-muted">Bundled with the site</span>}
              <button className="wp-btn wp-btn-primary">Update</button>
            </div>
          </form>
          <section className="postbox">
            <h2>Used in</h2>
            <div className="p-3">
              {usedIn.length ? (
                <ul className="space-y-1">{usedIn.map((p) => <li key={p.id}><Link href={`/admin/${p.type}s/${p.id}`}>{p.title}</Link></li>)}</ul>
              ) : <p className="text-wp-muted">Not used in any post or page.</p>}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
