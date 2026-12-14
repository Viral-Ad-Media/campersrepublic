import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { PostGrid } from "@/components/post-card";
import { SITE, formatDate, readingTime } from "@/lib/format";
import { getCategories, loadCategoryPosts, loadPost } from "@/lib/posts";
import { tocOf } from "@/lib/seo/score";

// Cached, and regenerated at most once a day. Saving a post in the admin refreshes it at once.
export const revalidate = 86400;

// Nothing is built ahead of time, so the build never needs the database: each page is
// rendered on its first visit, then cached (see revalidate above).
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

// WordPress served posts and categories from the root, so this route resolves both.
async function resolve(slug: string) {
  // Skip the database for anything that can't be a slug (e.g. /favicon.png, /wp-login.php).
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const post = await loadPost(slug);
  if (post) return { kind: "post" as const, post };
  const category = (await getCategories()).find((c) => c.slug === slug);
  if (category) return { kind: "category" as const, category, posts: await loadCategoryPosts(slug) };
  return null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = await resolve(slug);
  if (!r) return {};
  if (r.kind === "category") {
    return {
      title: `${r.category.name} Guides`,
      description: r.category.description,
      alternates: { canonical: `/${slug}` },
    };
  }
  const p = r.post;
  return {
    title: { absolute: p.seoTitle || p.title },
    description: p.seoDescription || p.excerpt,
    alternates: { canonical: `/${slug}` },
    openGraph: {
      type: "article",
      title: p.seoTitle || p.title,
      description: p.seoDescription || p.excerpt,
      images: p.coverImage ? [{ url: p.coverImage, alt: p.coverAlt || p.title }] : undefined,
      publishedTime: p.publishedAt?.toISOString(),
      modifiedTime: p.updatedAt.toISOString(),
    },
    twitter: {
      card: "summary_large_image",
      title: p.seoTitle || p.title,
      description: p.seoDescription || p.excerpt,
      images: p.coverImage ? [{ url: p.coverImage, alt: p.coverAlt || p.title }] : undefined,
    },
  };
}

export default async function SlugPage({ params }: Props) {
  const { slug } = await params;
  const r = await resolve(slug);
  if (!r) notFound();

  if (r.kind === "category") {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <p className="text-sm font-semibold uppercase tracking-wide text-ember-600">Topic</p>
        <h1 className="mt-1 font-serif text-4xl font-bold text-forest-900">{r.category.name}</h1>
        <p className="mt-2 max-w-2xl text-neutral-600">{r.category.description}</p>
        <div className="mt-8">
          {r.posts.length ? <PostGrid posts={r.posts} /> : <p>No guides here yet.</p>}
        </div>
      </div>
    );
  }

  const p = r.post;

  if (p.type === "page") {
    return (
      <article className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="font-serif text-4xl font-bold leading-tight text-forest-900">{p.title}</h1>
        {p.coverImage && (
          <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-2xl">
            <Image src={p.coverImage} alt={p.coverAlt} fill priority sizes="(min-width: 768px) 768px, 100vw" className="object-cover" />
          </div>
        )}
        <div className="mt-8">
          <Markdown products={p.products}>{p.content}</Markdown>
        </div>
      </article>
    );
  }

  const toc = tocOf(p.content);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: p.title,
    description: p.seoDescription || p.excerpt,
    image: p.coverImage ? [new URL(p.coverImage, SITE.url).toString()] : undefined,
    datePublished: p.publishedAt?.toISOString(),
    dateModified: p.updatedAt.toISOString(),
    keywords: p.tags.map((t) => t.name).join(", ") || undefined,
    publisher: { "@type": "Organization", name: SITE.name, logo: { "@type": "ImageObject", url: new URL("/icons/icon-512.png", SITE.url).toString() } },
    mainEntityOfPage: new URL(`/${p.slug}`, SITE.url).toString(),
  };

  return (
    <article className="pb-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <header className="mx-auto max-w-3xl px-4 pt-12">
        {p.categoryName && (
          <Link href={`/${p.categorySlug}`} className="text-sm font-semibold uppercase tracking-wide text-ember-600 hover:underline">
            {p.categoryName}
          </Link>
        )}
        <h1 className="mt-2 font-serif text-4xl font-bold leading-tight text-forest-900 sm:text-5xl">{p.title}</h1>
        <p className="mt-4 text-lg text-neutral-600">{p.excerpt}</p>
        <p className="mt-4 text-sm text-neutral-500">
          Updated {formatDate(p.updatedAt)} · {readingTime(p.content)} min read
        </p>
      </header>
      {p.coverImage && (
        <div className="relative mx-auto mt-8 aspect-[16/9] max-w-4xl overflow-hidden sm:rounded-2xl">
          <Image src={p.coverImage} alt={p.coverAlt} fill priority sizes="(min-width: 896px) 896px, 100vw" className="object-cover" />
        </div>
      )}
      <div className="mx-auto mt-10 max-w-3xl px-4">
        {p.showToc && toc.length >= 3 && (
          <nav aria-label="Table of contents" className="mb-10 rounded-xl border border-sand-200 bg-white p-5">
            <p className="font-serif text-lg font-bold text-forest-900">In this guide</p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-forest-700">
              {toc.map((h) => (
                <li key={h.id}>
                  <a href={`#${h.id}`} className="hover:underline">{h.text}</a>
                </li>
              ))}
            </ol>
          </nav>
        )}
        <Markdown products={p.products}>{p.content}</Markdown>
        {p.tags.length > 0 && (
          <p className="mt-10 flex flex-wrap gap-2 text-sm">
            {p.tags.map((t) => (
              <Link key={t.slug} href={`/tag/${t.slug}`} className="rounded-full bg-forest-100 px-3 py-1 text-forest-800 hover:bg-forest-50">
                #{t.name}
              </Link>
            ))}
          </p>
        )}
        <p className="mt-12 rounded-xl bg-sand-100 p-4 text-sm text-neutral-600">
          Campers Republic may earn a commission when you buy through links on this site, at no extra cost to you.{" "}
          <Link href="/disclosure" className="underline">Learn more</Link>.
        </p>
      </div>
    </article>
  );
}
