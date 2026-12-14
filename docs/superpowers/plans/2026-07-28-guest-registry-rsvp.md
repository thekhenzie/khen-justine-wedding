# Guest-Registry RSVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the free-form RSVP form in `index.html` with a guest-registry lookup: type a name → find the invitation → toggle each invited seat's attendance individually. Add a private `admin.html` page (Firebase Auth-gated) for entering/editing/deleting invitations.

**Architecture:** Single-file static site conventions are preserved — all guest-facing changes stay inline in `index.html` (HTML/CSS/JS in their existing `<style>`/`<script>` blocks); `admin.html` is a new, separate single file duplicating the Firebase config inline (same pattern, no shared module/build step). Firestore gains one collection, `guests`, keyed by a normalized name so a guest's own lookup is a direct document `get` (never a `list`) and can never enumerate other guests.

**Tech Stack:** Vanilla HTML/CSS/JS (ES5-style, matches existing code), Firebase compat SDK v10.14.1 (`firebase-app-compat.js`, `firebase-firestore-compat.js`, plus `firebase-auth-compat.js` for `admin.html` only), Firestore.

## Global Constraints

- No build tools, no npm, no bundler — every file must work by opening it directly in a browser (per README.md: "self-contained, static... no build tools, no dependencies").
- No test framework exists in this repo. Verification per task uses `node --check` against the extracted `<script>` contents (catches JS syntax errors) plus manual browser walkthroughs — call out explicitly which is which; do not claim a manual step was verified if it wasn't actually opened in a browser.
- Preserve the existing dusty-blue-and-gold theme: reuse the `:root` CSS variables already defined in `index.html` (`--blue`, `--blue-deep`, `--gold`, `--gold-light`, `--gold-dark`, `--cream`, `--ivory`, `--text`, `--muted`, `--line`, `--serif`, `--sans`). Do not introduce new colors or fonts.
- Firebase SDK version must match what's already loaded: `10.14.1`.
- Guest doc ID normalization (used identically in `index.html` and `admin.html`): `name.trim().toLowerCase().replace(/\s+/g, ' ')`.
- `admin.html` is not linked from the site nav — it's a direct-URL-only private tool and does not need the full wedding theme, just clean/readable styling.
- Never write test/seed data into the live Firebase project (`khen-tine-wedding`) as part of implementation — that project is the user's live backend. Firestore rules changes and the admin login are documented as manual steps the user performs themselves in the Firebase console (this repo has no `firebase.json`/CLI config to deploy rules programmatically).

---

## Task 1: RSVP CSS — status states, hero count, seat rows, toggle switch, notice block

**Files:**
- Modify: `index.html` — insert new CSS immediately after the `@keyframes fadeUp { ... }` block (the block ends with `to { opacity: 1; transform: none; } }`) and before the `/* ATTIRE & MOTIF */` section comment. In the current file this is between line 1220 and line 1222.

