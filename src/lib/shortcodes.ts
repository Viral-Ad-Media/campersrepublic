export type Segment = { kind: "md"; text: string } | { kind: "product"; id: number };

const PRODUCT = /^\[product id="(\d+)"\]\s*$/;

/** Splits Markdown into text chunks and [product id="N"] shortcodes (each on its own line). */
export function splitShortcodes(md: string): Segment[] {
  const out: Segment[] = [];
  let buf: string[] = [];
  for (const line of md.split("\n")) {
    const m = line.trim().match(PRODUCT);
    if (m) {
      if (buf.length) out.push({ kind: "md", text: buf.join("\n") });
      buf = [];
      out.push({ kind: "product", id: Number(m[1]) });
    } else buf.push(line);
  }
  if (buf.length) out.push({ kind: "md", text: buf.join("\n") });
  return out;
}

export function productIdsIn(md: string) {
  return [...new Set(splitShortcodes(md).flatMap((s) => (s.kind === "product" ? [s.id] : [])))];
}
