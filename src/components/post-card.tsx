import Image from "next/image";
import Link from "next/link";
import type { PostSummary } from "@/lib/posts";
import { formatDate } from "@/lib/format";

function Meta({ post, light = false }: { post: PostSummary; light?: boolean }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-2 text-xs ${light ? "text-white/80" : "text-neutral-500"}`}>
      <time dateTime={post.publishedAt?.toISOString()}>{formatDate(post.publishedAt)}</time>
      <span aria-hidden>·</span>
      <span>{post.readingMinutes} min read</span>
    </p>
  );
}

function CategoryBadge({ post, className = "" }: { post: PostSummary; className?: string }) {
  if (!post.categoryName) return null;
  return (
    <Link
      href={`/${post.categorySlug}`}
      className={`inline-block rounded-full bg-ember-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-ember-600 ${className}`}
    >
      {post.categoryName}
    </Link>
  );
}

export function PostCard({ post, priority = false }: { post: PostSummary; priority?: boolean }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-sand-200 transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="relative aspect-[3/2] overflow-hidden bg-sand-100">
        {post.coverImage && (
          <Image
            src={post.coverImage}
            alt=""
            fill
            priority={priority}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-700 group-hover:scale-105"
          />
        )}
        <CategoryBadge post={post} className="absolute left-4 top-4 z-10" />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <Meta post={post} />
        <h3 className="mt-2 font-serif text-xl font-bold leading-snug text-forest-900">
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-forest-600">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-neutral-600">{post.excerpt}</p>
        <p className="mt-5 text-sm font-semibold text-ember-600">
          Read the guide <span className="inline-block transition group-hover:translate-x-1">→</span>
        </p>
      </div>
    </article>
  );
}

/** Lead story card: photo with a solid text panel (cover images often carry their own text). */
export function FeatureCard({ post, priority = false, size = "lg" }: { post: PostSummary; priority?: boolean; size?: "lg" | "sm" }) {
  const lg = size === "lg";
  return (
    <article
      className={`group relative flex h-full overflow-hidden rounded-3xl bg-forest-900 shadow-lg transition duration-300 hover:-translate-y-1 hover:shadow-xl ${lg ? "flex-col" : "flex-col sm:flex-row lg:flex-col"}`}
    >
      <div className={`relative shrink-0 overflow-hidden bg-forest-800 ${lg ? "aspect-[16/9]" : "aspect-[16/9] sm:aspect-auto sm:w-2/5 lg:aspect-[16/7] lg:w-full"}`}>
        {post.coverImage && (
          <Image
            src={post.coverImage}
            alt=""
            fill
            priority={priority}
            sizes={lg ? "(min-width: 1024px) 66vw, 100vw" : "(min-width: 1024px) 33vw, 100vw"}
            className="object-cover transition duration-700 group-hover:scale-105"
          />
        )}
      </div>
      <div className={`flex flex-1 flex-col ${lg ? "p-6 sm:p-8" : "p-5"}`}>
        <div><CategoryBadge post={post} className="relative z-10" /></div>
        <h3 className={`mt-3 font-serif font-bold leading-tight text-white ${lg ? "text-2xl sm:text-3xl" : "text-lg"}`}>
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-ember-500">
            {post.title}
          </Link>
        </h3>
        {lg && <p className="mt-3 line-clamp-2 max-w-2xl text-base text-white/80">{post.excerpt}</p>}
        <div className="mt-auto pt-4">
          <Meta post={post} light />
        </div>
      </div>
    </article>
  );
}

/** Compact numbered row, used for "popular" lists. */
export function PostRow({ post, n }: { post: PostSummary; n: number }) {
  return (
    <article className="group relative flex items-center gap-4">
      <span className="font-serif text-4xl font-bold text-sand-200 group-hover:text-ember-500">{String(n).padStart(2, "0")}</span>
      <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-sand-100">
        {post.coverImage && <Image src={post.coverImage} alt="" fill sizes="80px" className="object-cover" />}
      </div>
      <div className="min-w-0">
        <h3 className="line-clamp-2 font-serif text-base font-bold leading-snug text-forest-900">
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-forest-600">
            {post.title}
          </Link>
        </h3>
        <p className="mt-0.5 text-xs text-neutral-500">{post.readingMinutes} min read</p>
      </div>
    </article>
  );
}

export function PostGrid({ posts }: { posts: PostSummary[] }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p, i) => (
        <PostCard key={p.id} post={p} priority={i < 3} />
      ))}
    </div>
  );
}