**Interfaces:**
- Produces (CSS classes later tasks' HTML will use): `.rsvp-status`, `.rsvp-status.error`, `.rsvp-hero-count`, `.rsvp-hero-num`, `.rsvp-hero-sub`, `.rsvp-confirm-title`, `.rsvp-confirm-sub`, `.seat-row`, `.seat-index`, `.seat-name-input`, `.seat-toggle`, `.seat-toggle-input`, `.seat-toggle-track`, `.seat-toggle-thumb`, `.seat-toggle-label`, `.seat-toggle-label.declined`, `.rsvp-back-link`, `.rsvp-deadline`, `.rsvp-deadline-date`, `.rsvp-notice`.

- [ ] **Step 1: Insert the new CSS block**

Insert this block right after the `@keyframes fadeUp { ... }` closing brace (still inside the RSVP CSS section, before the `ATTIRE & MOTIF` comment):

```css
    .rsvp-status {
      font-size: 13px;
      color: rgba(255, 255, 255, .65);
      margin-top: 10px;
      letter-spacing: .3px;
    }

    .rsvp-status.error {
      color: #e7a1a1;
    }

    .rsvp-hero-count {
      margin-bottom: 34px;
    }

    .rsvp-hero-num {
      font-family: var(--serif);
      font-size: clamp(48px, 10vw, 80px);
      color: #fff;
      line-height: 1;
    }

    .rsvp-hero-sub {
      font-size: 12px;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: rgba(255, 255, 255, .6);
      margin-top: 8px;
    }

    .rsvp-confirm-title {
      font-family: var(--sans);
      font-size: 14px;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: var(--gold-light);
      margin-bottom: 8px;
    }

    .rsvp-confirm-sub {
      font-size: 14px;
      font-style: italic;
      color: rgba(255, 255, 255, .7);
      margin-bottom: 26px;
    }

    .seat-row {
      display: flex;
      align-items: center;
      gap: 14px;
      margin-bottom: 18px;
    }

    .seat-index {
      font-family: var(--serif-soft);
      font-style: italic;
      color: var(--gold-light);
      width: 28px;
      flex-shrink: 0;
    }

    .seat-name-input {
      flex: 1;
      min-width: 0;
      padding: 10px 4px;
      border: none;
      border-bottom: 1px solid rgba(255, 255, 255, .32);
      background: transparent;
      color: #fff;
      font-family: var(--serif-soft);
      font-size: 18px;
      font-style: italic;
      transition: border-color .3s;
    }

    .seat-name-input:focus {
      outline: none;
      border-color: var(--gold);
    }

    .seat-toggle {
      position: relative;
      display: inline-block;
      width: 46px;
      height: 24px;
      flex-shrink: 0;
    }

    .seat-toggle-input {
      position: absolute;
      opacity: 0;
      width: 100%;
      height: 100%;
      margin: 0;
      cursor: pointer;
    }

    .seat-toggle-track {
      position: absolute;
      inset: 0;
      background: rgba(255, 255, 255, .25);
      border-radius: 999px;
      transition: background .25s;
    }

    .seat-toggle-input:checked~.seat-toggle-track {
      background: var(--gold);
    }

    .seat-toggle-thumb {
      position: absolute;
      top: 3px;
      left: 3px;
      width: 18px;
      height: 18px;
      background: #fff;
      border-radius: 50%;
      transition: transform .25s;
    }

    .seat-toggle-input:checked~.seat-toggle-track .seat-toggle-thumb {
      transform: translateX(22px);
    }

    .seat-toggle-label {
      font-size: 11px;
      letter-spacing: 1.5px;
      text-transform: uppercase;
      color: var(--gold-light);
      flex-shrink: 0;
      width: 128px;
      text-align: left;
    }

    .seat-toggle-label.declined {
      color: rgba(255, 255, 255, .5);
    }

    .rsvp-back-link {
      display: block;
      background: none;
      border: none;
      color: rgba(255, 255, 255, .6);
      font-family: var(--sans);
      font-size: 12px;
      letter-spacing: 1px;
      cursor: pointer;
      margin: 4px 0 22px;
      padding: 0;
      text-decoration: underline;
    }

    .rsvp-back-link:hover {
      color: #fff;
    }

    .rsvp-deadline {
      margin-top: 34px;
      padding: 20px;
      background: rgba(0, 0, 0, .18);
      text-align: center;
    }

    .rsvp-deadline-date {
      font-family: var(--serif-soft);
      font-style: italic;
      font-size: 20px;
      color: #fff;
      margin-top: 6px;
    }

    .rsvp-notice {
      margin-top: 24px;
      font-size: 13px;
      line-height: 1.7;
      color: rgba(255, 255, 255, .75);
    }
```

- [ ] **Step 2: Sanity-check the CSS was inserted once, in the right place**

Run: `grep -n "seat-toggle-track" index.html` and `grep -n "@keyframes fadeUp" index.html`
Expected: `seat-toggle-track` appears (in the new rule and the two selectors referencing it — 3 matches), and it appears after `@keyframes fadeUp` and before the `ATTIRE & MOTIF` comment when you view the surrounding lines.

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "Add RSVP toggle/seat-row/hero-count CSS for guest registry flow"
```

---

## Task 2: RSVP HTML — three-state markup (lookup / confirm / thank you)

**Files:**
- Modify: `index.html` — replace the entire `#rsvp` section. Find it via `grep -n '<section id="rsvp"' index.html` (currently starts at line 1955) and replace through its closing `</section>` (currently line 1988, i.e. right before the `GIFT GUIDE` comment).

**Interfaces:**
- Consumes CSS classes from Task 1.
- Produces (DOM IDs later JS tasks will query): `#rsvp-lookup`, `#r-name`, `#rsvp-status`, `#rsvp-find-btn`, `#rsvp-confirm`, `#rsvp-seat-count`, `#rsvp-seat-list`, `#rsvp-back-btn`, `#rsvp-confirm-btn`, `#rsvp-thanks`, `#rsvp-thanks-msg`.

- [ ] **Step 1: Replace the `#rsvp` section**

Replace the whole existing block:

```html
  <!-- ===================== RSVP ===================== -->
  <section id="rsvp" class="section section-narrow center">
    <div class="reveal">
      <p class="eyebrow">Will you join us?</p>
      <h2 class="title" style="color:#fff;">RSVP</h2>
      <div class="divider"><span class="ln"></span><span class="dia">&#9670;</span><span class="ln"></span></div>
      <p style="margin-bottom:10px;color:#eee;">Kindly respond on or before <strong>January 26, 2027</strong>.</p>
    </div>
    <form class="rsvp-card reveal" id="rsvp-form">
      <div class="field"><label for="r-name">Full Name</label><input type="text" id="r-name" placeholder="Your name"
          required /></div>
      <div class="field"><label for="r-attend">Will you attend?</label>
        <select id="r-attend" required>
          <option value="">Please choose…</option>
          <option>Joyfully accepts</option>
          <option>Regretfully declines</option>
        </select>
      </div>
      <div class="field"><label for="r-guests">Number of guests</label>
        <select id="r-guests">
          <option>1</option>
          <option>2</option>
          <option>3</option>
        </select>
      </div>
      <div class="field"><label for="r-msg">A note for the couple</label><textarea id="r-msg" rows="3"
          placeholder="Optional message"></textarea></div>
      <button type="submit" class="btn">Send RSVP</button>
    </form>
    <div class="form-thanks" id="rsvp-thanks">
      <div class="ic">&#10084;</div>
      <h3 style="color:#fff;font-size:30px;margin-bottom:10px;">Thank you!</h3>
      <p style="color:#eee;">Your RSVP has been received. We can't wait to celebrate with you.</p>
    </div>
  </section>
```

with:

```html
  <!-- ===================== RSVP ===================== -->
  <section id="rsvp" class="section section-narrow center">
    <div class="reveal">
      <p class="eyebrow">Will you join us?</p>
      <h2 class="title" style="color:#fff;">RSVP</h2>
      <div class="divider"><span class="ln"></span><span class="dia">&#9670;</span><span class="ln"></span></div>
      <p style="margin-bottom:10px;color:#eee;">Kindly respond on or before <strong>January 26, 2027</strong>.</p>
    </div>

    <!-- STATE 1: name lookup -->
    <div class="rsvp-card reveal" id="rsvp-lookup">
      <div class="field">
        <label for="r-name">Guest Name</label>
        <input type="text" id="r-name" placeholder="Enter your name as written in the invitation" />
        <p class="rsvp-status" id="rsvp-status">Ready — enter your name above</p>
      </div>
      <button type="button" class="btn" id="rsvp-find-btn">Find My Invitation</button>
    </div>

    <!-- STATE 2: confirm attendance (hidden until a matching invitation is found) -->
    <div class="rsvp-card reveal" id="rsvp-confirm" style="display:none;">
      <div class="rsvp-hero-count">
        <div class="rsvp-hero-num" id="rsvp-seat-count">0</div>
        <p class="rsvp-hero-sub">guest(s) included in the invitation</p>
      </div>
      <p class="rsvp-confirm-title">Confirm Attendance</p>
      <p class="rsvp-confirm-sub">Toggle each name below to mark who will be attending.</p>
      <div id="rsvp-seat-list"></div>
      <button type="button" class="rsvp-back-link" id="rsvp-back-btn">&lsaquo; Search another name</button>
      <button type="button" class="btn" id="rsvp-confirm-btn">Confirm Response</button>
      <div class="rsvp-deadline">
        <p class="eyebrow" style="color:var(--gold-light);margin-bottom:6px;">RSVP Deadline</p>
        <p class="rsvp-deadline-date">January 26, 2027</p>
      </div>
      <!-- ✏️ EDIT this notice's wording anytime -->
      <p class="rsvp-notice">Only guests with <strong>confirmed RSVPs</strong> will be accommodated at the
        celebration. We respectfully ask that you refer to the invited guests indicated in your invitation.<br />
        <strong>STRICTLY NO PLUS ONE.</strong> Thank you for your kind understanding.</p>
    </div>

    <!-- STATE 3: thank you -->
    <div class="form-thanks" id="rsvp-thanks">
      <div class="ic">&#10084;</div>
      <h3 style="color:#fff;font-size:30px;margin-bottom:10px;">Thank you!</h3>
      <p style="color:#eee;" id="rsvp-thanks-msg">Your RSVP has been received. We can't wait to celebrate with you.
      </p>
    </div>
  </section>
```

- [ ] **Step 2: Confirm the old form is gone and new IDs are present**

Run: `grep -n 'rsvp-form\|r-attend\|r-guests\|r-msg\|rsvp-lookup\|rsvp-seat-list\|rsvp-confirm-btn' index.html`
Expected: no matches for `rsvp-form`, `r-attend`, `r-guests`, `r-msg` (all removed); matches for `rsvp-lookup`, `rsvp-seat-list`, `rsvp-confirm-btn` (all added).

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "Replace RSVP form markup with guest-lookup/confirm-attendance states"
```

---

## Task 3: RSVP JS — Firestore wiring, helpers, and name lookup

**Files:**
- Modify: `index.html` — the bottom `<script>` block.
  - Replace `var rsvpsRef = db.collection('rsvps');` (find via `grep -n "rsvpsRef" index.html`) with `var guestsRef = db.collection('guests');`.
  - Replace the entire `/* ---------- RSVP (Firebase Firestore) ---------- */` block (the old `rsvpForm.addEventListener('submit', ...)` code) with the new lookup logic below. Find its start via `grep -n "RSVP (Firebase Firestore)" index.html`; it runs to the end of that `.catch(...)` block, right before the closing `</script>` (check with `grep -n "</script>" index.html` to confirm it's the last statement in the file's main script).

**Interfaces:**
- Consumes: `db` (Firestore instance already initialized earlier in the same script via `firebase.initializeApp(FIREBASE_CONFIG)` / `db = firebase.firestore()`), `escapeHtml(str)` (already defined earlier in the same script).
- Produces (for Task 4 to use): `guestsRef`, `normalizeGuestName(name)`, `toRomanNumeral(n)`, `showRsvpState(stateName)`, module-level vars `currentGuestId` and `currentGuestData` (set on a successful lookup, read by the confirm handler in Task 5).

- [ ] **Step 1: Replace `rsvpsRef` with `guestsRef`**

Change:
```javascript
    var rsvpsRef = db.collection('rsvps');
```
to:
```javascript
    var guestsRef = db.collection('guests');
```

- [ ] **Step 2: Replace the old RSVP submit block with lookup logic + helpers**

Replace this entire block:
```javascript
    /* ---------- RSVP (Firebase Firestore) ---------- */
    var rsvpForm = document.getElementById('rsvp-form');
    rsvpForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = document.getElementById('r-name').value.trim();
      var attending = document.getElementById('r-attend').value;
      var guests = document.getElementById('r-guests').value;
      var note = document.getElementById('r-msg').value.trim();
      if (!name || !attending) return;

      var btn = rsvpForm.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Sending…';

      rsvpsRef.add({
        name: name,
        attending: attending,
        guests: guests,
        note: note,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      }).then(function () {
        rsvpForm.reset();
        rsvpForm.style.display = 'none';
        document.getElementById('rsvp-thanks').classList.add('show');
      }).catch(function (err) {
        console.error('RSVP send failed:', err);
        btn.disabled = false;
        btn.textContent = 'Send RSVP';
        alert('Sorry, your RSVP could not be sent. Please try again.');
      });
    });
