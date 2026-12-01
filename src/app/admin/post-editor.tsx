"use client";

import Link from "next/link";
import { useActionState, useDeferredValue, useMemo, useRef, useState } from "react";
import { Markdown } from "@/components/markdown";
import type { ProductBoxData } from "@/components/product-box";
import { analyzeSeo, countWords, parseKeywords, plain, ratingFor, type SeoTest } from "@/lib/seo/score";
import { slugify } from "@/lib/slug";
import { savePost, type FormState } from "./actions";
import { MediaPicker } from "./media-picker";

export type EditorPost = {
  id: number;
  type: "post" | "page";
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string | null;
  coverAlt: string;
  categoryId: number | null;
  status: string;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string;
  showToc: boolean;
  publishedAt: string | null;
  tags: string;
};

type Props = {
  post?: EditorPost;
  type: "post" | "page";
  categories: { id: number; name: string }[];
  usedKeywords: string[];
  minSeoScore: number;
  siteUrl: string;
  products: (ProductBoxData & { id: number })[];
  trashAction?: () => Promise<void>;
};

const RATING_BG = { good: "bg-rm-good", ok: "bg-rm-ok", bad: "bg-rm-bad", none: "bg-[#a7aaad]" };
const STATUS_TEXT: Record<string, string> = { draft: "Draft", pending: "Pending Review", published: "Published", trash: "Trash" };

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function PostEditor({ post, type, categories, usedKeywords, minSeoScore, siteUrl, products, trashAction }: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePost.bind(null, post?.id ?? null), undefined);
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!post);
  const [editingSlug, setEditingSlug] = useState(false);
  const [content, setContent] = useState(post?.content ?? "");
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [seoTitle, setSeoTitle] = useState(post?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(post?.seoDescription ?? "");
  const [keywords, setKeywords] = useState<string[]>(parseKeywords(post?.focusKeyword));
  const [kwDraft, setKwDraft] = useState("");
  const [coverImage, setCoverImage] = useState(post?.coverImage ?? "");
  const [coverAlt, setCoverAlt] = useState(post?.coverAlt ?? "");
  const [showToc, setShowToc] = useState(post?.showToc ?? true);
  const [status, setStatus] = useState(post?.status ?? "draft");
  const [tags, setTags] = useState(post?.tags ?? "");
  const [tagDraft, setTagDraft] = useState("");
  const [tab, setTab] = useState<"text" | "preview">("text");
  const [picker, setPicker] = useState<null | "featured" | "content">(null);
  const [productPicker, setProductPicker] = useState(false);
  const [rmTab, setRmTab] = useState<"general" | "snippet">("general");
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ basic: true, additional: true, title: true, content: true });
  const textRef = useRef<HTMLTextAreaElement>(null);

  const effSlug = slugTouched ? slug : slugify(title);
  const deferredContent = useDeferredValue(content);
  const seo = useMemo(
    () =>
      analyzeSeo({
        title,
        seoTitle,
        seoDescription,
        excerpt,
        slug: effSlug,
        content: deferredContent,
        focusKeyword: keywords.join(","),
        coverImage,
        coverAlt,
        usedKeywords,
        showToc: type === "post" ? showToc : true,
        siteHost: new URL(siteUrl).hostname,
      }),
    [title, seoTitle, seoDescription, excerpt, effSlug, deferredContent, keywords, coverImage, coverAlt, usedKeywords, showToc, siteUrl, type],
  );
  const words = useMemo(() => countWords(plain(deferredContent)), [deferredContent]);
  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const rating = ratingFor(seo.score, keywords.length > 0);
  const blocked = type === "post" && seo.score < minSeoScore;
  const isPublished = post?.status === "published";
  const label = type === "page" ? "Page" : "Post";

  function addKeyword(raw: string) {
    const add = parseKeywords(raw);
    if (!add.length) return;
    setKeywords((k) => parseKeywords([...k, ...add].join(",")));
    setKwDraft("");
  }

  function addTags(raw: string) {
    const merged = [...tags.split(","), ...raw.split(",")].map((t) => t.trim()).filter(Boolean);
    setTags([...new Set(merged)].join(", "));
    setTagDraft("");
  }

  function insert(before: string, after = "", placeholder = "") {
    const el = textRef.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const sel = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  }

  function insertBlock(text: string) {
    const el = textRef.current;
    const pos = el ? el.selectionStart : content.length;
    const before = content.slice(0, pos);
    const pad = before && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    setContent(`${before}${pad}${text}\n\n${content.slice(pos).replace(/^\n+/, "")}`);
    setTab("text");
  }

  function linePrefix(prefix: string) {
    const el = textRef.current;
    if (!el) return;
    const { selectionStart: s, value } = el;
    const lineStart = value.lastIndexOf("\n", s - 1) + 1;
    setContent(value.slice(0, lineStart) + prefix + value.slice(lineStart));
    requestAnimationFrame(() => el.focus());
  }

  const tagList = tags.split(",").map((t) => t.trim()).filter(Boolean);
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const snippetTitle = seoTitle || title || "Add a title";
  const snippetDesc = seoDescription || excerpt || plain(content).slice(0, 155);

  const statusIcon = (t: SeoTest) =>
    t.status === "pass" ? (
      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rm-good text-[10px] text-white" aria-label="Passed">✓</span>
    ) : t.status === "warn" ? (
      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rm-ok text-[10px] font-bold text-white" aria-label="Needs work">!</span>
    ) : (
      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-rm-bad text-[10px] text-white" aria-label="Failed">✕</span>
    );


  function runTool(name: string) {
    switch (name) {
      case "Bold": return insert("**", "**", "bold text");
      case "Italic": return insert("_", "_", "italic text");
      case "Heading 2": return linePrefix("## ");
      case "Heading 3": return linePrefix("### ");
      case "Bulleted list": return linePrefix("- ");
      case "Numbered list": return linePrefix("1. ");
      case "Quote": return linePrefix("> ");
      case "Insert link": {
        const url = prompt("Link URL (https://… or /internal-page)");
        if (url) insert("[", `](${url})`, "link text");
        return;
      }
      case "Insert table": return insertBlock("| Column 1 | Column 2 |\n|---|---|\n| Cell | Cell |");
      case "Horizontal line": return insertBlock("---");
    }
  }
  return (
    <form action={action} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="slug" value={effSlug} />
      <input type="hidden" name="content" value={content} />
      <input type="hidden" name="focusKeyword" value={keywords.join(",")} />
      <input type="hidden" name="coverImage" value={coverImage} />
      <input type="hidden" name="coverAlt" value={coverAlt} />
      <input type="hidden" name="tags" value={tags} />
      <input type="hidden" name="seoTitle" value={seoTitle} />
      <input type="hidden" name="seoDescription" value={seoDescription} />
      {type === "post" && showToc && <input type="hidden" name="showToc" value="on" />}

      {/* ---------- Main column ---------- */}
      <div className="min-w-0 space-y-5">
        {state?.error && (
          <div role="alert" className="wp-notice wp-notice-error !m-0">
            <p>{state.error}</p>
            {state.failed && state.failed.length > 0 && (
              <ul className="mt-1 list-disc pl-5 text-[13px]">
                {state.failed.slice(0, 8).map((f) => <li key={f}>{f}</li>)}
              </ul>
            )}
          </div>
        )}
        <div>
          <label htmlFor="title" className="sr-only">Add title</label>
          <input
            id="title"
            name="title"
            type="text"
            placeholder="Add title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="!h-auto w-full !px-2.5 !py-1.5 !text-[1.7em] leading-tight"
            required
          />
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px] text-wp-muted">
            <strong className="text-[#1d2327]">Permalink:</strong>
            <span className="break-all">{siteUrl.replace(/\/$/, "")}/</span>
            {editingSlug ? (
              <>
                <input
                  aria-label="URL slug"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))}
                  className="!min-h-6 w-60 !text-[13px]"
                  autoFocus
                />
                <button type="button" className="wp-btn !min-h-6 !leading-5" onClick={() => { setSlug(slugify(slug) || slugify(title)); setSlugTouched(true); setEditingSlug(false); }}>OK</button>
              </>
            ) : (
              <>
                <span className="break-all bg-[#fffbcc] font-semibold text-[#1d2327]">{effSlug || "…"}</span>
                <button type="button" className="wp-btn !min-h-6 !leading-5" onClick={() => { setSlug(effSlug); setEditingSlug(true); }}>Edit</button>
              </>
            )}
            {isPublished && <Link href={`/${post!.slug}`} target="_blank" className="wp-btn !min-h-6 !leading-5">View {label}</Link>}
          </div>
        </div>

        {/* Editor */}
        <div>
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            <button type="button" className="wp-btn" onClick={() => setPicker("content")}>
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M3 4h14v12H3V4Zm1 2v7l3.5-3.5L10 12l3-3 3 3V6H4Z" /></svg>
              Add Media
            </button>
            <button type="button" className="wp-btn" onClick={() => setProductPicker(true)}>
              <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden><path d="M2 3h2.2l.6 2H18l-2 7H6.6l.4 1.5H16V15H5.9L3.4 4.5H2V3Zm5 13.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm8 0a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Z" /></svg>
              Add Affiliate Product
            </button>
          </div>
          <div className="border border-wp-light bg-[#f6f7f7]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-wp-light px-1.5">
              <div className="flex flex-wrap gap-0.5 py-1" role="toolbar" aria-label="Formatting">
                {([
                  ["B", "Bold"],
                  ["I", "Italic"],
                  ["H2", "Heading 2"],
                  ["H3", "Heading 3"],
                  ["•", "Bulleted list"],
                  ["1.", "Numbered list"],
                  ["❝", "Quote"],
                  ["🔗", "Insert link"],
                  ["▦", "Insert table"],
                  ["—", "Horizontal line"],
                ] as const).map(([t, name]) => (
                  <button
                    key={name}
                    type="button"
                    title={name}
                    aria-label={name}
                    onClick={() => runTool(name)}
                    disabled={tab !== "text"}
                    className="min-w-7 rounded px-1.5 py-1 text-[13px] font-semibold text-[#1d2327] hover:bg-white disabled:opacity-40"
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="flex self-end">
                {(["preview", "text"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`-mb-px border border-b-0 px-3 py-1.5 text-[13px] ${tab === t ? "border-wp-light bg-white text-[#1d2327]" : "border-transparent text-wp-muted"}`}
                  >
                    {t === "text" ? "Text" : "Preview"}
                  </button>
                ))}
              </div>
            </div>
            {tab === "text" ? (
              <textarea
                ref={textRef}
                aria-label="Content (Markdown)"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={26}
                spellCheck
                className="block w-full !rounded-none !border-0 font-mono !text-[14px] !shadow-none"
              />
            ) : (
              <div className="min-h-[520px] bg-white px-6 py-4">
                <Markdown products={productMap}>{content || "_Nothing to preview yet._"}</Markdown>
              </div>
            )}
            <div className="flex justify-between border-t border-wp-light bg-[#f6f7f7] px-2.5 py-1 text-[12px] text-wp-muted">
              <span>Word count: {words}</span>
              <span>Markdown · shortcode <code>[product id=&quot;N&quot;]</code> adds a product box</span>
            </div>
          </div>
        </div>

        {/* Rank Math metabox */}
        <section className="postbox" aria-label="Rank Math SEO">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2">
              <svg viewBox="0 0 20 20" className="h-4 w-4 text-[#e74c3c]" fill="currentColor" aria-hidden><path d="M3 16h14v2H3v-2Zm1-6h3v5H4v-5Zm4.5-4h3v9h-3V6Zm4.5-3h3v12h-3V3Z" /></svg>
              Rank Math SEO
            </span>
            <span className={`rounded-full px-3 py-1 text-[13px] font-bold text-white ${RATING_BG[rating]}`}>
              {keywords.length ? `${seo.score} / 100` : "N/A"}
            </span>
          </header>
          <div className="flex border-b border-wp-light px-3">
            {(["general", "snippet"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setRmTab(t)}
                className={`-mb-px border-b-2 px-3 py-2 text-[13px] ${rmTab === t ? "border-wp-blue font-semibold text-[#1d2327]" : "border-transparent text-wp-blue"}`}
              >
                {t === "general" ? "General" : "Edit Snippet"}
              </button>
            ))}
          </div>
          <div className="space-y-4 p-3 sm:p-4">
            {/* Google preview */}
            <div className="rounded border border-wp-light p-3">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-wp-muted">Preview</p>
              <p className="truncate text-[14px] text-[#202124]">{host} › {effSlug || "…"}</p>
              <p className="truncate text-[20px] leading-snug text-[#1a0dab]">{snippetTitle.length > 60 ? `${snippetTitle.slice(0, 60)}…` : snippetTitle}</p>
              <p className="line-clamp-2 text-[14px] text-[#4d5156]">{snippetDesc.length > 160 ? `${snippetDesc.slice(0, 160)}…` : snippetDesc}</p>
            </div>

            {rmTab === "snippet" ? (
              <div className="space-y-3">
                <label className="block">
                  <span className="flex justify-between font-semibold">Title <span className={`font-normal ${seoTitle.length > 60 ? "text-wp-red" : "text-wp-muted"}`}>{(seoTitle || title).length} / 60</span></span>
                  <input type="text" value={seoTitle} placeholder={title} onChange={(e) => setSeoTitle(e.target.value)} className="mt-1 w-full" />
                </label>
                <label className="block">
                  <span className="font-semibold">Permalink</span>
                  <input type="text" value={effSlug} onChange={(e) => { setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-")); setSlugTouched(true); }} className="mt-1 w-full font-mono" />
                </label>
                <label className="block">
                  <span className="flex justify-between font-semibold">Description <span className={`font-normal ${seoDescription.length > 160 ? "text-wp-red" : "text-wp-muted"}`}>{seoDescription.length} / 160</span></span>
                  <textarea value={seoDescription} rows={3} placeholder="Write a meta description with your focus keyword, 120 to 160 characters." onChange={(e) => setSeoDescription(e.target.value)} className="mt-1 w-full" />
                </label>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="kw" className="font-semibold">Focus Keyword</label>
                  <div className="mt-1 flex min-h-[34px] flex-wrap items-center gap-1.5 rounded border border-[#8c8f94] bg-white p-1">
                    {keywords.map((k, i) => (
                      <span key={k} className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[13px] ${i === 0 ? "bg-wp-blue text-white" : "bg-wp-bg text-[#1d2327]"}`}>
                        {i === 0 && <span title="Primary keyword" aria-label="Primary">★</span>}
                        {k}
                        <button type="button" aria-label={`Remove ${k}`} onClick={() => setKeywords(keywords.filter((x) => x !== k))} className="ml-0.5 opacity-70 hover:opacity-100">×</button>
                      </span>
                    ))}
                    {keywords.length < 5 && (
                      <input
                        id="kw"
                        value={kwDraft}
                        onChange={(e) => (e.target.value.includes(",") ? addKeyword(e.target.value) : setKwDraft(e.target.value))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") { e.preventDefault(); addKeyword(kwDraft); }
                          if (e.key === "Backspace" && !kwDraft && keywords.length) setKeywords(keywords.slice(0, -1));
                        }}
                        onBlur={() => addKeyword(kwDraft)}
                        placeholder={keywords.length ? "Add a secondary keyword" : "Example: camping stove"}
                        className="!min-h-6 min-w-40 flex-1 !border-0 !shadow-none"
                      />
                    )}
                  </div>
                  <p className="mt-1 text-[12px] text-wp-muted">
                    Press Enter after each keyword. The first is the primary keyword; add a secondary one too. Density: {seo.stats.primaryDensity}% primary
                    {seo.secondary ? `, ${seo.stats.secondaryCount}× secondary` : ""}.
                  </p>
                </div>

                {seo.groups.map((g) => {
                  const errors = g.tests.filter((t) => t.status !== "pass").length;
                  return (
                    <div key={g.id} className="rounded border border-wp-light">
                      <button
                        type="button"
                        onClick={() => setOpenGroups((o) => ({ ...o, [g.id]: !o[g.id] }))}
                        className="flex w-full items-center justify-between px-3 py-2 text-left font-semibold text-[#1d2327]"
                        aria-expanded={openGroups[g.id]}
                      >
                        {g.name}
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${errors ? "bg-[#fbeaea] text-rm-bad" : "bg-[#e7f7f1] text-rm-good"}`}>
                          {errors ? `✕ ${errors} Error${errors > 1 ? "s" : ""}` : "✓ All Good"}
                        </span>
                      </button>
                      {openGroups[g.id] && (
                        <ul className="space-y-2 border-t border-wp-light px-3 py-2.5">
                          {g.tests.map((t) => (
                            <li key={t.id} className="flex gap-2 text-[13px]">
                              {statusIcon(t)}
                              <span>{t.message}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </section>

        {type === "post" && (
          <section className="postbox">
            <h2><label htmlFor="excerpt">Excerpt</label></h2>
            <div className="p-3">
              <textarea id="excerpt" name="excerpt" rows={3} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} className="w-full" />
              <p className="mt-1 text-[13px] text-wp-muted">A short summary shown on blog cards and used as the meta description when none is set.</p>
            </div>
          </section>
        )}
        {type === "page" && <input type="hidden" name="excerpt" value={excerpt} />}
      </div>

      {/* ---------- Sidebar ---------- */}
      <div className="space-y-5">
        <section className="postbox">
          <h2>Publish</h2>
          <div className="space-y-2.5 p-3">
            <div className="flex flex-wrap justify-between gap-2">
              {!isPublished && (
                <button name="intent" value="draft" disabled={pending} className="wp-btn">Save Draft</button>
              )}
              {isPublished && (
                <Link href={`/${post!.slug}`} target="_blank" className="wp-btn ml-auto">View</Link>
              )}
            </div>
            <p className="flex items-center gap-1.5">
              <span aria-hidden>📌</span> Status: <strong>{STATUS_TEXT[status] ?? status}</strong>
              {isPublished && (
                <select aria-label="Change status" value={status} onChange={(e) => setStatus(e.target.value)} className="ml-auto max-w-[110px] !min-h-6 !text-[12px]">
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="pending">Pending Review</option>
                </select>
              )}
            </p>
            <p className="flex items-center gap-1.5"><span aria-hidden>👁</span> Visibility: <strong>Public</strong></p>
            <label className="block">
              <span className="flex items-center gap-1.5"><span aria-hidden>📅</span> {isPublished ? "Published on:" : "Publish date:"}</span>
              <input type="datetime-local" name="publishedAt" defaultValue={toLocalInput(post?.publishedAt ?? null)} className="mt-1 w-full !text-[13px]" />
            </label>
            <p className="flex items-center gap-1.5">
              <span aria-hidden>📊</span> SEO:
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold text-white ${RATING_BG[rating]}`}>{keywords.length ? `${seo.score} / 100` : "N/A"}</span>
            </p>
            {blocked && (
              <p className="rounded bg-[#fcf0f1] px-2 py-1.5 text-[12px] text-[#8a2424]">
                Publishing unlocks at {minSeoScore} / 100. You can still save a draft.
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-wp-light bg-[#f6f7f7] px-3 py-2.5">
            {trashAction ? (
              <button formAction={trashAction} formNoValidate className="wp-btn-link-delete">Move to Trash</button>
            ) : <span />}
            {isPublished ? (
              <button name="intent" value={status === "published" ? "publish" : status === "pending" ? "pending" : "draft"} disabled={pending} className="wp-btn wp-btn-primary">
                {pending ? "Saving…" : "Update"}
              </button>
            ) : (
              <span className="flex gap-1.5">
                {type === "post" && (
                  <button name="intent" value="pending" disabled={pending} className="wp-btn" title="Save and mark as Pending Review">Submit for Review</button>
                )}
                <button name="intent" value="publish" disabled={pending || blocked} className="wp-btn wp-btn-primary" title={blocked ? `Needs an SEO score of ${minSeoScore}` : undefined}>
                  {pending ? "Saving…" : "Publish"}
                </button>
              </span>
            )}
          </div>
        </section>

        {type === "post" && (
          <>
            <section className="postbox">
              <h2>Categories</h2>
              <div className="max-h-48 space-y-1.5 overflow-y-auto p-3">
                <label className="flex items-center gap-2">
                  <input type="radio" name="categoryId" value="" defaultChecked={!post?.categoryId} /> Uncategorized
                </label>
                {categories.map((c) => (
                  <label key={c.id} className="flex items-center gap-2">
                    <input type="radio" name="categoryId" value={c.id} defaultChecked={post?.categoryId === c.id} /> {c.name}
                  </label>
                ))}
              </div>
              <p className="border-t border-wp-light px-3 py-2"><Link href="/admin/categories">+ Add New Category</Link></p>
            </section>

            <section className="postbox">
              <h2>Tags</h2>
              <div className="p-3">
                <div className="flex gap-1.5">
                  <input
                    aria-label="Add new tag"
                    value={tagDraft}
                    onChange={(e) => setTagDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTags(tagDraft); } }}
                    className="min-w-0 flex-1"
                  />
                  <button type="button" className="wp-btn" onClick={() => addTags(tagDraft)}>Add</button>
                </div>
                <p className="mt-1 text-[12px] italic text-wp-muted">Separate tags with commas</p>
                <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                  {tagList.map((t) => (
                    <li key={t} className="flex items-center gap-1">
                      <button type="button" aria-label={`Remove tag ${t}`} onClick={() => setTags(tagList.filter((x) => x !== t).join(", "))} className="flex h-4 w-4 items-center justify-center rounded-full border border-wp-muted text-[10px] leading-none text-wp-muted hover:border-wp-red hover:text-wp-red">×</button>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="postbox">
              <h2>Table of Contents</h2>
              <div className="p-3">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={showToc} onChange={(e) => setShowToc(e.target.checked)} />
                  Show a table of contents on this post
                </label>
                <p className="mt-1 text-[12px] text-wp-muted">Built from the H2 headings. It appears when the post has at least 3 ({seo.stats.h2} now).</p>
              </div>
            </section>
          </>
        )}

        <section className="postbox">
          <h2>Featured image</h2>
          <div className="space-y-2 p-3">
            {coverImage ? (
              <>
                <button type="button" onClick={() => setPicker("featured")} className="block w-full" aria-label="Change featured image">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={coverImage} alt="" className="w-full" />
                </button>
                <label className="block">
                  <span className="text-[12px] font-semibold">Alt text</span>
                  <input type="text" value={coverAlt} onChange={(e) => setCoverAlt(e.target.value)} className="mt-0.5 w-full" placeholder="Describe the image (include the focus keyword)" />
                </label>
                <p className="text-[12px] text-wp-muted">Click the image to edit or update</p>
                <button type="button" className="wp-btn-link-delete" onClick={() => { setCoverImage(""); setCoverAlt(""); }}>Remove featured image</button>
              </>
            ) : (
              <button type="button" onClick={() => setPicker("featured")} className="text-wp-blue underline">Set featured image</button>
            )}
          </div>
        </section>
      </div>

      {picker && (
        <MediaPicker
          title={picker === "featured" ? "Featured image" : "Add media"}
          button={picker === "featured" ? "Set featured image" : "Insert into post"}
          onClose={() => setPicker(null)}
          onSelect={(m) => {
            if (picker === "featured") {
              setCoverImage(m.url);
              setCoverAlt(m.alt || coverAlt || keywords[0] || title);
            } else {
              insertBlock(`![${m.alt || keywords[0] || title}](${m.url})`);
            }
            setPicker(null);
          }}
        />
      )}

      {productPicker && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal aria-label="Insert affiliate product">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto bg-white">
            <div className="flex items-center justify-between border-b border-wp-light px-4 py-3">
              <h2 className="text-[20px] font-semibold">Insert affiliate product</h2>
              <button type="button" onClick={() => setProductPicker(false)} aria-label="Close dialog" className="p-2 text-2xl leading-none">×</button>
            </div>
            {products.length === 0 ? (
              <p className="p-4">No products yet. <Link href="/admin/products/new" target="_blank">Add one</Link>, then come back.</p>
            ) : (
              <ul className="divide-y divide-wp-light">
                {products.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-wp-bg"
                      onClick={() => { insertBlock(`[product id="${p.id}"]`); setProductPicker(false); }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.image ? <img src={p.image} alt="" className="h-10 w-10 object-contain" /> : <span className="h-10 w-10 bg-wp-bg" />}
                      <span className="flex-1">{p.name}</span>
                      <span className="text-wp-muted">{p.price}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="border-t border-wp-light px-4 py-2.5"><Link href="/admin/products/new" target="_blank">+ Add New Product</Link></p>
          </div>
        </div>
      )}
    </form>
  );
}
