"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { POSTS_TAG } from "@/lib/posts";
import { requireAdmin } from "@/lib/session";
import { SETTINGS_TAG } from "@/lib/settings";

const clampInt = (v: FormDataEntryValue | null, min: number, max: number, def: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
const str = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

export async function saveSettings(section: "general" | "reading" | "seo", formData: FormData) {
  await requireAdmin();
  const values: Record<string, unknown> =
    section === "general"
      ? { siteTitle: str(formData.get("siteTitle"), 80) || "Campers Republic", tagline: str(formData.get("tagline"), 120), siteDescription: str(formData.get("siteDescription"), 300) }
      : section === "reading"
        ? { postsPerPage: clampInt(formData.get("postsPerPage"), 3, 60, 12), discourageSearch: formData.get("discourageSearch") === "on" }
        : { minSeoScore: clampInt(formData.get("minSeoScore"), 0, 100, 80), titleSeparator: ["|", "-", "–", "—", "·", "•", "»"].includes(String(formData.get("titleSeparator"))) ? String(formData.get("titleSeparator")) : "|" };
  for (const [key, value] of Object.entries(values)) {
    await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
  }
  updateTag(SETTINGS_TAG);
  updateTag(POSTS_TAG);
  redirect(`${section === "general" ? "/admin/settings" : section === "reading" ? "/admin/settings/reading" : "/admin/seo/settings"}?message=saved`);
}
