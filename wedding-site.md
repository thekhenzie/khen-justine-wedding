# Khen & Tine Wedding Invitation — Project Notes

Single self-contained file: **`index.html`** (HTML + CSS + JS inline, no build step, no dependencies). Open by double-click or deploy as-is.

## Core details
- Couple: **Khen & Tine**
- Date: **February 26, 2027** (Friday) — set in JS as `WEDDING_DATE = new Date(2027, 1, 26, 14, 0, 0)` near the bottom of the file (month is 0-indexed: `1` = Feb)
- Ceremony: Diocesan Shrine and Parish of Nuestra Señora de los Desamparados — 2:00 PM
- Reception: Water Nymph Resort – Events Venue — 4:00 PM
- Hashtag: `#DesTINEdForKHEN`
- RSVP-by date shown in copy: January 26, 2027

## Theme
- Style inspired by **InviteKo** templates (emerald-gold → then royal-blue-gold), currently: **dusty blue & gold**
- Palette lives in `:root` CSS variables near the top: `--blue-deep`, `--blue`, `--blue-soft`, `--gold`, `--gold-light`, `--gold-dark`, `--cream`, `--ivory`, `--navy-deep` (deep navy used specifically for Entourage/Sponsors cards)
- Fonts: Playfair Display (serif headings), Cormorant Garamond (serif-soft), Great Vibes (script, used for names), Jost (sans body)
- Entourage/Sponsors sections use a deep-navy card layout with dotted separators (`.dot-sep`) and per-name staggered fade-in (`.stagger-list`), modeled on an InviteKo screenshot the user shared

## Section order (top → bottom)
1. Loader (monogram "K&T" + script names, fades out ~1.7s after load)
2. Nav (fixed, sticky-solid on scroll, mobile hamburger)
3. Hero (names, tagline, ceremony location)
4. Countdown (`#countdown-sec`, live ticking JS)
5. **Story** (`#story`) — 4-step timeline (2x2 grid), real copy: We First Crossed Paths (2019) → Together (2024) → Our Adventures (2024–2025) → The Proposal (2025); real photos from `assets/story1.jpg`–`story4.jpg`
6. **Details** (`#details`) — ceremony/reception cards + Google Maps QR codes/links
7. **Entourage** (`#entourage`) — dark-navy card: Groom/Bride names at the top, then Parents (with Father/Mother labels), Best Man/MOH, groomsmen/bridesmaids, flower girls, bearers (see data below)
8. **Sponsors** (`#sponsors`) — Principal Sponsors / Ninong & Ninang
9. **Attire** (`#attire`) — dress code + color swatches
10. **Gallery** (`#gallery`) — rotating coverflow-style carousel (dark navy background, matches Entourage/Sponsors theme) — center photo large, prev/next photos peek on either side with a 3D tilt, arrow buttons + click-side-photo-to-jump + touch swipe + autoplay every 4.5s
11. **Messages** (`#messages`) — guestbook form (Firebase-backed) + live message wall
12. **RSVP** (`#rsvp`) — type your name or invitation name, then set each invited person's attendance (saved in the Google Sheet guest list)
13. **Gifts** (`#gifts`) — gift guide note
14. **FAQ** (`#faq`) — accordion
15. Footer

