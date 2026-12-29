# Seating Plan on the Wedding Site — Design

Follows `2026-12-29-linked-guest-list-design.md`. The couple chose this over keeping the plan in Claude and linking it to the sheet.

## Why

The seating plan lives in a Claude page with its own copy of the guests, and it no longer matches the sheet. The sheet, admin page and seating plan should all show the same people.

## What changes

- New page `seating.html`: the same drag-and-drop floor plan, behind the same login as `admin.html`. The two pages link to each other.
- It reads and writes the sheet through the same script. The old Claude page is left as it is, as a backup.
- The guest list is still changing, so the page works with whoever is in the sheet now.

## Where things are kept

- **Who sits where:** in the Guest List tab, on the guest's own row. "Table Number" holds the table's name; a new column, **Seat**, holds the seat number.
- **The tables themselves:** a new tab, **Seating Layout**, one row per table: Table, Shape, Seats, Left, Top, Rotation, Order, ID.
- `setup` adds both. The guest list and RSVPs keep working if it hasn't been run again; only the seating page needs it.

## Behaviour

- A table typed into the sheet without a seat number takes the first free seat. If the table doesn't exist or is full, the guest shows as unseated with "Sheet says: …", and the sheet is left alone.
- Groups come from the sheet's Category and Guest of. Seats show each guest's RSVP: confirmed is green with a tick, waiting is brown, declined is grey and crossed out.
- Adding, editing or removing a guest here is the same as on the admin page. Removing a guest also frees their seat.
- Moves show at once and save in the background, with a saved / saving / retrying message and a warning before leaving with unsaved changes. Undo covers tables and seats, not guest details.
- Each save lists only what changed and what the page thought was there before. If the sheet differs, or two people would share a seat, nothing is saved and the page loads the latest plan.
- People the couple may still invite are kept in a "Not Yet Invited" list on the Seating Layout tab. They show in their own section, can't be seated or RSVP, and aren't counted until added to the guest list.
- If a guest changed a name in their RSVP, the seating plan shows that name.
- Table names must be different from each other.

## Safety

- The script writes only to the Guest List and Seating Layout tabs, and never deletes or moves rows.

## Steps

1. Script: `seating` and `saveSeating` actions, `setup` additions, tests.
2. `seating.html`, tested in Chrome against the fake sheet.
3. The couple update the script, run `setup`, and redeploy the same web app.
4. Once the guest list is final: copy tables and seats from the Claude page, matching names with the couple. Names stay out of the repo.