```

with:
```javascript
    /* ---------- RSVP (guest registry lookup) ---------- */
    function normalizeGuestName(name) {
      return name.trim().toLowerCase().replace(/\s+/g, ' ');
    }

    function toRomanNumeral(num) {
      var map = [
        [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
      ];
      var n = num, out = '';
      for (var i = 0; i < map.length; i++) {
        while (n >= map[i][0]) {
          out += map[i][1];
          n -= map[i][0];
        }
      }
      return out + '.';
    }

    var rsvpLookupEl = document.getElementById('rsvp-lookup');
    var rsvpConfirmEl = document.getElementById('rsvp-confirm');
    var rsvpThanksEl = document.getElementById('rsvp-thanks');

    function showRsvpState(stateName) {
      rsvpLookupEl.style.display = stateName === 'lookup' ? '' : 'none';
      rsvpConfirmEl.style.display = stateName === 'confirm' ? '' : 'none';
      if (stateName === 'thanks') {
        rsvpThanksEl.classList.add('show');
      } else {
        rsvpThanksEl.classList.remove('show');
      }
    }

    var rsvpStatusEl = document.getElementById('rsvp-status');
    var rsvpNameInput = document.getElementById('r-name');
    var rsvpFindBtn = document.getElementById('rsvp-find-btn');
    var currentGuestId = null;
    var currentGuestData = null;

    function setRsvpStatus(message, isError) {
      rsvpStatusEl.textContent = message;
      rsvpStatusEl.classList.toggle('error', !!isError);
    }

    function findInvitation() {
      var typed = rsvpNameInput.value;
      if (!typed.trim()) {
        setRsvpStatus('Please enter your name above.', true);
        return;
      }
      var id = normalizeGuestName(typed);
      rsvpFindBtn.disabled = true;
      setRsvpStatus('Searching…', false);

      guestsRef.doc(id).get().then(function (doc) {
        rsvpFindBtn.disabled = false;
        if (!doc.exists) {
          setRsvpStatus('We couldn’t find that name on our guest list. Please check the spelling, or enter it exactly as printed on your invitation.', true);
          return;
        }
        currentGuestId = id;
        currentGuestData = doc.data();
        setRsvpStatus('Ready — enter your name above', false);
        renderSeatList(currentGuestData);
        showRsvpState('confirm');
      }).catch(function (err) {
        rsvpFindBtn.disabled = false;
        console.error('Guest lookup failed:', err);
        setRsvpStatus('Something went wrong looking up your invitation. Please try again.', true);
      });
    }

    rsvpFindBtn.addEventListener('click', findInvitation);
    rsvpNameInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        findInvitation();
      }
    });
