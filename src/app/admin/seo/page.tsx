import Link from "next/link";
import { ne } from "drizzle-orm";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { SITE } from "@/lib/format";
import { analyzeSeo, parseKeywords } from "@/lib/seo/score";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { Notice, PageTitle, ScoreBadge } from "../ui";
import { reanalyzeAll } from "./actions";

export const metadata = { title: "SEO Analyzer" };

export default async function SeoAnalyzer({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  await requireStaff();
  const [{ message }, s] = await Promise.all([searchParams, getSettings()]);
  const rows = await db.select().from(posts).where(ne(posts.status, "trash"));
  const primaries = rows.map((r) => ({ id: r.id, kw: parseKeywords(r.focusKeyword)[0]?.toLowerCase() }));
  const analyzed = rows
    .map((r) => ({
      r,
      a: analyzeSeo({ ...r, usedKeywords: primaries.filter((p) => p.id !== r.id && p.kw).map((p) => p.kw!), siteHost: new URL(SITE.url).hostname }),
    }))
    .sort((x, y) => x.a.score - y.a.score);
  const postsOnly = analyzed.filter((x) => x.r.type === "post");
  const avg = postsOnly.length ? Math.round(postsOnly.reduce((t, x) => t + x.a.score, 0) / postsOnly.length) : 0;

  return (
    <>
      <PageTitle title="SEO Analyzer">
        <form action={reanalyzeAll}><button className="wp-btn">Re-analyze all</button></form>
      </PageTitle>
      {message === "reanalyzed" && <Notice>All scores recalculated.</Notice>}
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="postbox p-4 text-center"><ScoreBadge score={avg} size="lg" /><p className="mt-1.5 text-wp-muted">Average post score</p></div>
        <div className="postbox p-4 text-center"><p className="text-[28px] font-semibold text-rm-good">{postsOnly.filter((x) => x.a.score >= s.minSeoScore).length}</p><p className="text-wp-muted">Posts at or above {s.minSeoScore}</p></div>
        <div className="postbox p-4 text-center"><p className="text-[28px] font-semibold text-rm-bad">{postsOnly.filter((x) => x.a.score < s.minSeoScore).length}</p><p className="text-wp-muted">Posts that need work</p></div>
      </div>
      <div className="overflow-x-auto">
        <table className="wp-table min-w-[820px]">
          <thead><tr>
            <th scope="col">Title</th><th scope="col">Score</th><th scope="col">Focus keywords</th>
            <th scope="col" className="text-right">Words</th><th scope="col" className="text-right">Density</th><th scope="col">Needs attention</th>
          </tr></thead>
          <tbody>
            {analyzed.map(({ r, a }) => {
              const issues = a.groups.flatMap((g) => g.tests).filter((t) => t.status !== "pass");
              return (
                <tr key={r.id}>
                  <td><strong><Link href={`/admin/${r.type}s/${r.id}`}>{r.title}</Link></strong>{r.type === "page" && <span className="text-wp-muted"> — Page</span>}{r.status !== "published" && <span className="text-wp-muted"> — {r.status}</span>}</td>
                  <td><ScoreBadge score={a.score} hasKeyword={!!a.primary} /></td>
                  <td className="text-[13px]">{a.primary || <span className="text-wp-red">Not set</span>}{a.secondary && <span className="text-wp-muted">, {a.secondary}</span>}</td>
                  <td className="text-right">{a.stats.words}</td>
                  <td className="text-right">{a.stats.primaryDensity}%</td>
                  <td className="text-[12px]">{issues.length ? issues.slice(0, 4).map((t) => t.label).join(" · ") + (issues.length > 4 ? ` · +${issues.length - 4} more` : "") : <span className="text-rm-good">✓ All checks pass</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
