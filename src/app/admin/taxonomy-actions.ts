"use server";

import { eq, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { categories, posts, tags } from "@/db/schema";
import { POSTS_TAG } from "@/lib/posts";
import { requireStaff } from "@/lib/session";
import { SLUG_RE, slugify } from "@/lib/slug";

type Tax = "categories" | "tags";
const table = (t: Tax) => (t === "categories" ? categories : tags);

function read(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  const slug = slugify(String(formData.get("slug") ?? "").trim() || name);
  const description = String(formData.get("description") ?? "").trim().slice(0, 1000);
  return { name, slug, description };
}

export async function saveTerm(tax: Tax, id: number | null, formData: FormData) {
  await requireStaff();
  const v = read(formData);
  const back = id ? `/admin/${tax}/${id}` : `/admin/${tax}`;
  if (!v.name || !SLUG_RE.test(v.slug)) redirect(`${back}?message=invalid`);
  if (tax === "categories") {
    // Categories live at /<slug>, so they can't share a slug with a post or page.
    const [clash] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, v.slug));
    if (clash) redirect(`${back}?message=slug-taken`);
  }
  try {
    if (id) await db.update(table(tax)).set(v).where(eq(table(tax).id, id));
    else await db.insert(table(tax)).values(v);
  } catch (e) {
    if (String(e).includes("unique") || String((e as { cause?: unknown }).cause).includes("unique")) redirect(`${back}?message=slug-taken`);
    throw e;
  }
  updateTag(POSTS_TAG);
  redirect(`/admin/${tax}?message=${id ? "updated" : "added"}`);
}

export async function deleteTerms(tax: Tax, formData: FormData) {
  await requireStaff();
  const ids = formData.getAll("ids").map(Number).filter(Number.isInteger);
  if (ids.length && formData.get("bulk") === "delete") {
    await db.delete(table(tax)).where(inArray(table(tax).id, ids));
    updateTag(POSTS_TAG);
  }
  redirect(ids.length && formData.get("bulk") === "delete" ? `/admin/${tax}?message=deleted` : `/admin/${tax}`);
}

export async function deleteTerm(tax: Tax, id: number) {
  await requireStaff();
  await db.delete(table(tax)).where(eq(table(tax).id, id));
  updateTag(POSTS_TAG);
  redirect(`/admin/${tax}?message=deleted`);
}