## Entourage / sponsors data already filled in
- **Groom's parents:** Arnold Baniqued, Olme Baniqued
- **Bride's parents:** Rolando Gonzales (passed away November 2026), Analiza Dilag
- **Best Man:** Arvin Kyle Baniqued · **Maid of Honor:** Melanie Alarcon
- **Groomsmen:** Dan Leighven Perez, Ivan Ayala, Adrian Karl Baniqued, Ronald John Baniqued, Mark Kevin Baniqued, Angelo Planta, Ryan Ernesto Cañares
- **Bridesmaids:** Nerissa Alarcon, Jessa Banog, Chriza Bauyon, Kim Chelze Marra, Kris Madel Alejandria, Mariel Dela Cruz, Abigael Vizcarra
- **Flower Girls:** Queen Xyrelle Gacias, Ellara Jae Manuel, Margaux Glaine Jones
- **Coin Bearer:** Zane Joey Ayala · **Ring Bearer:** Hayes Caleb Bajar
- **Veil Sponsors:** Israel Agudo & Christine Joy Agudo · **Cord Sponsors:** Rey Martin & Michelle Daniel · **Candle Sponsors:** Mr. Arjohn Magallanes & Ms. Annie Torres
- **Principal Sponsors (Ninong / Ninang):** Mr. Ruel Arangilan & Mrs. Marialie Degracia Mahinay, Mr. Roger Baniqued & Mrs. Lalaine Manuel, Engr. Renato Cañares & Mrs. Bernadeth Cañares, Mr. Christian Delos Reyes & Mrs. Javerlyn Delos Reyes, Mr. Rico Gonzales & Mrs. Maria Easter Gonzales, Mr. Jing Gonzales & Mrs. Michelle Santos, Mr. Joseph Romano & Mrs. Somelyn Romano, Mr. Jay Ubalde & Mrs. Rowena Ubalde

## Still placeholder / open items
- Hero background now uses a themed Unsplash placeholder (elegant garden archway) instead of a random `picsum.photos` image — see `#hero` background in `index.html`; swap for a real couple photo whenever ready
- RSVP background photo is still a `picsum.photos` placeholder — swap with a real URL/path when available
- Gallery carousel has 8 real photos loaded from `assets/gallery1.jpg` through `assets/gallery8.jpg` (in `#car-track` in `index.html`). Add/remove `<div class="car-slide">` blocks to change the photo count — the JS reads however many exist automatically
- Our Story timeline: copy is final (real story) and photos are real, loaded from `assets/story1.jpg` through `assets/story4.jpg` (see `.tl-step .ph` CSS in `index.html`) — one image per step in order (We First Crossed Paths, Together, Our Adventures, The Proposal)
- Gift Guide (`#gifts`) GCash + Bank Transfer cards are commented out in `index.html` (values were placeholders: "Juan Dela Cruz", "09XX XXX XXXX", "Bank Name", "0000-0000-0000") — uncomment the `.gift-grid` block and fill in real details when ready
- Ceremony/Reception cards (`#details`) now have a photo banner at the top of each card (`.detail-card-photo`) — expects `assets/ceremony.jpg` and `assets/reception.jpg`; until those files exist the banners just show as a blank cream-colored strip
- Attire & Motif (`#attire`) outfit-inspiration strip (`.inspo-strip`, 4 photos) is commented out in `index.html` — uncomment and fill in `assets/attire1.jpg` through `assets/attire4.jpg` when ready
- Guestbook works through Firebase; RSVPs and the admin page work through the Google Sheet script (see "Guest list + RSVP" below)
- Background music file not added yet — see "Background Music" below

## Locations
- Ceremony QR/"Get Directions" links to the Google Maps place page for Diocesan Shrine and Parish of Nuestra Señora de los Desamparados
- Reception QR/"Get Directions" links to the Google Maps place page for Water Nymph Resort - Events Venue

## Guest list + RSVP (Google Sheet)
The "Guest List" tab of the wedding Google Sheet is the one and only guest list. `index.html` (RSVP form), `admin.html` (guest list) and `seating.html` (seating plan) read and change it through a script attached to the sheet. The script's source is `apps-script/Code.gs`. The last two are private pages, not linked from the site, with one shared Firebase login.

### Set up the script (once, by the sheet's owner)
1. Open the sheet → **Extensions → Apps Script**. Delete whatever is in the editor, paste in all of `apps-script/Code.gs`, and save.
2. Click the gear (**Project Settings**) → **Script Properties** → **Add script property**. Name: `ADMIN_EMAILS`. Value: the email used to log in to `admin.html` (several can be separated by commas). Only list emails that already have a login in Firebase → Authentication → Users.
3. Back in the **Editor**, choose `setup` in the dropdown at the top and click **Run**. Google asks for permission. Because this is a personal script, it may warn that the app isn't verified: choose **Advanced → Go to (project name) → Allow**. The log should say "Ready. Found … guests."
   This adds the "Invitation", "Name from RSVP" and "Seat" columns and the "Seating Layout" tab, and corrects the "Waiting Confirmation" total. It is safe to run again.
