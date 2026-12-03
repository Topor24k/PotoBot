# POTOBOT — DIY Digital Photobooth

> Every Snap Tells a Story.

Scan a QR, open POTOBOT on any device, take pictures with the camera, design a photo strip,
download it, and get a unique QR code that opens the strip's digital memory page — even from the printed copy.

**Stack:** Next.js 16.5 (App Router, Cache Components) · React 19.3 · TypeScript · Tailwind CSS 4 · shadcn/ui ·
Lucide · Motion · Three.js + React Three Fiber · Supabase (Postgres, Auth, Storage, RLS) · `qrcode`.

## User journey

```
OPEN → SPLASH → ONBOARDING → START TAKING PICTURES → CUSTOMIZE → PREVIEW
     → SAVE & DOWNLOAD → GENERATE QR → PRINT → SCAN → VIEW DIGITAL MEMORY
```

| Route | What it does |
| --- | --- |
| `/` | Animated 3D splash (once per session), 5-step onboarding (first visit), home |
| `/booth` | Camera booth: front/rear switch, 1–8 shots, 5/10/15 s timer, auto/manual, retake one/all, optional Memory Replay. If the camera is blocked or missing, users can pick up to 8 photos from their device instead |
| `/studio` | Customization: 12 templates, 15 layouts, 13 filters, colors/patterns, frame, decorations, captions, dates, stickers, free text, per-photo zoom/position, undo/redo, preview |
| `/export` | Save online + QR, PNG/JPG download at Standard/High/Ultra, 2-up print sheet, print, share |
| `/gallery` | Your saved strips: open, copy link, download, private/unlisted, delete |
| `/m/[slug]` | Public digital memory page (QR target): strip, Memory Replay, original photos, downloads |
| `/login` | Email + password, magic link, guest → account upgrade |

## Setup

```bash
npm install
cp .env.example .env.local   # fill in your Supabase values
npm run dev
```

The app works **without** Supabase (capture, design, download). Online saving, QR codes, the gallery and memory pages need Supabase:

1. Create a Supabase project.
2. Run `supabase/migrations/20261203000000_potobot_init.sql` in the SQL editor (or `supabase db push`).
   It creates the tables, RLS policies, the private `creations` storage bucket and its policies.
3. **Authentication → Sign In / Providers → enable "Allow anonymous sign-ins"** so guests can save without an account
   (recommended: enable CAPTCHA / rate limits for anonymous sign-ins).
4. **Authentication → URL Configuration:** set the Site URL and add `https://YOUR-DOMAIN/auth/callback` to Redirect URLs.
5. Put the URL, publishable key and secret key in `.env.local`. Set `NEXT_PUBLIC_SITE_URL` to the public URL phones will open.

> Camera access requires HTTPS (or `localhost`). To test on a phone during development use an HTTPS tunnel
> or `next dev --experimental-https`, and set `NEXT_PUBLIC_SITE_URL` to that address so QR codes resolve.

## How saving & privacy work

- Photos never leave the device until **Save & generate QR** is pressed. The session is kept in IndexedDB so a refresh doesn't lose it.
- Saving creates a `creations` row first (its random 12-character `slug` is the permanent QR id), renders the strip at 2× (600 dpi) with that QR, then uploads the strip, the original photos and replay clips to `creations/{user_id}/{creation_id}/` in a **private** bucket.
- Row Level Security: users can only read/write their own rows and files. Visitors never query tables directly — the memory page calls the `get_memory(slug)` RPC, which returns data only for `unlisted` creations (or `private` ones to their owner), then the server signs **1-hour** URLs.
- `unlisted` (default): anyone with the QR/link can view. `private`: only the signed-in owner.
- Guests are Supabase anonymous users; “Keep my creations” links an email to the same account.

## Memory Replay

Off by default and opt-in per session. When on, a clip is recorded only during the last ≤5 s of each countdown and stops 0.7 s after the shutter (no recording between photos), with a REC indicator. Clips are uploaded only if the user keeps “Include Memory Replay” on when saving. The memory page plays them back-to-back as a compilation with a flash at each capture moment followed by the photo taken.

## Project layout

```
src/app/                 routes (proxy.ts refreshes Supabase sessions)
src/components/booth     camera, countdown, recorder, review
src/components/studio    canvas editor + panels
src/components/three     R3F scene + CSS-3D fallback
src/lib/render           layouts, templates, filters, stickers, decorations, strip renderer
src/lib/booth            session store (zustand) + IndexedDB persistence
src/lib/supabase         browser/server/admin clients
supabase/migrations      schema, RLS, storage policies, RPCs
```

Reduced motion and low-power devices get a lightweight CSS-3D scene instead of WebGL.
