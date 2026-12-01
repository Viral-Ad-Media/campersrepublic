"use server";

import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { media } from "@/db/schema";
import { requireStaff } from "@/lib/session";

const TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
};
const MAX_UPLOAD = 4 * 1024 * 1024;

export type MediaItem = { id: number; url: string; filename: string; alt: string; mime: string; size: number; createdAt: string };

function cleanName(name: string, ext: string) {
  const base = name.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "image";
  return `${base}.${ext}`;
}

async function sniff(buf: Buffer) {
  // Trust the bytes, not the browser's claimed type.
  if (buf[0] === 0xff && buf[1] === 0xd8) return "image/jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (buf.subarray(0, 3).toString() === "GIF") return "image/gif";
  if (buf.subarray(4, 12).toString().startsWith("ftypavi")) return "image/avif";
  return null;
}

export async function uploadMedia(formData: FormData): Promise<{ items: MediaItem[]; errors: string[] }> {
  const session = await requireStaff();
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  const items: MediaItem[] = [];
  const errors: string[] = [];
  for (const file of files.slice(0, 20)) {
    if (file.size > MAX_UPLOAD) {
      errors.push(`${file.name} is larger than 4 MB.`);
      continue;
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const mime = await sniff(buf);
    if (!mime) {
      errors.push(`${file.name} isn't a JPEG, PNG, WebP, GIF or AVIF image.`);
      continue;
    }
    const filename = cleanName(file.name, TYPES[mime]);
    const placeholder = `/media/pending-${crypto.randomUUID()}`;
    const [row] = await db
      .insert(media)
      .values({ url: placeholder, filename, mime, size: buf.length, data: buf, uploadedBy: session.user.id, alt: "" })
      .returning();
    const url = `/media/${row.id}-${filename}`;
    await db.update(media).set({ url }).where(eq(media.id, row.id));
    items.push({ id: row.id, url, filename, alt: "", mime, size: buf.length, createdAt: row.createdAt.toISOString() });
  }
  revalidatePath("/admin/media");
  return { items, errors };
}

export async function listMedia(): Promise<MediaItem[]> {
  await requireStaff();
  const rows = await db
    .select({ id: media.id, url: media.url, filename: media.filename, alt: media.alt, mime: media.mime, size: media.size, createdAt: media.createdAt })
    .from(media)
    .orderBy(desc(media.createdAt), desc(media.id))
    .limit(500);
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

export async function updateMedia(id: number, formData: FormData) {
  await requireStaff();
  const alt = String(formData.get("alt") ?? "").trim().slice(0, 200);
  await db.update(media).set({ alt }).where(eq(media.id, id));
  redirect(`/admin/media/${id}?message=updated`);
}

export async function deleteMedia(id: number) {
  await requireStaff();
  await db.delete(media).where(eq(media.id, id));
  redirect("/admin/media?message=deleted");
}

/** Used by the "Add New Media File" page form. */
export async function uploadFromPage(formData: FormData) {
  const { items, errors } = await uploadMedia(formData);
  const q = new URLSearchParams();
  q.set("message", items.length ? "uploaded" : "upload-failed");
  if (errors.length) q.set("errors", errors.join(" "));
  redirect(`/admin/media?${q}`);
}