4. **Deploy → New deployment** → gear → **Web app**. Execute as: **Me**. Who has access: **Anyone**. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).
5. Paste that address into `GUEST_LIST_URL` in `index.html`, `admin.html` **and** `seating.html`.

### Changing the script later
Paste the new code in and save. If it adds columns or tabs, run `setup` again. Then **Deploy → Manage deployments → pencil → Version: New version → Deploy**. This keeps the same address. "New deployment" would make a different one.

### Good to know
- People with the same text in the "Invitation" column RSVP together. Blank means they have their own invitation.
- Guests can find their invitation by its name or by any member's name. The main guest (the one the invitation is named after, or else the first person on it) replies for everyone; anyone else can only reply for themselves.
- Each RSVP from the site emails everyone in `ADMIN_EMAILS`. To use other addresses, add a Script Property `NOTIFY_EMAILS` (separated by commas). Run `testEmail` in the script editor to check where they arrive. Changes made in the sheet or on the admin page send nothing.
- It's fine to add columns or rows, but don't rename the column headings or the tab: the script finds them by name.
- Seating: "Table Number" holds the table's name and "Seat" the seat number. The tables themselves are in the "Seating Layout" tab. Best changed from `seating.html`.
- Names under "Not Yet Invited" in the "Seating Layout" tab show on the seating plan but aren't guests until added.
- New guests go in the first empty row after the last name. The list ends at the last row that has a value under "RSVP'd?".

### Testing without the real sheet
- `node tests/code-gs.test.js` checks the script against a fake sheet.
- `node tests/dev-server.js` serves the pages with the fake sheet and a pretend login, at http://localhost:8123/admin.html

## Guestbook (Firebase Firestore)
The "Leave us a Message" form and message wall use the `messages` collection. The project settings are in `FIREBASE_CONFIG` in `index.html`, and again in `admin.html` for the login.

Firestore → **Rules** (publish these once RSVPs run through the sheet):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /messages/{id} {
      allow read: if true;
      allow create: if request.resource.data.name is string
                    && request.resource.data.name.size() < 80
                    && request.resource.data.message is string
                    && request.resource.data.message.size() < 500;
      allow update, delete: if false;
    }
    // Invitations used to live here. They are in the Google Sheet now.
    match /guests/{id} {
      allow read, write: if false;
    }
  }
}
```
Admin logins: Firebase → **Authentication → Users → Add user**, then add the same email to `ADMIN_EMAILS` in the script.

## Background Music
- An `<audio id="bgm" loop>` element and a floating `#music-toggle` button (bottom-right, speaker icon) are wired up near the top of `<body>` and in the bottom `<script>` in `index.html`.
- On page load it tries to autoplay; if the browser blocks autoplay-with-sound (common on first visit), it silently starts on the visitor's first click/scroll/tap instead. The floating button lets guests mute/unmute anytime, and pulses gently while playing.
- **To activate:** get a royalty-free track (e.g. from [pixabay.com/music](https://pixabay.com/music/) — free, no attribution required — or bensound.com), save it as `assets/song.mp3` in this project folder, and it'll just work. The `<source>` path is set in `index.html` near the `#loader` div (`<audio id="bgm">`) — update it there if you use a different filename/path.

## Deployment
- Deployed via **GitHub Pages**: https://thekhenzie.github.io/khen-justine-wedding/
- Re-deploy by pushing changes to the `main` branch — GitHub Pages publishes `index.html` automatically
- No custom domain set up yet

## How to resume work with minimal context
Just point Claude at `index.html` and this file. Everything editable is clearly commented in the HTML (easy-edit blocks, `WEDDING_DATE` constant, CSS variable palette at the top).
