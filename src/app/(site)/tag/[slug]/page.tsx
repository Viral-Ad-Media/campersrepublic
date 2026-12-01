import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostGrid } from "@/components/post-card";
import { loadTag } from "@/lib/posts";

// Cached, and regenerated at most once a day. Saving a post in the admin refreshes it at once.
export const revalidate = 86400;

// Nothing is built ahead of time, so the build never needs the database: each page is
// rendered on its first visit, then cached (see revalidate above).
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const t = /^[a-z0-9-]+$/.test(slug) ? await loadTag(slug) : null;
  if (!t) return {};
  return {
    title: `${t.tag.name} Guides`,
    description: t.tag.description || `Campers Republic guides tagged ${t.tag.name}.`,
    alternates: { canonical: `/tag/${slug}` },
  };
}

export default async function TagPage({ params }: Props) {
  const { slug } = await params;
  const t = /^[a-z0-9-]+$/.test(slug) ? await loadTag(slug) : null;
  if (!t) notFound();
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-wide text-ember-600">Tag</p>
      <h1 className="mt-1 font-serif text-4xl font-bold text-forest-900">{t.tag.name}</h1>
      {t.tag.description && <p className="mt-2 max-w-2xl text-neutral-600">{t.tag.description}</p>}
      <div className="mt-8">{t.posts.length ? <PostGrid posts={t.posts} /> : <p>No guides here yet.</p>}</div>
    </div>
  );
}