```

- [ ] **Step 3: Extract the script and check it for syntax errors**

Run (from the project root):
```bash
node -e "
var fs = require('fs');
var html = fs.readFileSync('index.html', 'utf8');
var scripts = html.match(/<script>([\s\S]*?)<\/script>/g).map(function (s) {
  return s.replace(/^<script>/, '').replace(/<\/script>$/, '');
});
fs.writeFileSync('/tmp/rsvp-script-check.js', scripts.join('\n;\n'));
"
node --check /tmp/rsvp-script-check.js
```
Expected: no output from `node --check` (a clean exit means no syntax errors). Note: this will still report errors for browser-only globals like `firebase`/`document` if you accidentally used a real Node-incompatible syntax construct — but plain reference errors to `firebase`/`document` are expected and fine, `node --check` only parses, it doesn't execute.

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "Add guest-registry lookup logic to RSVP flow"
```

---

## Task 4: RSVP JS — render seat list with per-seat toggles

**Files:**
- Modify: `index.html` — add `renderSeatList` right after the `toRomanNumeral` function (before the `rsvpLookupEl`/`rsvpConfirmEl` declarations added in Task 3), since `findInvitation` (Task 3) already calls `renderSeatList(currentGuestData)`.

**Interfaces:**
- Consumes: `toRomanNumeral(n)` (already defined), `#rsvp-seat-count`, `#rsvp-seat-list` (DOM elements from Task 2).
- Produces: `renderSeatList(guestData)` — called by `findInvitation` (Task 3); populates `#rsvp-seat-list` with one `.seat-row` per seat and updates `#rsvp-seat-count`. Also produces `collectResponses()`, used by the confirm handler in Task 5.

- [ ] **Step 1: Add `renderSeatList` and `collectResponses`**

Insert immediately after the `toRomanNumeral` function from Task 3. Note: seat names are set via the `.value` DOM property after `innerHTML` is assigned, not interpolated into a `value="..."` HTML attribute string — a guest-entered name containing a `"` would otherwise break out of the attribute and inject markup on the next render.

```javascript
    function renderSeatList(guestData) {
      var seatNames = guestData.seatNames || [];
      var savedResponses = guestData.responses;
      document.getElementById('rsvp-seat-count').textContent = seatNames.length;

      var names = [];
      var html = '';
      for (var i = 0; i < seatNames.length; i++) {
        var name = seatNames[i];
        var attending = true;
        if (savedResponses && savedResponses[i]) {
          name = savedResponses[i].name;
          attending = !!savedResponses[i].attending;
        }
        names.push(name);
        html += '' +
          '<div class="seat-row" data-index="' + i + '">' +
          '<span class="seat-index">' + toRomanNumeral(i + 1) + '</span>' +
          '<input type="text" class="seat-name-input" maxlength="80" />' +
          '<label class="seat-toggle">' +
          '<input type="checkbox" class="seat-toggle-input"' + (attending ? ' checked' : '') + ' />' +
          '<span class="seat-toggle-track"><span class="seat-toggle-thumb"></span></span>' +
          '</label>' +
          '<span class="seat-toggle-label' + (attending ? '' : ' declined') + '">' +
          (attending ? 'Joyfully Accepts' : 'Regretfully Declines') +
          '</span>' +
          '</div>';
      }
      document.getElementById('rsvp-seat-list').innerHTML = html;

      document.querySelectorAll('#rsvp-seat-list .seat-name-input').forEach(function (input, i) {
        input.value = names[i];
      });

      document.querySelectorAll('#rsvp-seat-list .seat-toggle-input').forEach(function (input) {
        input.addEventListener('change', function () {
          var label = this.closest('.seat-row').querySelector('.seat-toggle-label');
          label.classList.toggle('declined', !this.checked);
          label.textContent = this.checked ? 'Joyfully Accepts' : 'Regretfully Declines';
        });
      });
    }

    function collectResponses() {
      var rows = document.querySelectorAll('#rsvp-seat-list .seat-row');
      var responses = [];
      rows.forEach(function (row) {
        var nameInput = row.querySelector('.seat-name-input');
        var toggle = row.querySelector('.seat-toggle-input');
        responses.push({
          name: nameInput.value.trim(),
          attending: toggle.checked
        });
      });
      return responses;
    }
```

