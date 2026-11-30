import type { Metadata } from "next";
import Link from "next/link";
import { FeatureCard, PostCard, PostRow } from "@/components/post-card";
import { getCategories, loadPosts } from "@/lib/posts";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Camping Blog: Gear Guides, Checklists & RV Tips",
  description: "Every Campers Republic guide in one place: honest gear reviews, packing checklists, RV living advice and glamping ideas.",
  alternates: { canonical: "/blog" },
};

type Search = { q?: string; category?: string; page?: string };

const START_HERE = [
  { href: "/weekend-camping-checklist", label: "Weekend camping checklist", emoji: "🎒" },
  { href: "/beginners-car-camping-tips", label: "Car camping for beginners", emoji: "🚙" },
  { href: "/how-to-sleep-better-in-a-tent", label: "Sleep better in a tent", emoji: "🌙" },
  { href: "/rv-camping-essentials-checklist", label: "RV camping essentials", emoji: "🚐" },
];

function href(params: Search) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `/blog?${s}` : "/blog";
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q = "", category = "", page = "1" } = await searchParams;
  const [all, categories, settings] = await Promise.all([loadPosts(), getCategories(), getSettings()]);

  const query = q.trim().toLowerCase();
  const filtered = all.filter(
    (p) =>
      (!category || p.categorySlug === category) &&
      (!query || `${p.title} ${p.excerpt} ${p.categoryName ?? ""}`.toLowerCase().includes(query)),
  );
  const browsing = !!(query || category);
  const perPage = Math.max(3, settings.postsPerPage);
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);

  // Magazine layout on the first unfiltered page: 1 lead + 2 side stories + "popular" list.
  const showFeature = !browsing && pageNum === 1 && filtered.length >= 4;
  const lead = showFeature ? filtered[0] : null;
  const side = showFeature ? filtered.slice(1, 3) : [];
  const rest = showFeature ? filtered.slice(3) : filtered;
  const pages = Math.max(1, Math.ceil(rest.length / perPage));
  const current = Math.min(pageNum, pages);
  const shown = rest.slice((current - 1) * perPage, current * perPage);
  const popular = [...all].sort((a, b) => b.readingMinutes - a.readingMinutes).slice(0, 5);
  const activeCat = categories.find((c) => c.slug === category);

  return (
    <>
      {/* Masthead */}
      <section className="relative isolate overflow-hidden bg-forest-900 text-white">
        <svg aria-hidden viewBox="0 0 1440 220" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 -z-10 h-40 w-full text-forest-800">
          <path fill="currentColor" d="M0 220V130l120-60 110 50 150-90 130 70 120-40 160 80 140-100 170 90 120-50 220 100v40Z" />
        </svg>
        <svg aria-hidden viewBox="0 0 1440 220" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 -z-10 h-24 w-full text-forest-700/70">
          <path fill="currentColor" d="M0 220v-70l200-50 180 60 220-70 200 70 180-40 240 60 220-60v100Z" />
        </svg>
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:pb-24 sm:pt-20">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-ember-500 ring-1 ring-white/15">
            <span className="h-1.5 w-1.5 rounded-full bg-ember-500" /> The Campers Republic Journal
          </p>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl font-bold leading-tight sm:text-6xl">
            {activeCat ? activeCat.name : query ? <>Results for “{q}”</> : <>Field-tested advice for your next night outside.</>}
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-forest-100/85">
            {activeCat?.description ||
              "Honest gear guides, printable checklists and RV know-how. No fluff, no catalog photos, just what works at camp."}
          </p>

          <form action="/blog" className="mt-8 flex max-w-xl overflow-hidden rounded-full bg-white p-1.5 shadow-xl ring-1 ring-black/5">
            {category && <input type="hidden" name="category" value={category} />}
            <label htmlFor="blog-search" className="sr-only">Search guides</label>
            <input
              id="blog-search"
              name="q"
              defaultValue={q}
              placeholder="Search tents, stoves, RV tips…"
              className="min-w-0 flex-1 bg-transparent px-4 text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
            />
            <button className="rounded-full bg-ember-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ember-600">Search</button>
          </form>

          <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4 text-sm">
            <div><dt className="text-forest-100/70">Guides</dt><dd className="font-serif text-3xl font-bold">{all.length}</dd></div>
            <div><dt className="text-forest-100/70">Topics</dt><dd className="font-serif text-3xl font-bold">{categories.filter((c) => c.count).length}</dd></div>
            <div><dt className="text-forest-100/70">Reading time</dt><dd className="font-serif text-3xl font-bold">{all.reduce((n, p) => n + p.readingMinutes, 0)} min</dd></div>
          </dl>
        </div>
      </section>

      {/* Topic pills */}
      <nav aria-label="Topics" className="border-b border-sand-200 bg-sand-50">
        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
          <Link
            href={href({ q })}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ${!category ? "bg-forest-900 text-white" : "bg-white text-forest-800 ring-1 ring-sand-200 hover:ring-forest-600"}`}
          >
            All
          </Link>
          {categories.filter((c) => c.count).map((c) => (
            <Link
              key={c.id}
              href={href({ q, category: c.slug })}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ${category === c.slug ? "bg-forest-900 text-white" : "bg-white text-forest-800 ring-1 ring-sand-200 hover:ring-forest-600"}`}
            >
              {c.name} <span className="opacity-60">{c.count}</span>
            </Link>
          ))}
        </div>
      </nav>

      <div className="mx-auto max-w-6xl px-4 py-12">
        {lead && (
          <section aria-label="Featured" className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <FeatureCard post={lead} priority />
            </div>
            <div className="grid gap-6">
              {side.map((p) => <FeatureCard key={p.id} post={p} size="sm" priority />)}
            </div>
          </section>
        )}

        {lead && (
          <section className="mt-12 grid gap-8 rounded-3xl bg-white p-6 ring-1 ring-sand-200 sm:p-8 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-ember-600">New here?</p>
              <h2 className="mt-2 font-serif text-2xl font-bold text-forest-900">Start with these four</h2>
              <p className="mt-2 text-sm text-neutral-600">The guides our readers come back to before every trip.</p>
              <ul className="mt-5 grid gap-2 sm:grid-cols-2">
                {START_HERE.map((s) => (
                  <li key={s.href}>
                    <Link href={s.href} className="flex items-center gap-3 rounded-2xl bg-sand-50 px-4 py-3 text-sm font-semibold text-forest-900 ring-1 ring-sand-200 hover:bg-forest-50 hover:ring-forest-600">
                      <span className="text-xl" aria-hidden>{s.emoji}</span>{s.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-ember-600">Deep dives</p>
              <h2 className="mt-2 font-serif text-2xl font-bold text-forest-900">Most in-depth guides</h2>
              <ol className="mt-5 grid gap-4">
                {popular.map((p, i) => <li key={p.id}><PostRow post={p} n={i + 1} /></li>)}
              </ol>
            </div>
          </section>
        )}

        <section className={lead ? "mt-14" : ""}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-serif text-3xl font-bold text-forest-900">
              {browsing ? `${filtered.length} ${filtered.length === 1 ? "guide" : "guides"}` : "Latest guides"}
            </h2>
            {browsing && <Link href="/blog" className="text-sm font-semibold text-forest-700 hover:underline">Clear filters</Link>}
          </div>
          {shown.length ? (
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((p, i) => <PostCard key={p.id} post={p} priority={!lead && i < 3} />)}
            </div>
          ) : (
            <div className="mt-6 rounded-3xl bg-white p-10 text-center ring-1 ring-sand-200">
              <p className="text-4xl" aria-hidden>🏕️</p>
              <p className="mt-3 font-serif text-xl font-bold text-forest-900">Nothing matches that search yet.</p>
              <p className="mt-1 text-sm text-neutral-600">Try a broader word like “tent” or “RV”, or browse all guides.</p>
              <Link href="/blog" className="mt-5 inline-block rounded-full bg-ember-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-ember-600">See all guides</Link>
            </div>
          )}

          {pages > 1 && (
            <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">
              {current > 1 && <Link href={href({ q, category, page: String(current - 1) })} className="rounded-full px-4 py-2 text-sm font-semibold text-forest-800 ring-1 ring-sand-200 hover:bg-white">← Newer</Link>}
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <Link
                  key={n}
                  href={href({ q, category, page: n === 1 ? "" : String(n) })}
                  aria-current={n === current ? "page" : undefined}
                  className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold ${n === current ? "bg-forest-900 text-white" : "text-forest-800 ring-1 ring-sand-200 hover:bg-white"}`}
                >
                  {n}
                </Link>
              ))}
              {current < pages && <Link href={href({ q, category, page: String(current + 1) })} className="rounded-full px-4 py-2 text-sm font-semibold text-forest-800 ring-1 ring-sand-200 hover:bg-white">Older →</Link>}
            </nav>
          )}
        </section>

        {/* Closing CTA */}
        <section className="relative isolate mt-16 overflow-hidden rounded-3xl bg-ember-500 px-6 py-10 text-white sm:px-10">
          <div aria-hidden className="absolute -right-10 -top-10 -z-10 h-48 w-48 rounded-full bg-ember-600/60" />
          <div aria-hidden className="absolute -bottom-16 right-24 -z-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
            <div>
              <h2 className="font-serif text-3xl font-bold">Heading out this weekend?</h2>
              <p className="mt-2 max-w-xl text-white/90">Grab the printable packing list we use ourselves. Two nights, one bin, nothing forgotten.</p>
            </div>
            <Link href="/weekend-camping-checklist" className="justify-self-start rounded-full bg-white px-6 py-3 font-semibold text-ember-600 shadow hover:bg-sand-50">
              Get the checklist →
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
