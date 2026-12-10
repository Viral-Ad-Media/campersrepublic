import "server-only";
import { inArray } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "@/db";
import { settings } from "@/db/schema";
import { SITE } from "./format";

export const SETTINGS_TAG = "settings";

export const DEFAULT_SETTINGS = {
  siteTitle: SITE.name,
  tagline: "Camping Guides, Gear & Checklists",
  siteDescription: SITE.description,
  /** WordPress "Discourage search engines from indexing this site". */
  discourageSearch: false,
  postsPerPage: 12,
  /** Posts can't be published below this Rank Math style score. */
  minSeoScore: 80,
  titleSeparator: "|",
};

export type SiteSettings = typeof DEFAULT_SETTINGS;
export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[];

export const getSettings = unstable_cache(
  async (): Promise<SiteSettings> => {
    try {
      const rows = await db.select().from(settings).where(inArray(settings.key, SETTING_KEYS));
      const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
      for (const r of rows) out[r.key] = r.value;
      return out as SiteSettings;
    } catch {
      // Table missing (e.g. before the first migration): fall back to defaults.
      return { ...DEFAULT_SETTINGS };
    }
  },
  ["site-settings"],
  // Saving settings in the admin refreshes SETTINGS_TAG straight away; the daily timer is a backstop.
  { tags: [SETTINGS_TAG], revalidate: 86400 },
);
