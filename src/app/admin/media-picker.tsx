"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { listMedia, uploadMedia, type MediaItem } from "./media/actions";

/** WordPress-style "Select or Upload Media" modal. */
export function MediaPicker({
  title = "Select or Upload Media",
  button = "Select",
  onSelect,
  onClose,
}: {
  title?: string;
  button?: string;
  onSelect: (item: MediaItem) => void;
  onClose: () => void;
}) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [tab, setTab] = useState<"library" | "upload">("library");
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listMedia().then((r) => {
      setItems(r);
      if (!r.length) setTab("upload");
    });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function upload(files: FileList | null) {
    if (!files?.length) return;
    const fd = new FormData();
    for (const f of Array.from(files)) fd.append("files", f);
    start(async () => {
      const r = await uploadMedia(fd);
      setErrors(r.errors);
      setItems((prev) => [...r.items, ...(prev ?? [])]);
      if (r.items[0]) setSelected(r.items[0]);
      setTab("library");
    });
  }

  const shown = (items ?? []).filter((m) => !q || `${m.filename} ${m.alt}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-0 sm:p-6" role="dialog" aria-modal aria-label={title}>
      <div className="flex h-full w-full max-w-6xl flex-col bg-white sm:h-[90vh]">
        <div className="flex items-center justify-between border-b border-wp-light px-4 py-3">
          <h2 className="text-[22px] font-semibold text-[#1d2327]">{title}</h2>
          <button onClick={onClose} aria-label="Close dialog" className="p-2 text-2xl leading-none text-wp-muted hover:text-[#1d2327]">×</button>
        </div>
        <div className="flex gap-1 border-b border-wp-light px-4">
          {(["upload", "library"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`-mb-px border-b-4 px-3 py-2 text-[14px] ${tab === t ? "border-wp-blue font-semibold text-[#1d2327]" : "border-transparent text-wp-blue"}`}
            >
              {t === "upload" ? "Upload files" : "Media Library"}
            </button>
          ))}
        </div>
        {errors.length > 0 && <p className="mx-4 mt-3 border-l-4 border-wp-red bg-red-50 px-3 py-2 text-sm">{errors.join(" ")}</p>}
        <div className="flex min-h-0 flex-1">
          {tab === "upload" ? (
            <div
              className="m-4 flex flex-1 flex-col items-center justify-center gap-3 border-4 border-dashed border-wp-border text-center"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                upload(e.dataTransfer.files);
              }}
            >
              <p className="text-[20px] text-[#1d2327]">Drop files to upload</p>
              <p>or</p>
              <button className="wp-btn wp-btn-primary" onClick={() => fileRef.current?.click()} disabled={pending}>
                {pending ? "Uploading…" : "Select Files"}
              </button>
              <p className="text-wp-muted">Maximum upload file size: 4 MB. JPEG, PNG, WebP, GIF or AVIF.</p>
              <input ref={fileRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={(e) => upload(e.target.files)} />
            </div>
          ) : (
            <>
              <div className="min-w-0 flex-1 overflow-y-auto p-4">
                <input type="search" placeholder="Search media items…" value={q} onChange={(e) => setQ(e.target.value)} className="mb-3 w-full max-w-xs" />
                {!items ? (
                  <p>Loading…</p>
                ) : shown.length === 0 ? (
                  <p>No media items found.</p>
                ) : (
                  <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">
                    {shown.map((m) => (
                      <li key={m.id}>
                        <button
                          onClick={() => setSelected(m)}
                          onDoubleClick={() => onSelect(m)}
                          className={`relative block aspect-square w-full overflow-hidden bg-wp-bg ${selected?.id === m.id ? "ring-4 ring-wp-blue ring-offset-2" : "ring-1 ring-wp-light hover:ring-wp-border"}`}
                          aria-pressed={selected?.id === m.id}
                          aria-label={m.alt || m.filename}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={m.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {selected && (
                <aside className="hidden w-64 shrink-0 overflow-y-auto border-l border-wp-light bg-[#f6f7f7] p-4 md:block">
                  <p className="text-[12px] font-semibold uppercase text-wp-muted">Attachment details</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={selected.url} alt="" className="mt-2 max-h-40 w-full object-contain" />
                  <p className="mt-2 break-all font-semibold">{selected.filename}</p>
                  <p className="text-wp-muted">{Math.round(selected.size / 1024) || "—"} KB</p>
                  <p className="mt-2 break-all text-[12px]">{selected.url}</p>
                </aside>
              )}
            </>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-wp-light px-4 py-3">
          {selected && <span className="mr-auto truncate text-wp-muted">1 item selected</span>}
          <button className="wp-btn wp-btn-primary" disabled={!selected} onClick={() => selected && onSelect(selected)}>
            {button}
          </button>
        </div>
      </div>
    </div>
  );
}
