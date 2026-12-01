import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { affiliateProducts } from "@/db/schema";
import { requireStaff } from "@/lib/session";
import { Notice, PageTitle } from "../../ui";
import { deleteProduct } from "../actions";
import { ProductForm } from "../product-form";

export const metadata = { title: "Edit Product" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string }> }) {
  await requireStaff();
  const [{ id }, { message }] = await Promise.all([params, searchParams]);
  const n = Number(id);
  const [row] = Number.isInteger(n) ? await db.select().from(affiliateProducts).where(eq(affiliateProducts.id, n)) : [];
  if (!row) notFound();
  const { createdAt: _c, updatedAt: _u, ...product } = row;
  return (
    <>
      <PageTitle title="Edit Product" action={{ href: "/admin/products/new", label: "Add New Product" }} />
      {message && <Notice>Product {message === "saved" ? "saved" : "updated"}.</Notice>}
      <ProductForm key={`${row.id}-${message}`} product={product} deleteAction={deleteProduct.bind(null, row.id)} />
    </>
  );
}
