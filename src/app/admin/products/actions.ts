"use server";

import { desc, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { affiliateProducts } from "@/db/schema";
import { POSTS_TAG } from "@/lib/posts";
import { requireStaff } from "@/lib/session";

const url = z
  .string()
  .trim()
  .refine((v) => /^https?:\/\//i.test(v) || (v.startsWith("/") && !v.startsWith("//")), "Use a full https:// URL or a /path.");

const ProductInput = z.object({
  name: z.string().trim().min(1, "Add a product name.").max(200),
  image: z.union([z.literal(""), url]),
  url,
  price: z.string().trim().max(40),
  rating: z.coerce.number().min(0).max(5),
  badge: z.string().trim().max(40),
  description: z.string().trim().max(1000),
  pros: z.string().max(2000),
  cons: z.string().max(2000),
  buttonText: z.string().trim().max(40),
  layout: z.enum(["horizontal", "card", "compact"]),
  accentColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  buttonColor: z.string().regex(/^#[0-9a-f]{6}$/i),
  sponsored: z.string().optional(),
});

export type ProductFormState = { error?: string } | undefined;

export async function saveProduct(id: number | null, _prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireStaff();
  const parsed = ProductInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join(" ") };
  const v = parsed.data;
  const values = {
    ...v,
    rating: Math.round(v.rating * 10),
    buttonText: v.buttonText || "Check price",
    sponsored: v.sponsored === "on",
    updatedAt: new Date(),
  };
  let pid = id;
  if (id) await db.update(affiliateProducts).set(values).where(eq(affiliateProducts.id, id));
  else [{ id: pid }] = await db.insert(affiliateProducts).values(values).returning();
  updateTag(POSTS_TAG);
  redirect(`/admin/products/${pid}?message=${id ? "updated" : "saved"}`);
}

export async function deleteProduct(id: number) {
  await requireStaff();
  await db.delete(affiliateProducts).where(eq(affiliateProducts.id, id));
  updateTag(POSTS_TAG);
  redirect("/admin/products?message=deleted");
}

export async function listProducts() {
  await requireStaff();
  return db
    .select({ id: affiliateProducts.id, name: affiliateProducts.name, image: affiliateProducts.image, price: affiliateProducts.price })
    .from(affiliateProducts)
    .orderBy(desc(affiliateProducts.updatedAt));
}
