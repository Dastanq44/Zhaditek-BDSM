# Zhaditek Library

A private library of our memes, quotes and moments. Only the 7 of us can get in.

- **Website:** GitHub Pages (free), built automatically from `main`.
- **Data, logins and files:** Supabase free plan. Nothing is readable without signing in, even though this code is public.
- **Remembered per device:** once you sign in on a phone or laptop, it stays signed in until you press *Sign out*.

## What's inside

| Feature | How it works |
| --- | --- |
| Library | Memes sit on shelves grouped by year, tag or who said it. Search with `/`, filter by person or tag. |
| Meme view | Opens on top of the page. `←` `→` flip through the shelf, `Esc` closes. |
| Share | Every meme has a link like `…/#/m/12`. Friends who open it land on that meme after signing in. |
| Add / edit | Anyone can add and edit any meme. Every edit is saved in **History** and can be restored. |
| Media | Pictures (shrunk automatically), voice clips (upload mp3 or record in the browser) and videos up to 50 MB. Long videos: paste a YouTube/Drive link. |
| Profiles | Each person sets their own name, picture and colour from the avatar menu. |
| Random | The *Random* button opens a random meme. |
| Quiz (later) | Each meme has *quiz enabled* and an optional *quiz hint* ready for a guess-the-meme game. |

## The meme record

Stored in the `memes` table (see `supabase/schema.sql`):

- `no`: catalogue number, used in links
- `title`, `quote` (the phrase), `story` (how it happened)
- `said_by` (friends) and `said_by_other` (someone outside the group)
- `people` (who was there), `tags`, `place`
- `occurred_on` + `date_precision` (`day` / `month` / `year` / `unknown`), so "summer 2023" is fine
- `links` (external videos), `quiz_enabled`, `quiz_snippet`
- `created_by/at`, `updated_by/at`, `deleted_at` (removing only hides it)

Files live in `meme_media` (kind `image` / `audio` / `video`, caption, order) and in a **private** storage bucket. Every edit copies the previous version into `meme_revisions`.

## One-time setup (about 15 minutes)

### 1. Create the Supabase project
1. Go to [supabase.com](https://supabase.com), sign in (GitHub login is fine) and click **New project**.
2. Name it, choose a **strong database password** (save it in a password manager; the site doesn't need it), pick the region closest to you, and keep the **Free** plan.

### 2. Create the database
1. In the project, open **SQL Editor → New query**.
2. Paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**. It should say *Success*.

### 3. Lock the door
1. **Authentication → Sign In / Providers**: turn **off** "Allow new users to sign up". Leave the **Email** provider on.
2. Optional but nice: under the password settings, set the minimum length to 12+.

### 4. Make the 7 accounts
**Authentication → Users → Add user → Create new user**, for each friend:
- their email and a long, unique password (a password manager can generate one),
- tick **Auto Confirm User**.

A profile is created automatically. Each person sets their own name and picture after signing in.

### 5. Connect the website
1. **Project Settings → API Keys**: copy the **Publishable key** (`sb_publishable_…`; older projects call it the `anon` key).
2. **Project Settings → Data API**: copy the **Project URL** (`https://xxxx.supabase.co`).
3. Put both in [`site.config.json`](site.config.json) and commit to `main`.

> Only ever use the publishable / anon key. **Never** put the `service_role` / secret key here: that one bypasses all the locks.

### 6. Turn on GitHub Pages
Repo **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site appears at `https://dastanq44.github.io/zhaditek-bdsm/` a minute after each push to `main`.

## Staying free

- Free Supabase gives **1 GB of files** and 500 MB of database. Photos are shrunk to ~300–600 KB, voice clips are tiny; videos are the only big thing.
- Free projects pause after a week of no use. The **Keep Supabase awake** workflow pings it twice a week, and notes the ping in `.github/last-ping.txt` so GitHub doesn't switch the schedule off.
- Usage is visible in Supabase under **Project Settings → Usage**.

## Running it locally

```bash
npm install
npm run dev
```

With empty keys in `site.config.json` the site runs in **demo mode** with sample data kept only in your browser.
