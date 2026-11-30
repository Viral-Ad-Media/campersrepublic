"use client";

import { useActionState, useState } from "react";
import { ProductBox, type ProductBoxData } from "@/components/product-box";
import type { AffiliateProduct } from "@/db/schema";
import { MediaPicker } from "../media-picker";
import { saveProduct, type ProductFormState } from "./actions";

const LAYOUTS = [
  ["horizontal", "Horizontal (image left)"],
  ["card", "Card (image on top)"],
  ["compact", "Compact (one line)"],
] as const;

export function ProductForm({ product, deleteAction }: { product?: Omit<AffiliateProduct, "createdAt" | "updatedAt">; deleteAction?: () => Promise<void> }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProduct.bind(null, product?.id ?? null), undefined);
  const [p, setP] = useState<ProductBoxData>({
    name: product?.name ?? "",
    image: product?.image ?? "",
    url: product?.url ?? "",
    price: product?.price ?? "",
    rating: product?.rating ?? 45,
    badge: product?.badge ?? "Top Pick",
    description: product?.description ?? "",
    pros: product?.pros ?? "",
    cons: product?.cons ?? "",
    buttonText: product?.buttonText ?? "Check price on Amazon",
    layout: product?.layout ?? "horizontal",
    accentColor: product?.accentColor ?? "#d9772b",
    buttonColor: product?.buttonColor ?? "#2f5638",
    sponsored: product?.sponsored ?? true,
  });
  const [picker, setPicker] = useState(false);
  const set = <K extends keyof ProductBoxData>(k: K) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setP((x) => ({ ...x, [k]: k === "rating" ? Math.round(Number(e.target.value) * 10) : e.target.value }));

  return (
    <form action={action} className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        {state?.error && <div role="alert" className="wp-notice wp-notice-error !m-0"><p>{state.error}</p></div>}
        <section className="postbox">
          <h2>Product</h2>
          <div className="space-y-3 p-3">
            <label className="block">Product name <input type="text" name="name" required value={p.name} onChange={set("name")} className="mt-1 w-full" /></label>
            <label className="block">
              Product URL (affiliate link)
              <input type="text" name="url" required value={p.url} onChange={set("url")} placeholder="https://www.amazon.com/dp/…?tag=yourtag-20" className="mt-1 w-full" />
              <span className="mt-1 block text-[12px] text-wp-muted">The product image and the button both link here.</span>
            </label>
            <div>
              Product image
              <input type="hidden" name="image" value={p.image} />
              <div className="mt-1 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.image ? <img src={p.image} alt="" className="h-20 w-20 border border-wp-light object-contain" /> : <span className="flex h-20 w-20 items-center justify-center border border-dashed border-wp-border text-wp-muted">None</span>}
                <div className="flex flex-col items-start gap-1.5">
                  <button type="button" className="wp-btn" onClick={() => setPicker(true)}>{p.image ? "Change image" : "Select or upload image"}</button>
                  {p.image && <button type="button" className="wp-btn-link-delete" onClick={() => setP((x) => ({ ...x, image: "" }))}>Remove image</button>}
                </div>
              </div>
              <label className="mt-2 block text-[12px] text-wp-muted">
                or paste an image URL
                <input type="text" value={p.image} onChange={set("image")} placeholder="https://…" className="mt-1 w-full" />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">Price <input type="text" name="price" value={p.price} onChange={set("price")} placeholder="$129.99" className="mt-1 w-full" /></label>
              <label className="block">Rating (0–5) <input type="number" name="rating" min={0} max={5} step={0.1} value={p.rating / 10} onChange={set("rating")} className="mt-1 w-full" /></label>
              <label className="block">Badge <input type="text" name="badge" value={p.badge} onChange={set("badge")} placeholder="Best Overall" className="mt-1 w-full" /></label>
            </div>
            <label className="block">Short description <textarea name="description" rows={3} value={p.description} onChange={set("description")} className="mt-1 w-full" /></label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">Pros (one per line) <textarea name="pros" rows={4} value={p.pros} onChange={set("pros")} className="mt-1 w-full" /></label>
              <label className="block">Cons (one per line) <textarea name="cons" rows={4} value={p.cons} onChange={set("cons")} className="mt-1 w-full" /></label>
            </div>
          </div>
        </section>
        <section className="postbox">
          <h2>Design</h2>
          <div className="space-y-3 p-3">
            <fieldset>
              <legend>Layout</legend>
              <div className="mt-1 flex flex-wrap gap-4">
                {LAYOUTS.map(([v, l]) => (
                  <label key={v} className="flex items-center gap-1.5"><input type="radio" name="layout" value={v} checked={p.layout === v} onChange={set("layout")} /> {l}</label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">Button text <input type="text" name="buttonText" value={p.buttonText} onChange={set("buttonText")} className="mt-1 w-full" /></label>
              <label className="block">Accent / border color
                <span className="mt-1 flex gap-1.5"><input type="color" name="accentColor" value={p.accentColor} onChange={set("accentColor")} className="h-[30px] w-12 cursor-pointer !p-0.5" /><input type="text" aria-label="Accent color hex" value={p.accentColor} onChange={set("accentColor")} className="w-24" /></span>
              </label>
              <label className="block">Button color
                <span className="mt-1 flex gap-1.5"><input type="color" name="buttonColor" value={p.buttonColor} onChange={set("buttonColor")} className="h-[30px] w-12 cursor-pointer !p-0.5" /><input type="text" aria-label="Button color hex" value={p.buttonColor} onChange={set("buttonColor")} className="w-24" /></span>
              </label>
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="sponsored" checked={p.sponsored} onChange={(e) => setP((x) => ({ ...x, sponsored: e.target.checked }))} />
              Mark links as sponsored (rel=&quot;sponsored nofollow&quot;). Keep this on for affiliate links, as Google requires.
            </label>
          </div>
          <div className="flex items-center justify-between border-t border-wp-light bg-[#f6f7f7] px-3 py-2.5">
            {deleteAction ? <button formAction={deleteAction} formNoValidate className="wp-btn-link-delete">Delete product</button> : <span />}
            <button className="wp-btn wp-btn-primary" disabled={pending}>{pending ? "Saving…" : product ? "Update Product" : "Save Product"}</button>
          </div>
        </section>
      </div>
      <div>
        <section className="postbox xl:sticky xl:top-12">
          <h2>Live preview</h2>
          <div className="bg-[#faf7f1] px-4 py-2 font-sans">
            {p.name ? <ProductBox p={p} /> : <p className="py-6 text-center text-wp-muted">Add a product name to see the preview.</p>}
          </div>
          {product && (
            <p className="border-t border-wp-light px-3 py-2.5 text-[13px]">
              Shortcode: <code className="select-all bg-wp-bg px-1.5 py-0.5">[product id=&quot;{product.id}&quot;]</code>. Paste it on its own line in a post, or use <em>Add Affiliate Product</em> in the editor.
            </p>
          )}
        </section>
      </div>
      {picker && (
        <MediaPicker
          title="Product image"
          button="Use this image"
          onClose={() => setPicker(false)}
          onSelect={(m) => { setP((x) => ({ ...x, image: m.url })); setPicker(false); }}
        />
      )}
    </form>
  );
}
