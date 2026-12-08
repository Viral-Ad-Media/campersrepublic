# Campers Republic

A clean rebuild of campersrepublic.com on **Next.js 16**, **Tailwind CSS 4**, **Neon Postgres** (via Drizzle ORM) and **Better Auth**.

No code or files from the compromised WordPress install are used. Only the post list, categories and cover photos were recovered from the backup, and every article was rewritten from scratch.

## What's included

- Public site: home, `/blog`, category pages, and posts at their original WordPress URLs (`/best-camping-stove-2023`, `/glamping`, …)
- 301 redirects from old WordPress date permalinks (`/2022/09/17/slug/` → `/slug`) and `/category/x`
- `sitemap.xml`, `robots.txt`, Open Graph tags and Article JSON-LD
- `/admin`: a WordPress-style dashboard behind Better Auth login
  - Dashboard (At a Glance, Activity, Rank Math overview, Quick Draft)
  - Posts and Pages with list tables, status filters, search, bulk actions, trash and restore
  - Classic-style editor with Publish, Categories, Tags, Table of Contents and Featured image boxes
  - Rank Math style SEO panel: focus keywords, snippet editor, 0–100 score and checklist. Posts can't be published below the minimum score set under **Rank Math SEO → Settings** (default 80)
  - Media Library with uploads up to 4 MB (stored in Postgres, served from `/media/...`)
  - Affiliate Products: image, link, price, rating, badge, pros and cons, colors and layout, with a live preview. Insert one in a post with `[product id="N"]` on its own line, or the **Add Affiliate Product** button. Affiliate links get `rel="sponsored nofollow"`
  - Categories, Tags, Users (admin and editor roles), Profile, Settings (General and Reading)
- Sign-up is locked to the emails listed in `ADMIN_EMAILS`; more users are added from **Users → Add New User**
- Articles live in `content/posts/*.md` and are loaded into the database with `npm run db:seed`

## Setup

```bash
npm install
cp .env.example .env        # fill in DATABASE_URL (Neon), BETTER_AUTH_SECRET, ADMIN_EMAILS
npm run db:migrate          # create tables
npm run db:seed             # load categories and the 16 articles
npm run dev
```

Then open `/login`, choose **Create the admin account** using an email from `ADMIN_EMAILS`, and you'll land in `/admin`.

`DATABASE_URL` may point at Neon (the serverless HTTP driver is used automatically) or at any local Postgres for development.

## Deploying (e.g. Vercel)

1. Create a Neon project and copy the pooled connection string.
2. Set the env vars from `.env.example` in your host. Set `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL` to the production domain.
3. Nothing to run by hand: on Vercel the `vercel-build` script runs the database migrations and inserts any articles that are missing before building. An existing post is only refreshed when its file's `revision:` number is higher than the one in the database **and** it was never edited in `/admin`, so admin edits are always kept. (Use `npm run db:seed` locally to force-reset the articles from `content/posts`.)
4. Point the domain at the new deployment, then resubmit `/sitemap.xml` in Google Search Console.

Public pages cache database reads for up to an hour. Saving in `/admin` refreshes them immediately, but changes made directly in the database (or by re-seeding) show up within the hour, or after a redeploy.

## SEO scores

`npx tsx scripts/seo-report.ts` prints the Rank Math score for every article in `content/posts`. The scorer lives in `src/lib/seo/score.ts` and is the same one the admin editor uses. When you change an article file, bump its `revision:` so the next deploy picks it up.

## Automation API

`/api/automation` is a small JSON API for scheduled jobs: list and read articles, add affiliate products, update an article body, save a new draft, and refresh cached pages. It is off until `AUTOMATION_TOKEN` is set (32+ characters, `openssl rand -hex 32`); callers send `Authorization: Bearer <token>`.

It never publishes, unpublishes, deletes or renames anything. Body updates return the previous body, and a body more than 40% shorter than the current one is refused unless `allowShrink` is sent. The routes are listed at the top of `src/lib/automation/handler.ts`, which is the same file in every site in the network; `src/lib/automation/site.ts` holds what is specific to this site.
