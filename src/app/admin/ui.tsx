import Link from "next/link";
import { ratingFor } from "@/lib/seo/score";

export function PageTitle({ title, action, children }: { title: string; action?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 pt-2">
      <h1 className="text-[23px] font-normal leading-tight text-[#1d2327]">{title}</h1>
      {action && (
        <Link href={action.href} className="wp-btn ml-1 !min-h-0 !py-0 !leading-[26px]">
          {action.label}
        </Link>
      )}
      {children}
    </div>
  );
}

export function Notice({ kind = "success", children }: { kind?: "success" | "error" | "warning" | "info"; children: React.ReactNode }) {
  return (
    <div role={kind === "error" ? "alert" : "status"} className={`wp-notice ${kind !== "success" ? `wp-notice-${kind}` : ""}`}>
      <p>{children}</p>
    </div>
  );
}

export function Postbox({ title, children, className = "" }: { title: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`postbox ${className}`}>
      <h2>{title}</h2>
      <div className="p-3">{children}</div>
    </section>
  );
}

const COLORS = { good: "bg-rm-good", ok: "bg-rm-ok", bad: "bg-rm-bad", none: "bg-[#a7aaad]" };

/** Rank Math's score pill: "87 / 100". */
export function ScoreBadge({ score, hasKeyword = true, size = "sm" }: { score: number; hasKeyword?: boolean; size?: "sm" | "lg" }) {
  const rating = ratingFor(score, hasKeyword);
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold text-white ${COLORS[rating]} ${size === "lg" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-[11px]"}`}
      title={hasKeyword ? `SEO score ${score} / 100` : "No focus keyword set"}
    >
      <svg viewBox="0 0 20 20" className={size === "lg" ? "h-4 w-4" : "h-3 w-3"} fill="currentColor" aria-hidden>
        <path d="M3 16h14v2H3v-2Zm1-6h3v5H4v-5Zm4.5-4h3v9h-3V6Zm4.5-3h3v12h-3V3Z" />
      </svg>
      {hasKeyword ? `${score} / 100` : "N/A"}
    </span>
  );
}

export function FormRow({ label, htmlFor, children, help }: { label: string; htmlFor?: string; children: React.ReactNode; help?: React.ReactNode }) {
  return (
    <tr className="block border-b border-transparent sm:table-row">
      <th scope="row" className="block w-[200px] pb-1 pt-4 text-left align-top text-[14px] font-semibold text-[#1d2327] sm:table-cell sm:py-5 sm:pr-2.5">
        <label htmlFor={htmlFor}>{label}</label>
      </th>
      <td className="block pb-4 align-middle sm:table-cell sm:py-[15px]">
        {children}
        {help && <p className="mt-1 text-[13px] text-wp-muted">{help}</p>}
      </td>
    </tr>
  );
}

export const STATUS_LABEL: Record<string, string> = { draft: "Draft", pending: "Pending", published: "Published", trash: "Trash" };

export function formatWpDate(d: Date | null) {
  if (!d) return "—";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} at ${d.getHours() % 12 || 12}:${p(d.getMinutes())} ${d.getHours() < 12 ? "am" : "pm"}`;
}
