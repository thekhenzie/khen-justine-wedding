# Linked Guest List — Design

Status: waiting for approval

This repo is published, so this document leaves out guest names, email addresses and the sheet's link.

## Why

The couple keep their guest list in the "Guest List" tab of their wedding Google Sheet. The site's admin page has a separate list that has to be typed in by hand, so the two can't agree. They want a clear picture of who is invited, whose invitation has been sent, and each person's RSVP, with the sheet as the main list.

## Goals

- `admin.html` shows the same people as the sheet, with totals.
- A change made in either place shows in both.
- A guest's RSVP on the site lands in the sheet as YES or NO.
- The couple can set up invitations (who RSVPs together) from the admin page.

## Non-goals

- Seating and table numbers, the sheet's other tabs, email or SMS, enforcing the RSVP deadline.

## Anti-goals

- Two lists that can disagree.
- Damage to the sheet: no deleting, moving or sorting rows, and no edits outside the Guest List tab.
- One guest being able to see the whole list.

## Approaches

Chosen by the couple: **keep the sheet and admin page linked.**

- *Copy the sheet into the admin page once.* Simpler, but the sheet goes out of date.
- *Copy one way, sheet to site.* RSVPs would never reach the sheet.

How the link works (builder's call): **the site reads and writes the sheet directly, through a script attached to the sheet.** The alternative was to keep RSVPs in Firebase and sync them, which means two copies, a delay, and more ways to disagree. The cost is that a guest lookup may take a few seconds.

## How it fits together

```
index.html (RSVP) ──┐
                    ├──> Apps Script web app ──> "Guest List" tab
admin.html ─────────┘
   └── Firebase login (kept)
```

- The guestbook stays on Firebase, unchanged.
- The script source is kept in the repo at `apps-script/Code.gs`. It is attached to the sheet, so it needs no sheet ID.
- Deployed as a web app: runs as the sheet's owner, reachable by anyone. The script itself decides what each caller may do.
- Pages send POST requests with a `text/plain` JSON body, which avoids a CORS preflight that Apps Script can't answer.

## The sheet

- Find the tab by a title starting with "Guest List". Find the header row by "RSVP'd?" and columns by header text. "Name" appears twice; the first is the real one, the second is a formula.
- The guest area runs from below the header to the last row with a value under "RSVP'd?". A row counts as a guest only if its first Name cell is filled.
- A one-time `setup` function, safe to run twice:
  - adds two columns to the right of "RSVP'd?": **Invitation** and **Name from RSVP**
  - changes the "Waiting Confirmation" total to count only rows with a name (today it also counts empty rows)
- Values are unchanged in meaning: Invitation Sent is a checkbox; RSVP'd? is YES, NO or WAITING.

## Invitations

- People with the same **Invitation** text share one invitation. A blank means the person has their own.
- Creating a group with a label already in use is refused, so two families can't merge by accident.
- A group holds at most 20 people, as today.

## Guest RSVP (`index.html`)

The screens stay the same. Changes underneath:

- A guest can type the invitation label **or the name of anyone on it**. Matching ignores capitals, extra spaces, accents and periods, so "n" matches "ñ".
- The main guest (the one the invitation is named after, or else the first person on it) can answer for everyone. Anyone else sees the whole invitation but can only change their own name and answer.
- If a name matches more than one invitation, ask for the name exactly as printed on the invitation. Reveal nothing else.
- A lookup returns only that invitation's label, names and current answers.
- Confirming sets YES or NO for each person. Guests can come back and change their answer.
- The name box stays editable. A changed name goes in **Name from RSVP**; the main name is never overwritten.
- The script repeats the lookup before saving and refuses if the people on the invitation have changed. Guest-typed names are limited to 80 characters and always stored as plain text, never as a formula.
- If the script can't be reached, show the existing "something went wrong, please try again" messages.

## Admin page (`admin.html`)

```
 Invited | Sent | Attending | Declined | Waiting

 Search...   [All] [Not sent] [Waiting]     [+ Add guest]

 INVITATION     NAME        SENT   RSVP
 Family A       Person 1    [x]    Attending
                Person 2    [x]    Waiting
 (not grouped)  Person 3    [ ]    Waiting
```

- Totals count named guests only.
- Tick people to group them, name the group, or ungroup them.
- Tick "sent" for one person or a whole invitation.
- Set someone's RSVP by hand, for guests who reply by phone or chat.
- Add or edit a guest: name, age group, category, guest of. A new guest goes in the first empty row after the last named guest. If the guest area is full, say so.
- Remove a guest, after a confirmation: clears the name and resets sent, RSVP and the two new columns. The row stays.
- Show "Name from RSVP" beside the name when it differs.
- Flag names that appear more than once.
- A Refresh button picks up edits made in the sheet; the page also reloads the list when reopened.
- Works on a phone. Plain, tidy styling.

## Safety

- Admin actions carry the Firebase login token. The script checks it with Google and requires the email to be on an allowlist kept in Script Properties, not in the repo. Accounts must exist before their emails are added.
- Every change names the row and the name expected there. If they don't match, nothing is written and the page reloads.
- Changes take a lock, so two at once can't overwrite each other.
- The current Firebase rules let *any* signed-in account read and change invitations. Once the old `guests` collection is no longer used, its rules are set to deny everything.

## Testing

- The script's matching, grouping and write logic is tested locally against a fake sheet, including accents, duplicate names, empty rows, changed rows and formula-like input.
- Live check with one temporary guest: add, group, mark sent, RSVP on the site, confirm in the sheet, then remove.

## Rollout

1. Build and test locally.
2. The couple check the current admin page for invitations already entered. Any found are carried into the sheet first. Nothing in Firebase is deleted.
3. The sheet's owner pastes the script in, runs `setup`, approves it, deploys it and sends back the web app address.
4. Add that address to both pages and run the live check.
5. Publish the site, then lock the old Firebase rules.
6. Update `wedding-site.md` with the new setup and how to redeploy the script.

## Left to the builder

Styling details, wording of small messages, and the script's internal structure.
