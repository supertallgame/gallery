# Gallery

A quiet dual gallery for staff frames and player work.

- Home lets visitors choose **Admins gallery** or **Player gallery**
- Admin desk stays at **`/admin`**
- Players create their own username + password, upload under that name, and get a personal wall at **`/u/[username]`**

Version **1.2.1** — see [Changelog](./CHANGELOG.md) or `/changelog` on the site.

## Features

- Admin wall (`/admins`) and player wall (`/players`)
- Player accounts (register / sign in / settings)
- Per-player public gallery links
- Username watermark on every on-site display frame
- Players choose whether the public may **download** originals
- Players and admins can **edit** and **delete** their own frames
- Username change in settings (blocked if taken); watermarks update
- Admins can **list players**, **warn** them, and **delete** accounts (with their frames)
- Admin sign-in also creates/opens a **player account** under the same username; while admin is signed in, the player desk and `/u/you` stay available without a second login
- **Likes** (thumbs) on frames from the wall — counts refresh live
- **Comments** on the expanded frame: reply, like comments; artwork owners can **pin** a top-level comment
- **Subscribe** to a player wall; signed-in visitors get **Alerts** when that person hangs a new frame
- **Favorite** individual frames (separate from likes); **My library** lists subscribed artists + favorited works
- **Avatar** in Settings (players and admins); one image per username shared across player + admin views
- Frame **visibility**: public, link-only (unlisted), or private (owner only)
- Forgot password: message **Supertallgamer** or **Red_a_chief_magistrate** on Parlamentum
- Signed media URLs, canvas display, anti-copy / DevTools deterrents
- AI rules at `/ai-rules` and `/llms.txt`

## Local setup

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open:

- Home: [http://127.0.0.1:3847](http://127.0.0.1:3847)
- Admin: [http://127.0.0.1:3847/admin](http://127.0.0.1:3847/admin)
- Players: [http://127.0.0.1:3847/players](http://127.0.0.1:3847/players)

| Variable | Purpose |
| --- | --- |
| `ADMIN_USERNAMES` | Comma-separated admin usernames |
| `ADMIN_PASSWORD` | Shared admin password |
| `ADMIN_SESSION_SECRET` | Signs the admin cookie |
| `PLAYER_SESSION_SECRET` | Signs player cookies (falls back to admin secret) |
| `MEDIA_SIGNING_SECRET` | Signs image URLs |
| `DATA_DIR` | Upload + catalog + players storage (default `./data`) |
| `PUBLIC_JPEG_QUALITY` | Quality for watermarked JPEGs (default `100`) |

Never commit `.env.local`.

## Railway

1. Deploy from this GitHub repo.
2. Set variables (include `DATA_DIR=/data`).
3. Mount a **volume** at `/data` so uploads and player accounts survive redeploys.
4. Generate a public domain. The app listens on `$PORT`.

## Notes

- Allowed uploads: JPEG, PNG, WebP, GIF up to 12 MB
- Files: `DATA_DIR/uploads/full` + `preview`; catalog `catalog.json`; players `players.json`; social `social.json`; notify `notify.json`; avatars in `DATA_DIR/avatars`
- Admin usernames are reserved and cannot be registered as player accounts
