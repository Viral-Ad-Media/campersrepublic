import Link from "next/link";
import { desc, ilike } from "drizzle-orm";
import { db } from "@/db";
import { affiliateProducts, posts } from "@/db/schema";
import { requireStaff } from "@/lib/session";
import { deleteProduct } from "./actions";
import { Notice, PageTitle } from "../ui";

export const metadata = { title: "Affiliate Products" };

export default async function Products({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  await requireStaff();
  const { message } = await searchParams;
  const rows = await db.select().from(affiliateProducts).orderBy(desc(affiliateProducts.updatedAt));
  const usage = await Promise.all(
    rows.map((r) => db.select({ id: posts.id }).from(posts).where(ilike(posts.content, `%[product id="${r.id}"]%`)).then((x) => x.length)),
  );
  return (
    <>
      <PageTitle title="Affiliate Products" action={{ href: "/admin/products/new", label: "Add New Product" }} />
      {message === "deleted" && <Notice>Product deleted. Posts that used its shortcode no longer show it.</Notice>}
      <p className="mb-3 max-w-3xl text-[13px] text-wp-muted">
        Product boxes show an image, rating, pros and cons and a buy button. Add them to a post with the <strong>Add Affiliate Product</strong> button in the editor.
      </p>
      <div className="overflow-x-auto">
        <table className="wp-table min-w-[640px]">
          <thead>
            <tr><th scope="col" className="w-16">Image</th><th scope="col">Name</th><th scope="col">Price</th><th scope="col">Layout</th><th scope="col">Shortcode</th><th scope="col" className="w-20">Used in</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={6}>No products yet. <Link href="/admin/products/new">Add your first product</Link>.</td></tr>}
            {rows.map((r, i) => (
              <tr key={r.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <td>{r.image ? <img src={r.image} alt="" className="h-12 w-12 object-contain" /> : "—"}</td>
                <td>
                  <strong><Link href={`/admin/products/${r.id}`}>{r.name}</Link></strong>
                  <div className="row-actions">
                    <Link href={`/admin/products/${r.id}`}>Edit</Link>{" | "}
                    <form action={deleteProduct.bind(null, r.id)} className="inline"><button className="text-[#b32d2e] hover:underline">Delete</button></form>{" | "}
                    <a href={r.url} target="_blank" rel="noopener noreferrer">Open link</a>
                  </div>
                </td>
                <td>{r.price || "—"}</td>
                <td className="capitalize">{r.layout}</td>
                <td><code className="select-all bg-wp-bg px-1.5 py-0.5">[product id=&quot;{r.id}&quot;]</code></td>
                <td>{usage[i]} post{usage[i] === 1 ? "" : "s"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
