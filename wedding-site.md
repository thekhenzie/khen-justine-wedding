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
12. **RSVP** (`#rsvp`) — guest-registry lookup: type your invitation name, toggle each invited seat's attendance individually (Firebase-backed; invitations managed via `admin.html`)
13. **Gifts** (`#gifts`) — gift guide note
14. **FAQ** (`#faq`) — accordion
15. Footer

## Entourage / sponsors data already filled in
- **Groom's parents:** Arnold Baniqued, Olme Baniqued
- **Bride's parents:** Rolando Gonzales (passed away November 2026), Analiza Dilag
- **Best Man:** Arvin Kyle Baniqued · **Maid of Honor:** Melanie Alarcon
- **Groomsmen:** Mark Kevin Baniqued, Adrian Karl Baniqued, Ronald John Baniqued, Ryan Ernesto Cañares, Angelo Planta, Ivan Ayala, Dan Leighven Perez
- **Bridesmaids:** Nerissa Alarcon, Chriza Bauyon, Jessa Banog, Kim Chelze Marra, Kris Madel Alejandria, Mariel Dela Cruz, Cherry Baitan
- **Flower Girls:** Queen Xyrelle Gacias, Ellara Jae Manuel, Margaux Glaine Jones
- **Coin Bearer:** Zane Joey Ayala · **Ring Bearer:** Hayes Caleb Bajar
- **Veil Sponsors:** Israel Agudo & Christine Joy Agudo · **Cord Sponsors:** Rey Martin & Michelle Daniel · **Candle Sponsors:** Mr. Arjohn Magallanes & Ms. Annie Torres
- **Principal Sponsors (Ninong / Ninang):** Mr. Joseph & Mrs. Somelyn Romano, Mr. Christian & Mrs. Javerlyn Delos Reyes, Mr. Ruel Arangilan, Mrs. Marialie Degracia Mahinay, Engr. Renato & Mrs. Bernadeth Cañares, Mr. Rico & Mrs. Maria Easter Gonzales, Mr. Roger Baniqued, Mr Jay & Mrs. Rowena Ubalde, Mrs. Lalaine Manuel, Mrs. Michelle Santos, Mr. Jing Gonzales

## Still placeholder / open items
- Hero background now uses a themed Unsplash placeholder (elegant garden archway) instead of a random `picsum.photos` image — see `#hero` background in `index.html`; swap for a real couple photo whenever ready
- RSVP background photo is still a `picsum.photos` placeholder — swap with a real URL/path when available
- Gallery carousel has 8 real photos loaded from `assets/gallery1.jpg` through `assets/gallery8.jpg` (in `#car-track` in `index.html`). Add/remove `<div class="car-slide">` blocks to change the photo count — the JS reads however many exist automatically
- Our Story timeline: copy is final (real story) and photos are real, loaded from `assets/story1.jpg` through `assets/story4.jpg` (see `.tl-step .ph` CSS in `index.html`) — one image per step in order (We First Crossed Paths, Together, Our Adventures, The Proposal)
- Gift Guide (`#gifts`) GCash + Bank Transfer cards are commented out in `index.html` (values were placeholders: "Juan Dela Cruz", "09XX XXX XXXX", "Bank Name", "0000-0000-0000") — uncomment the `.gift-grid` block and fill in real details when ready
- Ceremony/Reception cards (`#details`) now have a photo banner at the top of each card (`.detail-card-photo`) — expects `assets/ceremony.jpg` and `assets/reception.jpg`; until those files exist the banners just show as a blank cream-colored strip
- Attire & Motif (`#attire`) outfit-inspiration strip (`.inspo-strip`, 4 photos) is commented out in `index.html` — uncomment and fill in `assets/attire1.jpg` through `assets/attire4.jpg` when ready
- FIREBASE_CONFIG is filled in with the real `khen-tine-wedding` project values; guestbook Firestore rules are published — RSVP rules still need to be added (see "Guestbook + RSVP backend" below) before RSVP submissions will succeed
- Background music file not added yet — see "Background Music" below

## Locations
- Ceremony QR/"Get Directions" links to the Google Maps place page for Diocesan Shrine and Parish of Nuestra Señora de los Desamparados
- Reception QR/"Get Directions" links to the Google Maps place page for Water Nymph Resort - Events Venue

## Guestbook + RSVP backend (Firebase Firestore)
The "Leave us a Message" form (public wall), the RSVP guest-registry lookup, and the private `admin.html` invitation manager are all wired to Firebase Firestore (`index.html` and `admin.html`, near `FIREBASE_CONFIG`, using the `firebase-app-compat` / `firebase-firestore-compat` SDKs, plus `firebase-auth-compat` in `admin.html` only) — `messages` and `guests` collections respectively. Setup:

1. Go to https://console.firebase.google.com/ → **Add project** → give it any name (e.g. `khen-tine-wedding`) → finish the wizard (Google Analytics is optional, can skip).
2. In the project, click the **`</>` (Web) icon** to register a web app → nickname it anything → **do not** check "set up Firebase Hosting" → Register app.
3. Firebase shows a `firebaseConfig` object — copy those values into `FIREBASE_CONFIG` in **both** `index.html` and `admin.html` (replace all the `YOUR_...` placeholders).
4. In the left sidebar go to **Build → Firestore Database** → **Create database** → start in **production mode** → pick a region close to you (e.g. `asia-southeast1`) → Enable.
5. Go to the **Rules** tab of Firestore and replace the rules with:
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
       match /guests/{id} {
         allow get: if true;
         allow list: if request.auth != null;
         allow create, delete: if request.auth != null;
         allow update: if request.auth != null
           || (
             request.resource.data.diff(resource.data).affectedKeys()
               .hasOnly(['responses', 'respondedAt'])
             && request.resource.data.responses.size() == resource.data.seatNames.size()
             && request.resource.data.responses.size() <= 20
           );
       }
     }
   }
   ```
   `messages` stays publicly readable (it's the guestbook wall guests see). `guests` allows anyone to fetch **one** invitation by its exact document ID (`get`), but nobody can list/enumerate the whole collection unless logged in as the admin (`request.auth != null`) — so a guest looking up their own name can never see anyone else's. Guests can only update the `responses`/`respondedAt` fields of an invitation that already exists, and only with a `responses` array the same length as `seatNames`; only the logged-in admin can create, delete, or edit an invitation's `displayName`/`seatCount`/`seatNames`. Click **Publish**.
6. In the left sidebar go to **Build → Authentication** → **Get started** → enable the **Email/Password** sign-in provider.
7. Still in Authentication, go to the **Users** tab → **Add user** → enter your own email + a password. This is the one login `admin.html` uses.
8. Open `admin.html` directly (it's not linked from the site nav), log in with the account from step 7, and add one document per invitation: the name as it'll be typed on the RSVP page, how many seats it covers, and each seat's name. Do this for every invitation before sharing links to guests.
9. Commit the updated `FIREBASE_CONFIG` values and push — GitHub Pages will redeploy, and the guestbook, RSVP, and admin page will all start using real data.
- Optional hardening later: add Firebase App Check, or a Cloud Function to moderate/rate-limit submissions.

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
