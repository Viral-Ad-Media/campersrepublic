import Link from "next/link";
import { desc, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";
import { requireStaff } from "@/lib/session";
import { Notice, PageTitle } from "../ui";

export const metadata = { title: "Media Library" };

export default async function MediaLibrary({ searchParams }: { searchParams: Promise<{ s?: string; message?: string; errors?: string }> }) {
  await requireStaff();
  const { s = "", message, errors } = await searchParams;
  const rows = await db
    .select({ id: media.id, url: media.url, filename: media.filename, alt: media.alt })
    .from(media)
    .where(s ? or(ilike(media.filename, `%${s}%`), ilike(media.alt, `%${s}%`)) : undefined)
    .orderBy(desc(media.createdAt), desc(media.id));

  return (
    <>
      <PageTitle title="Media Library" action={{ href: "/admin/media/new", label: "Add New Media File" }} />
      {message === "uploaded" && <Notice>Upload complete.</Notice>}
      {message === "deleted" && <Notice>Media file permanently deleted.</Notice>}
      {errors && <Notice kind="error">{errors}</Notice>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border border-wp-border bg-white px-3 py-2.5">
        <span className="text-wp-muted">{rows.length} media items</span>
        <form className="flex gap-1.5" action="/admin/media">
          <label htmlFor="media-search" className="sr-only">Search media</label>
          <input id="media-search" type="search" name="s" defaultValue={s} placeholder="Search media" />
        </form>
      </div>
      {rows.length === 0 ? (
        <p>No media files found. <Link href="/admin/media/new">Upload one</Link>.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-5 lg:grid-cols-7 2xl:grid-cols-9">
          {rows.map((m) => (
            <li key={m.id}>
              <Link href={`/admin/media/${m.id}`} className="block aspect-square overflow-hidden bg-wp-light shadow-[inset_0_0_15px_rgba(0,0,0,.1)] ring-wp-blue hover:ring-4 focus:ring-4" title={m.filename}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt={m.alt || m.filename} loading="lazy" className="h-full w-full object-cover" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
