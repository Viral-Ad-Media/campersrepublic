"use server";

import { eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { SITE } from "@/lib/format";
import { analyzeSeo, parseKeywords } from "@/lib/seo/score";
import { requireStaff } from "@/lib/session";

export async function reanalyzeAll() {
  await requireStaff();
  const rows = await db.select().from(posts).where(ne(posts.status, "trash"));
  const primaries = rows.map((r) => ({ id: r.id, kw: parseKeywords(r.focusKeyword)[0]?.toLowerCase() }));
  for (const r of rows) {
    const { score } = analyzeSeo({
      ...r,
      usedKeywords: primaries.filter((p) => p.id !== r.id && p.kw).map((p) => p.kw!),
      siteHost: new URL(SITE.url).hostname,
    });
    if (score !== r.seoScore) await db.update(posts).set({ seoScore: score }).where(eq(posts.id, r.id));
  }
  redirect("/admin/seo?message=reanalyzed");
}