- [ ] **Step 2: Wire the "search another name" back button**

Add right after `collectResponses`:

```javascript
    document.getElementById('rsvp-back-btn').addEventListener('click', function () {
      currentGuestId = null;
      currentGuestData = null;
      showRsvpState('lookup');
    });
```

- [ ] **Step 3: Re-run the syntax check**

Run the same two commands as Task 3 Step 3 (re-extract, then `node --check /tmp/rsvp-script-check.js`).
Expected: clean exit, no output.

- [ ] **Step 4: Commit**

```bash
git add index.html
git commit -m "Render per-seat RSVP toggles from invitation data"
```

---

## Task 5: RSVP JS — confirm/submit handler

**Files:**
- Modify: `index.html` — add the confirm handler after the back-button listener from Task 4.

**Interfaces:**
- Consumes: `guestsRef`, `currentGuestId`, `currentGuestData`, `collectResponses()`, `showRsvpState(stateName)`.
- Produces: nothing further downstream — this is the last piece of the guest-facing flow.

- [ ] **Step 1: Add the confirm button handler**

```javascript
    var rsvpConfirmBtn = document.getElementById('rsvp-confirm-btn');
    rsvpConfirmBtn.addEventListener('click', function () {
      if (!currentGuestId) return;
      var responses = collectResponses();
      var hasEmptyName = responses.some(function (r) { return !r.name; });
      if (hasEmptyName) {
        setRsvpStatus('Please fill in a name for every seat before confirming.', true);
        return;
      }

      rsvpConfirmBtn.disabled = true;
      rsvpConfirmBtn.textContent = 'Sending…';

      guestsRef.doc(currentGuestId).update({
        responses: responses,
        respondedAt: firebase.firestore.FieldValue.serverTimestamp()
      }).then(function () {
        var acceptedCount = responses.filter(function (r) { return r.attending; }).length;
        var msg = acceptedCount > 0
          ? 'Your RSVP has been received. We can’t wait to celebrate with you.'
          : 'Your RSVP has been received. We’ll miss you, but thank you for letting us know.';
        document.getElementById('rsvp-thanks-msg').textContent = msg;
        rsvpConfirmBtn.disabled = false;
        rsvpConfirmBtn.textContent = 'Confirm Response';
        showRsvpState('thanks');
      }).catch(function (err) {
        console.error('RSVP send failed:', err);
        rsvpConfirmBtn.disabled = false;
        rsvpConfirmBtn.textContent = 'Confirm Response';
        setRsvpStatus('Sorry, your RSVP could not be sent. Please try again.', true);
      });
    });
```

- [ ] **Step 2: Re-run the syntax check**

Same as before: re-extract the `<script>` blocks and run `node --check /tmp/rsvp-script-check.js`.
Expected: clean exit, no output.

- [ ] **Step 3: Update the FIREBASE_CONFIG comment**

The comment above `FIREBASE_CONFIG` (find via `grep -n "used only by the guestbook" index.html`) currently says:
```javascript
       CONFIG — Firebase (used only by the guestbook / message wall)
```
Change it to:
```javascript
       CONFIG — Firebase (used by the guestbook / message wall and by the
       RSVP guest registry)
```
Also update the HTML comment block right above the `<script src=".../firebase-app-compat.js">` tags (find via `grep -n 'powers the "Leave us a Message"' index.html`), which currently reads:
```html
  <!-- ============================================================= -->
  <!--  FIREBASE — powers the "Leave us a Message" guestbook.        -->
  <!--  Fill in FIREBASE_CONFIG below with your own project's values -->
  <!--  (Firebase console → Project settings → your web app's        -->
  <!--  "SDK setup and configuration" → Config). See README for the  -->
  <!--  full setup steps (create project, enable Firestore, rules).  -->
  <!-- ============================================================= -->
```
Change the second line to:
```html
  <!--  powers the "Leave us a Message" guestbook AND the RSVP guest    -->
  <!--  registry lookup.                                                -->
```

- [ ] **Step 4: Manual browser walkthrough (do this yourself — not automatable here)**

