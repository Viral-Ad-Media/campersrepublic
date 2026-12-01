import { eq } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";

// Serves files uploaded through the admin Media Library (stored in Postgres).
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const id = Number(file.match(/^(\d+)-/)?.[1]);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const [row] = await db
    .select({ data: media.data, mime: media.mime, url: media.url })
    .from(media)
    .where(eq(media.id, id))
    .limit(1);
  if (!row?.data || row.url !== `/media/${file}`) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: {
      "Content-Type": row.mime,
      "Content-Length": String(row.data.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
