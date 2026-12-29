# Linked Guest List Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The admin page and the RSVP form read and write the couple's Google Sheet directly.

**Architecture:** An Apps Script web app attached to the sheet is the only thing that touches guest data. `index.html` calls its two guest actions; `admin.html` calls its admin actions with a Firebase login token, which the script checks.

**Tech Stack:** Google Apps Script (V8), plain HTML/JS, Firebase Auth compat 10.14.1, Node 8 for tests (built-in modules only).

**Spec:** `docs/superpowers/specs/2026-12-29-linked-guest-list-design.md`

## Global Constraints

- No guest names, emails or sheet link anywhere in the repo, test data included.
- Never delete, move or sort rows. Never write outside the Guest List tab.
- RSVP values are exactly `YES`, `NO`, `WAITING`. At most 20 people per invitation. Names at most 80 characters.
- Text is written with a leading `'` so Sheets never reads it as a formula, date or number.
- Requests are POST with a `text/plain` JSON body. Replies are `{ok:true,data}` or `{ok:false,error,message}`.
- No commits or pushes until the user asks. Pushing `main` publishes the site.

## Review Focus

- Two people with the same name: ask for the name as printed; never show someone else's invitation. (Task 1)
- Sheet edited between loading and saving: refuse with `stale` or `changed`, write nothing. (Task 1)
- An invitation label equal to an outsider's name would lock that person out: refuse it. (Task 1)
- Header or total cells moved because the couple inserted a row or column: still found by header text. (Task 1)
- Double-clicks and slow replies: buttons are disabled while a request runs. (Tasks 2 and 3)

---

### Task 1: Sheet script

**Files:** Create `apps-script/Code.gs`, `tests/fake-sheet.js`, `tests/code-gs.test.js`

**Produces:** web app actions, sent as `{action, ...}`:

| Action | Input | Returns |
|---|---|---|
| `lookup` | `name` | `{label, guests:[{name, rsvpName, rsvp}]}` |
| `respond` | `name, guests:[string], responses:[{name, attending}]` | `{attending:number}` |
| `list` | `token` | `{guests:[{row,name,ageGroup,category,guestOf,sent,rsvp,invitation,rsvpName}], free:number}` |
| `add` | `token, name, ageGroup, category, guestOf` | as `list` |
| `update` | `token, guest:{row,name}, name, ageGroup, category, guestOf` | as `list` |
| `remove` | `token, guest` | as `list` |
| `group` | `token, guests:[{row,name}], label, join:boolean` | as `list` |
| `ungroup` | `token, guests` | as `list` |
| `setSent` | `token, guests, sent:boolean` | as `list` |
| `setRsvp` | `token, guest, rsvp` | as `list` |

Error codes: `not_found`, `ambiguous`, `changed`, `stale`, `label_exists`, `label_is_name`, `too_many`, `full`, `invalid`, `auth`, `setup`, `server`. Also `setup()`, run by hand, and `doGet`, a plain "running" message.

- [ ] Write tests against a fake sheet laid out like the real one (header on row 18, two "Name" columns, empty rows in the middle, totals above). Cover: accents/periods/case matching; label and member lookup; label winning over a name; ambiguous names; guest replies exposing only the three fields; respond writing YES/NO and Name from RSVP; `changed`; `=1+1` stored as text; every admin action; `stale` writing nothing; `label_exists` and `join`; `label_is_name`; the 20 limit; add using the first empty row after the last named guest; `full`; remove keeping the row; auth missing, rejected and not on the allowlist; `setup` twice; a shifted layout.
- [ ] Run `node tests/code-gs.test.js`. Expected: fails, `Code.gs` missing.
- [ ] Write `Code.gs`. Columns are found by header text; writes happen inside a script lock.
- [ ] Run again. Expected: all pass.

### Task 2: RSVP form

**Files:** Modify `index.html` (config block, Firebase init, RSVP script)

**Consumes:** `lookup`, `respond`

- [ ] Add `GUEST_LIST_URL` and `callGuestList(action, payload)`, which rejects with an Error whose `code` is the reply's `error`.
- [ ] Replace the `guestsRef` calls. Pre-fill name from `rsvpName || name`; toggle is off only for `NO`.
- [ ] Messages: `ambiguous` → "More than one invitation matches that name. Please enter it exactly as printed on your invitation." `changed` → "Your invitation was just updated. Please search your name again."
- [ ] Verify in Chrome against `tests/dev-server.js`, which runs the real `Code.gs` on the fake sheet: find by member name, decline one, confirm, search again and see the saved answer.

### Task 3: Admin page

**Files:** Rewrite `admin.html`; create `tests/dev-server.js` (shared with Task 2)

**Consumes:** all admin actions

- [ ] Build the page in the spec's sketch: totals, search, filters, grouped table, selection bar (group, ungroup, mark sent / not sent), add/edit form, RSVP dropdown, remove with confirmation, duplicate-name flag, Refresh.
- [ ] `label_exists` asks whether to add the people to that invitation, then retries with `join:true`. `stale` reloads the list and says so.
- [ ] Verify in Chrome with a stubbed login: totals, group, mark sent, set RSVP, add, remove, a name containing `<b>` shown as text, and a 390px-wide screenshot.

### Task 4: Docs and connection

**Files:** Modify `wedding-site.md`

- [ ] Replace the RSVP parts of the backend section: script setup, `ADMIN_EMAILS`, redeploying, new Firestore rules (`guests` denied, `messages` unchanged).
- [ ] With the user: check for old invitations, install the script, set `GUEST_LIST_URL` in both pages, run the live check with a temporary guest, publish, then lock the rules.
