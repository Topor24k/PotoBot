# BenbyBooth

The photobooth for **Paskong Benby** (December 11, 2026 · Omegrand Buffet & Events Place, Davao City).

An open laptop shows a big QR code. Guests line up, scan it with their own phone, and take their photo there:

```
1. Scan the QR (laptop)          →  /            kiosk screen with the QR code
2. Choose a frame (1–4 photos)   →  /booth       the 4 event frames, photo spots outlined
3. Camera, square (1:1) photos   →  /booth/camera  timer 5 / 7 / 10 s, 2–6 takes
4. Pick the best takes           →  /booth/review  collage preview, Retake all or Generate
5. Photo is generated, saved to the event album (Google Drive) automatically, downloaded to the phone
6. Thank-you screen              →  /booth/done
```

**Stack:** Next.js 16.5 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui · Motion · Zustand · `qrcode`.

## Run it

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Phones only allow the camera on **https://** pages (or `localhost`). Deploy to Vercel for the event. The kiosk QR always
points to the address the kiosk is open on, so opening `https://benbybooth.vercel.app` on the laptop is all it takes.
While testing on `localhost`, set `NEXT_PUBLIC_SITE_URL` to an HTTPS tunnel address so the QR opens on phones.

### Environment variables (Vercel → Project → Settings → Environment Variables)

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Optional. Only used when the kiosk runs on `localhost`, e.g. an HTTPS tunnel address. Not needed on Vercel. |
| `DRIVE_UPLOAD_URL` | The Apps Script **Web app URL** (ends in `/exec`) |
| `DRIVE_UPLOAD_SECRET` | The same secret text as in `Code.gs` |

Redeploy after changing them. Without the two Drive values the booth still works; photos just aren't saved to the album.

## Event album (Google Drive)

Every generated photo is uploaded to one Drive folder, through a small Google Apps Script that runs as the admin.
Works with any Google account (personal Gmail or Workspace), no Google Cloud setup.

1. In Google Drive, create the album folder (e.g. *Paskong Benby 2026 Photos*). Open it and copy the ID from the
   address bar: `drive.google.com/drive/folders/`**`THIS_PART`**.
2. Go to [script.google.com](https://script.google.com) → **New project**. Replace the code with
   [`google-apps-script/Code.gs`](google-apps-script/Code.gs).
3. Fill in `FOLDER_ID` and `SECRET` (any long random text, e.g. from a password generator). Save.
4. Choose `testSetup` in the toolbar and click **Run**. Allow access to Google Drive when asked
   (on "Google hasn't verified this app": *Advanced → Go to project*). The log shows the folder name.
5. **Deploy → New deployment →** type **Web app**. *Execute as:* **Me**. *Who has access:* **Anyone**. Deploy and copy the
   **Web app URL**.
6. Put the URL in `DRIVE_UPLOAD_URL` and the secret in `DRIVE_UPLOAD_SECRET`, then redeploy the site.

Check: opening the Web app URL in a browser shows `{"ok":true,"service":"BenbyBooth uploader"}`.
If you edit the script later, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.

## Frames

The four frames come from `PhotoBoothTemplate/` (PNG files with see-through photo holes). The originals are large
(84 MB), so the app uses web-sized copies in `public/frames/`, and the photo spots are measured automatically from
the see-through areas. After changing a template, rebuild them:

```bash
npm run frames
```

Each template must have a different number of photo holes (1–4). The originals are git-ignored; remove the
`/PhotoBoothTemplate/` line from `.gitignore` to commit them.

## How it works

- Photos are square (1:1): the camera shows and saves the middle square of the picture, so they fit each frame spot.
- Takes: guests choose 2–6 (never fewer than the frame's photos), then tap the best ones into the frame.
- The finished photo is made on the phone (JPEG, 2400 px tall) and sent to `/api/upload`, which forwards it to the
  Apps Script. The script URL and secret never reach the browser.
- The session (frame, takes, finished photo) is kept on the phone in IndexedDB, so a reload doesn't lose it,
  and it is cleared on the thank-you screen once the album has the photo.
- If the upload fails it retries, waits for the connection when offline, and offers *Try again*. The download
  never waits for the upload.