Open `index.html` directly in a browser, scroll to the RSVP section, and check:
- Typing a name and clicking "Find My Invitation" with no matching `guests` doc yet (none exist until Task 9's admin page is used) shows the "we couldn't find that name" status in the error color.
- The layout, fonts, and colors match the rest of the site's dusty-blue-and-gold theme (no unstyled/broken elements).

This step depends on Task 9 (admin.html) existing and at least one invitation being added before you can verify the "found" path end-to-end — note that in your manual pass and come back to verify it fully once Task 9 is done.

- [ ] **Step 5: Commit**

```bash
git add index.html
git commit -m "Add RSVP confirm/submit handler writing responses to Firestore"
```

---

## Task 6: Firestore rules & setup docs

**Files:**
- Modify: `wedding-site.md` — replace the "Guestbook + RSVP backend" section's rules block and setup steps.

**Interfaces:**
- None (documentation only).

- [ ] **Step 1: Replace the rules block and surrounding text**

Find the section starting with `## Guestbook + RSVP backend (Firebase Firestore)` (`grep -n "Guestbook + RSVP backend" wedding-site.md`). Replace the whole section (through the "Optional hardening later" line) with:

```markdown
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
             && request.resource.data.responses.size() < 20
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
```

- [ ] **Step 2: Update the top-of-file feature list and "Section order" doc if needed**

Check `## Section order (top → bottom)` (`grep -n "RSVP (\`#rsvp\`)" wedding-site.md`) — the line currently reads:
```markdown
12. **RSVP** (`#rsvp`) — form (Firebase-backed, private responses)
```
Change to:
```markdown
12. **RSVP** (`#rsvp`) — guest-registry lookup: type your invitation name, toggle each invited seat's attendance individually (Firebase-backed; invitations managed via `admin.html`)
```

- [ ] **Step 3: Commit**

```bash
git add wedding-site.md
git commit -m "Document guest-registry Firestore rules and admin.html setup steps"
```

---

## Task 7: admin.html — scaffold, Firebase init, auth login/logout

**Files:**
- Create: `admin.html`

**Interfaces:**
- Produces: `db` (Firestore instance), `guestsRef` (`db.collection('guests')`), `normalizeGuestName(name)` (same logic as `index.html`), page states gated by `firebase.auth().onAuthStateChanged`. Task 8 and Task 9 add markup/logic inside the `#admin-panel` container this task creates.

- [ ] **Step 1: Create `admin.html`**

```html
<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Guest List Admin — Khen &amp; Tine</title>
  <style>
    * {
      box-sizing: border-box;
    }

    body {
      font-family: Arial, Helvetica, sans-serif;
      max-width: 720px;
      margin: 40px auto;
      padding: 0 20px;
      color: #222;
    }

    h1 {
      font-size: 22px;
      margin-bottom: 24px;
    }

    .field {
      margin-bottom: 14px;
    }

    .field label {
      display: block;
      font-size: 13px;
      font-weight: bold;
      margin-bottom: 4px;
    }

    .field input {
      width: 100%;
      padding: 8px 10px;
      border: 1px solid #ccc;
      border-radius: 3px;
      font-size: 14px;
    }

    button {
      cursor: pointer;
      padding: 9px 18px;
      border: 1px solid #333;
      background: #333;
      color: #fff;
      border-radius: 3px;
      font-size: 13px;
    }

    button.secondary {
      background: #fff;
      color: #333;
    }

    button.danger {
      background: #a33;
      border-color: #a33;
    }

    #admin-error {
      color: #a33;
      font-size: 13px;
      margin-top: 8px;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 24px;
      font-size: 13px;
    }

    th,
    td {
      border-bottom: 1px solid #ddd;
      text-align: left;
      padding: 8px 6px;
      vertical-align: top;
    }

    #admin-panel {
      display: none;
    }

    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
    }

    hr {
      margin: 28px 0;
      border: none;
      border-top: 1px solid #ddd;
    }
  </style>
</head>

<body>
  <h1>Guest List Admin</h1>

  <div id="login-panel">
    <div class="field">
      <label for="login-email">Email</label>
      <input type="email" id="login-email" />
    </div>
    <div class="field">
      <label for="login-password">Password</label>
      <input type="password" id="login-password" />
    </div>
    <button id="login-btn">Log In</button>
    <p id="admin-error"></p>
  </div>

  <div id="admin-panel">
    <div class="top-bar">
      <span id="admin-user-email"></span>
      <button class="secondary" id="logout-btn">Log Out</button>
    </div>

    <h2>Invitations</h2>
    <table id="guest-table">
      <thead>
        <tr>
          <th>Display Name</th>
          <th>Seats</th>
          <th>Responded?</th>
          <th></th>
        </tr>
      </thead>
      <tbody id="guest-table-body"></tbody>
    </table>
  </div>

  <script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"></script>
  <script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js"></script>

  <script>
    /* =============================================================
       CONFIG — Firebase (same project as index.html)
    ============================================================= */
    var FIREBASE_CONFIG = {
      apiKey: "AIzaSyBSwuwpeqabIRAYBvIk2awF5zRR9DH0Lug",
      authDomain: "khen-tine-wedding.firebaseapp.com",
      projectId: "khen-tine-wedding",
      storageBucket: "khen-tine-wedding.firebasestorage.app",
      messagingSenderId: "794852863894",
      appId: "1:794852863894:web:406150f1f36ea153ff37b7",
      measurementId: "G-X7R8SL4ZV9"
    };

    firebase.initializeApp(FIREBASE_CONFIG);
    var auth = firebase.auth();
    var db = firebase.firestore();
    var guestsRef = db.collection('guests');

    function normalizeGuestName(name) {
      return name.trim().toLowerCase().replace(/\s+/g, ' ');
    }

    function escapeHtml(str) {
      var div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    var loginPanel = document.getElementById('login-panel');
    var adminPanel = document.getElementById('admin-panel');
    var adminError = document.getElementById('admin-error');

    document.getElementById('login-btn').addEventListener('click', function () {
      var email = document.getElementById('login-email').value.trim();
      var password = document.getElementById('login-password').value;
      adminError.textContent = '';
      auth.signInWithEmailAndPassword(email, password).catch(function (err) {
        adminError.textContent = err.message;
      });
    });

    document.getElementById('logout-btn').addEventListener('click', function () {
      auth.signOut();
    });

    auth.onAuthStateChanged(function (user) {
      if (user) {
        loginPanel.style.display = 'none';
        adminPanel.style.display = '';
        document.getElementById('admin-user-email').textContent = user.email;
      } else {
        loginPanel.style.display = '';
        adminPanel.style.display = 'none';
      }
    });
  </script>
</body>

</html>
```

- [ ] **Step 2: Syntax-check the new file's script**

Run:
```bash
node -e "
var fs = require('fs');
var html = fs.readFileSync('admin.html', 'utf8');
var scripts = html.match(/<script>([\s\S]*?)<\/script>/g).map(function (s) {
  return s.replace(/^<script>/, '').replace(/<\/script>$/, '');
});
fs.writeFileSync('/tmp/admin-script-check.js', scripts.join('\n;\n'));
"
node --check /tmp/admin-script-check.js
```
Expected: clean exit, no output.

- [ ] **Step 3: Commit**

```bash
git add admin.html
git commit -m "Add admin.html scaffold with Firebase Auth email/password login"
```

---

## Task 8: admin.html — invitation list (read)

**Files:**
- Modify: `admin.html` — add rendering logic that populates `#guest-table-body` once logged in.

**Interfaces:**
- Consumes: `guestsRef`, `escapeHtml(str)`, `auth.onAuthStateChanged` (all from Task 7).
- Produces: `renderGuestTable()` — fetches and renders all invitations; called on login and after any save/delete in Task 9/10.

- [ ] **Step 1: Add `renderGuestTable`**

Insert right after the `auth.onAuthStateChanged` block from Task 7:

```javascript
    function renderGuestTable() {
      var tbody = document.getElementById('guest-table-body');
      tbody.innerHTML = '<tr><td colspan="4">Loading…</td></tr>';
      guestsRef.get().then(function (snapshot) {
        if (snapshot.empty) {
          tbody.innerHTML = '<tr><td colspan="4">No invitations yet.</td></tr>';
          return;
        }
        var rows = '';
        snapshot.forEach(function (doc) {
          var d = doc.data();
          var responded = d.responses ? 'Yes' : 'No';
          rows += '<tr data-id="' + doc.id + '">' +
            '<td>' + escapeHtml(d.displayName) + '</td>' +
            '<td>' + d.seatCount + '</td>' +
            '<td>' + responded + '</td>' +
            '<td></td>' +
            '</tr>';
        });
        tbody.innerHTML = rows;
      }).catch(function (err) {
        console.error('Failed to load invitations:', err);
        tbody.innerHTML = '<tr><td colspan="4">Failed to load invitations.</td></tr>';
      });
    }
```

- [ ] **Step 2: Call it once logged in**

Modify the `onAuthStateChanged` callback from Task 7 — change:
```javascript
      if (user) {
        loginPanel.style.display = 'none';
        adminPanel.style.display = '';
        document.getElementById('admin-user-email').textContent = user.email;
      } else {
```
to:
```javascript
      if (user) {
        loginPanel.style.display = 'none';
        adminPanel.style.display = '';
        document.getElementById('admin-user-email').textContent = user.email;
        renderGuestTable();
      } else {
```

- [ ] **Step 3: Re-run the syntax check**

Same commands as Task 7 Step 2.
Expected: clean exit, no output.

- [ ] **Step 4: Commit**

```bash
git add admin.html
git commit -m "List invitations in admin.html once logged in"
```

---

## Task 9: admin.html — add/edit invitation form

**Files:**
- Modify: `admin.html` — add the invitation form (above the table) and its logic.

**Interfaces:**
- Consumes: `guestsRef`, `normalizeGuestName`, `escapeHtml` (for table text content), `renderGuestTable()` (Task 8).
- Produces: `saveInvitation()`, `loadInvitationIntoForm(id, data)` (called by Task 10's edit buttons — add a placeholder edit button now that calls it, matching what Task 10 expects), module-level `editingId` (`null` when creating, the existing doc ID when editing).

- [ ] **Step 1: Add the form markup**

Insert right before `<h2>Invitations</h2>` inside `#admin-panel`:

```html
    <h2 id="form-heading">Add Invitation</h2>
    <div class="field">
      <label for="form-display-name">Display Name (as it'll be typed on the RSVP page)</label>
      <input type="text" id="form-display-name" />
    </div>
    <div class="field">
      <label for="form-seat-count">Seat Count</label>
      <input type="number" id="form-seat-count" min="1" max="20" value="1" />
    </div>
    <div id="form-seat-names"></div>
    <button id="form-save-btn">Save Invitation</button>
    <button class="secondary" id="form-cancel-btn" style="display:none;">Cancel Edit</button>
    <p id="form-error" style="color:#a33;font-size:13px;"></p>
    <hr />
```

- [ ] **Step 2: Add the seat-name-input generator and save/cancel logic**

Insert after `renderGuestTable` from Task 8. Note: existing seat names are set via the `.value` DOM property after `innerHTML` is assigned, not interpolated into a `value="..."` HTML attribute string — a name containing a `"` would otherwise break out of the attribute and inject markup on the next render.

```javascript
    var editingId = null;

    function renderSeatNameInputs(count, existingNames) {
      var container = document.getElementById('form-seat-names');
      var html = '';
      for (var i = 0; i < count; i++) {
        html += '<div class="field"><label>Seat ' + (i + 1) + ' Name</label>' +
          '<input type="text" class="form-seat-name-input" /></div>';
      }
      container.innerHTML = html;
      container.querySelectorAll('.form-seat-name-input').forEach(function (input, i) {
        input.value = (existingNames && existingNames[i]) ? existingNames[i] : '';
      });
    }

    var formSeatCountInput = document.getElementById('form-seat-count');
    formSeatCountInput.addEventListener('input', function () {
      var count = Math.max(1, Math.min(20, parseInt(formSeatCountInput.value, 10) || 1));
      var existing = Array.prototype.map.call(
        document.querySelectorAll('.form-seat-name-input'),
        function (input) { return input.value; }
      );
      renderSeatNameInputs(count, existing);
    });
    renderSeatNameInputs(1, []);

    function loadInvitationIntoForm(id, data) {
      editingId = id;
      document.getElementById('form-heading').textContent = 'Edit Invitation';
      document.getElementById('form-display-name').value = data.displayName;
      formSeatCountInput.value = data.seatCount;
      renderSeatNameInputs(data.seatCount, data.seatNames);
      document.getElementById('form-cancel-btn').style.display = '';
      window.scrollTo(0, 0);
    }

    function resetForm() {
      editingId = null;
      document.getElementById('form-heading').textContent = 'Add Invitation';
      document.getElementById('form-display-name').value = '';
      formSeatCountInput.value = 1;
      renderSeatNameInputs(1, []);
      document.getElementById('form-cancel-btn').style.display = 'none';
      document.getElementById('form-error').textContent = '';
    }

    document.getElementById('form-cancel-btn').addEventListener('click', resetForm);

    function saveInvitation() {
      var formError = document.getElementById('form-error');
      formError.textContent = '';
      var displayName = document.getElementById('form-display-name').value.trim();
      var seatCount = parseInt(formSeatCountInput.value, 10);
      var seatNames = Array.prototype.map.call(
        document.querySelectorAll('.form-seat-name-input'),
        function (input) { return input.value.trim(); }
      );

      if (!displayName) {
        formError.textContent = 'Display name is required.';
        return;
      }
      if (seatNames.some(function (n) { return !n; })) {
        formError.textContent = 'Every seat needs a name.';
        return;
      }

      var id = editingId || normalizeGuestName(displayName);
      var saveBtn = document.getElementById('form-save-btn');
      saveBtn.disabled = true;

      guestsRef.doc(id).set({
        displayName: displayName,
        seatCount: seatCount,
        seatNames: seatNames
      }, { merge: true }).then(function () {
        saveBtn.disabled = false;
        resetForm();
        renderGuestTable();
      }).catch(function (err) {
        saveBtn.disabled = false;
        console.error('Failed to save invitation:', err);
        formError.textContent = 'Failed to save: ' + err.message;
      });
    }

    document.getElementById('form-save-btn').addEventListener('click', saveInvitation);
```

- [ ] **Step 3: Add "Edit" buttons to each table row**

Modify `renderGuestTable` from Task 8 — change the row-building line from:
```javascript
          rows += '<tr data-id="' + doc.id + '">' +
            '<td>' + escapeHtml(d.displayName) + '</td>' +
            '<td>' + d.seatCount + '</td>' +
            '<td>' + responded + '</td>' +
            '<td></td>' +
            '</tr>';
```
to:
```javascript
          rows += '<tr data-id="' + doc.id + '">' +
            '<td>' + escapeHtml(d.displayName) + '</td>' +
            '<td>' + d.seatCount + '</td>' +
            '<td>' + responded + '</td>' +
            '<td><button class="secondary edit-guest-btn">Edit</button></td>' +
            '</tr>';
```
and, right after `tbody.innerHTML = rows;`, add:
```javascript
        tbody.querySelectorAll('.edit-guest-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = this.closest('tr').getAttribute('data-id');
            guestsRef.doc(id).get().then(function (doc) {
              loadInvitationIntoForm(doc.id, doc.data());
            });
          });
        });
```

- [ ] **Step 4: Re-run the syntax check**

Same commands as Task 7 Step 2.
Expected: clean exit, no output.

- [ ] **Step 5: Manual verification (requires the Firebase Auth/Firestore setup from Task 6 to be done by the user first)**

This step needs the user's own Firebase project set up per Task 6 (Email/Password auth enabled, an admin user created, rules published) — it can't be done from this environment. Ask the user to: open `admin.html`, log in, add a test invitation with 2–3 seats, confirm it appears in the table, click Edit, change a seat name, save, and confirm the change persisted.

- [ ] **Step 6: Commit**

```bash
git add admin.html
git commit -m "Add invitation create/edit form to admin.html"
```

---

## Task 10: admin.html — delete invitation

**Files:**
- Modify: `admin.html`.

**Interfaces:**
- Consumes: `guestsRef`, `renderGuestTable()`.
- Produces: nothing further downstream (final task).

- [ ] **Step 1: Add a Delete button next to Edit**

Modify the row-building line from Task 9 Step 3 again — change:
```javascript
            '<td><button class="secondary edit-guest-btn">Edit</button></td>' +
```
to:
```javascript
            '<td><button class="secondary edit-guest-btn">Edit</button> ' +
            '<button class="danger delete-guest-btn">Delete</button></td>' +
```

- [ ] **Step 2: Wire up the delete handler**

Right after the `edit-guest-btn` click-listener loop added in Task 9 Step 3, add:
```javascript
        tbody.querySelectorAll('.delete-guest-btn').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var row = this.closest('tr');
            var id = row.getAttribute('data-id');
            if (!confirm('Delete this invitation? This cannot be undone.')) return;
            guestsRef.doc(id).delete().then(function () {
              renderGuestTable();
            }).catch(function (err) {
              console.error('Failed to delete invitation:', err);
              alert('Failed to delete: ' + err.message);
            });
          });
        });
```

- [ ] **Step 3: Re-run the syntax check**

Same commands as Task 7 Step 2.
Expected: clean exit, no output.

- [ ] **Step 4: Full manual end-to-end walkthrough (do this yourself)**

With the Firebase setup from Task 6 complete:
1. In `admin.html`, add an invitation named e.g. "Test Family" with 2 seats named "Test One" and "Test Two".
2. Open `index.html`, go to the RSVP section, type `Test Family` (any casing/spacing), click "Find My Invitation" — confirm it shows "2 guests included in the invitation" with both seats listed and toggled on by default.
3. Rename one seat, toggle the other off, click "Confirm Response" — confirm the thank-you message appears.
4. Back in `admin.html`, refresh the table — confirm "Responded?" now shows "Yes" for Test Family.
5. Re-enter `Test Family` on the RSVP page again — confirm it now pre-fills with your edited name and the toggle states from step 3, not the original seat names.
6. In `admin.html`, delete the Test Family invitation once you're done verifying.

- [ ] **Step 5: Commit**

```bash
git add admin.html
git commit -m "Add invitation delete button to admin.html"
```
