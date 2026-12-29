/**
 * Guest list link for the wedding site.
 *
 * Lives inside the wedding Google Sheet (Extensions > Apps Script) and is the
 * only thing that reads or changes the "Guest List" and "Seating Layout" tabs
 * for the site.
 * Setup steps are in wedding-site.md. Do not put emails or passwords in here:
 * the people allowed to use the admin page go in Script Properties, under
 * ADMIN_EMAILS, separated by commas. They also get an email for each RSVP,
 * unless NOTIFY_EMAILS lists other addresses for that.
 */

// Same public key as FIREBASE_CONFIG.apiKey in index.html and admin.html.
var FIREBASE_API_KEY = 'AIzaSyBSwuwpeqabIRAYBvIk2awF5zRR9DH0Lug';

var SITE = 'https://wedding.chinkhen.site/';
var TAB_PREFIX = 'Guest List';
var LAYOUT_TAB = 'Seating Layout';
var MAX_PER_INVITATION = 20;
var MAX_TEXT = 80;
var AGE_GROUPS = ['', 'Adult', 'Kid'];
var CATEGORIES = ['Family', 'Relative', 'Friends', 'Work', 'Sponsor', 'Other'];
var GUEST_OF = ['Khen', 'Tine', 'Both'];
var RSVPS = ['YES', 'NO', 'WAITING'];
var SHAPES = ['round', 'long'];
var MAX_SEATS = 24;
var MAX_TABLES = 100;

// Column headings, as they appear in the sheet.
var HEADERS = {
  name: 'Name', // the first "Name" column; the second one is a formula
  ageGroup: 'Age Group',
  category: 'Category',
  guestOf: 'Guest of',
  sent: 'Invitation Sent',
  rsvp: "RSVP'd?",
  invitation: 'Invitation',
  rsvpName: 'Name from RSVP',
  table: 'Table Number', // holds the table's name
  seat: 'Seat'
};
// Only the seating plan needs these, so RSVPs still work without them.
var OPTIONAL = ['table', 'seat'];

var LAYOUT_HEADERS = {
  name: 'Table', shape: 'Shape', seats: 'Seats', x: 'Left', y: 'Top',
  rotation: 'Rotation', order: 'Order', id: 'ID'
};
// A plain list of names beside the tables: people the couple may still invite.
// They are not guests, so they are not counted and cannot RSVP.
var MAYBE_HEADER = 'Not Yet Invited';
var MAYBE_COL = 10;

/* ---------- Run once by hand ---------- */

function setup() {
  var sheet = guestSheet_();
  var values = sheet.getDataRange().getValues();
  var headerRow = findHeaderRow_(values);
  var rsvpCol = findColumn_(values[headerRow - 1], HEADERS.rsvp);

  [HEADERS.invitation, HEADERS.rsvpName, HEADERS.seat].forEach(function (title) {
    values = sheet.getDataRange().getValues();
    if (findColumn_(values[headerRow - 1], title)) return;
    var col = rsvpCol + 1;
    while (!columnIsEmpty_(values, col)) col++;
    if (col > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), 1);
    sheet.getRange(headerRow, rsvpCol).copyTo(sheet.getRange(headerRow, col), { formatOnly: true });
    sheet.getRange(headerRow, col).setValue(title);
  });
  if (!layoutSheet_()) {
    var layout = SpreadsheetApp.getActiveSpreadsheet().insertSheet(LAYOUT_TAB);
    Object.keys(LAYOUT_HEADERS).forEach(function (field, i) {
      layout.getRange(1, i + 1).setValue(LAYOUT_HEADERS[field]);
    });
    layout.getRange(1, MAYBE_COL).setValue(MAYBE_HEADER);
  }
  SpreadsheetApp.flush();

  var list = readList_();
  fixWaitingTotal_(sheet, list);

  Logger.log('Ready. Found ' + list.guests.length + ' guests.');
  if (!adminEmails_().length) {
    Logger.log('Still to do: add ADMIN_EMAILS in Project Settings > Script Properties.');
  }
}

// Run this once before deploying: Google asks for permission to send email, and
// a test message shows where the RSVP emails will arrive.
function testEmail() {
  var to = notifyEmails_();
  if (!to) throw new Error('Add ADMIN_EMAILS in Project Settings > Script Properties first.');
  MailApp.sendEmail(to, '\ud83d\udc8c RSVP emails are working', 'You will get an email like this each time someone RSVPs on the wedding site.');
  Logger.log('Test email sent to ' + to);
}

// The sheet's own total also counts rows with no name in them.
function fixWaitingTotal_(sheet, list) {
  var values = sheet.getDataRange().getValues();
  for (var r = 0; r < list.headerRow - 1; r++) {
    var c = findColumn_(values[r], 'Waiting Confirmation');
    if (!c) continue;
    var cell = sheet.getRange(r + 1, c + 1);
    if (!/^=countif\(/i.test(cell.getFormula())) return;
    var area = function (col) {
      var letter = columnLetter_(col);
      return letter + (list.headerRow + 1) + ':' + letter + list.lastRow;
    };
    cell.setFormula('=COUNTIFS(' + area(list.cols.name) + ',"<>",' + area(list.cols.rsvp) + ',"WAITING")');
    return;
  }
}

/* ---------- Web app ---------- */

function doGet() {
  return ContentService.createTextOutput('The guest list link is running.');
}

function doPost(e) {
  var reply;
  try {
    reply = { ok: true, data: handle_(parse_(e.postData.contents)) };
  } catch (err) {
    if (!err.code) console.error(err);
    reply = { ok: false, error: err.code || 'server', message: err.code ? err.message : 'Something went wrong.' };
  }
  return ContentService.createTextOutput(JSON.stringify(reply)).setMimeType(ContentService.MimeType.JSON);
}

function parse_(text) {
  var request = null;
  try { request = JSON.parse(text); } catch (err) { /* handled below */ }
  if (!request || typeof request !== 'object') throw fail_('invalid', 'Could not read the request.');
  return request;
}

var GUEST_ACTIONS = { lookup: lookup_, respond: respond_ };
var ADMIN_VIEWS = { list: adminView_, seating: seatingView_ };
var ADMIN_ACTIONS = {
  add: add_,
  update: update_,
  remove: remove_,
  group: group_,
  ungroup: ungroup_,
  setSent: setSent_,
  setRsvp: setRsvp_,
  saveSeating: saveSeating_,
  removeMaybe: removeMaybe_
};
var SEATING_ACTIONS = ['saveSeating', 'removeMaybe']; // these answer with the seating plan

function handle_(request) {
  if (has_(GUEST_ACTIONS, request.action)) return GUEST_ACTIONS[request.action](request);
  var isView = has_(ADMIN_VIEWS, request.action);
  if (!isView && !has_(ADMIN_ACTIONS, request.action)) throw fail_('invalid', 'Unknown action.');

  requireAdmin_(request.token);
  if (isView) return ADMIN_VIEWS[request.action]();
  return withLock_(function () {
    ADMIN_ACTIONS[request.action](request, readList_());
    SpreadsheetApp.flush();
    return SEATING_ACTIONS.indexOf(request.action) !== -1 ? seatingView_() : adminView_();
  });
}

/* ---------- Guest actions ---------- */

function lookup_(request) {
  var found = findInvitation_(readList_().guests, request.name);
  var main = mainGuest_(found);
  return {
    label: found[0].invitation || found[0].name,
    main: main.rsvpName || main.name,
    guests: found.map(function (g) {
      return { name: g.name, rsvpName: g.rsvpName, rsvp: g.rsvp, editable: canAnswer_(found, g, request.name) };
    })
  };
}

function respond_(request) {
  var saved = withLock_(function () {
    var list = readList_();
    var found = findInvitation_(list.guests, request.name);
    var names = found.map(function (g) { return g.name; });
    if (JSON.stringify(names) !== JSON.stringify(request.guests)) {
      throw fail_('changed', 'This invitation was just updated.');
    }
    var responses = request.responses;
    if (!Array.isArray(responses) || responses.length !== found.length) {
      throw fail_('invalid', 'An answer is needed for each person.');
    }
    // Check every answer before writing any of them. Answers for people this
    // guest can't reply for are ignored.
    var answers = responses.map(function (r, i) {
      if (!canAnswer_(found, found[i], request.name)) return null;
      if (!r || typeof r.attending !== 'boolean') throw fail_('invalid', 'An answer is needed for each person.');
      return { name: text_(r.name, 'Name'), attending: r.attending };
    });

    var attending = 0, people = [], isNews = false, isUpdate = false;
    found.forEach(function (guest, i) {
      if (!answers[i]) return;
      if (answers[i].attending) attending++;
      var rsvp = answers[i].attending ? 'YES' : 'NO';
      var unchanged = answers[i].name === guest.name.replace(/\s+/g, ' ');
      var rsvpName = unchanged ? '' : answers[i].name;
      write_(list, guest.row, 'rsvp', rsvp);
      write_(list, guest.row, 'rsvpName', rsvpName && asText_(rsvpName));

      if (guest.rsvp !== rsvp || guest.rsvpName !== rsvpName) isNews = true;
      if (guest.rsvp !== 'WAITING') isUpdate = true;
      people.push({ name: answers[i].name, listed: rsvpName ? guest.name : '', rsvp: rsvp });
      guest.rsvp = rsvp;
    });
    SpreadsheetApp.flush();

    var main = found.indexOf(mainGuest_(found));
    return {
      attending: attending,
      news: isNews && { by: answers[main] ? answers[main].name : people[0].name, people: people, isUpdate: isUpdate, guests: list.guests }
    };
  });
  if (saved.news) emailRsvp_(saved.news);
  return { attending: saved.attending };
}

// Tells the couple about an RSVP. It is already saved, so a failed email
// (over the daily limit, say) must not reach the guest as an error.
function emailRsvp_(news) {
  try {
    var to = notifyEmails_();
    if (!to) return;
    var count = function (guests, rsvp) { return guests.filter(function (g) { return g.rsvp === rsvp; }).length; };
    var yes = count(news.people, 'YES'), no = count(news.people, 'NO');
    var subject = (yes ? '\ud83d\udc8c ' : '\ud83d\ude22 ') + news.by + (news.isUpdate ? ' updated their RSVP: ' : ' RSVP\'d: ') +
      [yes ? yes + ' coming' : '', no ? no + ' not coming' : ''].filter(Boolean).join(', ');
    var lines = news.people.map(function (p) {
      return (p.rsvp === 'YES' ? '\u2705 ' : '\u274c ') + p.name + (p.listed ? ' (on your list as ' + p.listed + ')' : '') +
        (p.rsvp === 'YES' ? ' is coming' : ' is not coming');
    });
    MailApp.sendEmail(to, subject, lines.concat([
      '',
      'So far: ' + count(news.guests, 'YES') + ' coming, ' + count(news.guests, 'NO') + ' not coming, ' +
        count(news.guests, 'WAITING') + ' still to reply.',
      '',
      'Guest list: ' + SITE + 'admin.html',
      'Seating plan: ' + SITE + 'seating.html'
    ]).join('\n'));
  } catch (err) {
    console.error('RSVP email failed: ' + err);
  }
}

// An exact invitation name wins. Otherwise look for the person, and refuse to
// guess when the name appears on more than one invitation.
function findInvitation_(guests, typed) {
  var wanted = normalize_(typed);
  if (!wanted) throw fail_('not_found', 'Name not found.');

  var byLabel = guests.filter(function (g) { return normalize_(g.invitation) === wanted; });
  if (byLabel.length) return byLabel;

  var people = guests.filter(function (g) { return normalize_(g.name) === wanted; });
  // Someone whose placeholder ("Cruz Seat 2") was filled in through the RSVP form.
  if (!people.length) people = guests.filter(function (g) { return normalize_(g.rsvpName) === wanted; });
  if (!people.length) throw fail_('not_found', 'Name not found.');
  var keys = people.map(invitationKey_);
  if (keys.some(function (k) { return k !== keys[0]; })) {
    throw fail_('ambiguous', 'More than one invitation matches that name.');
  }
  return guests.filter(function (g) { return invitationKey_(g) === keys[0]; });
}

// The person the invitation is named after, or else the first one on it.
function mainGuest_(found) {
  var label = normalize_(found[0].invitation);
  return found.filter(function (g) { return normalize_(g.name) === label; })[0] || found[0];
}

// The main guest (or anyone typing the invitation's name) answers for everyone.
// Anyone else answers only for themselves.
function canAnswer_(found, guest, typed) {
  var wanted = normalize_(typed);
  function is(g) { return normalize_(g.name) === wanted || normalize_(g.rsvpName) === wanted; }
  return normalize_(found[0].invitation) === wanted || is(mainGuest_(found)) || is(guest);
}

function invitationKey_(guest) {
  var label = normalize_(guest.invitation);
  return label ? 'label:' + label : 'row:' + guest.row;
}

/* ---------- Admin actions ---------- */

function requireAdmin_(token) {
  var allowed = adminEmails_();
  var email = '';
  if (token && typeof token === 'string' && allowed.length) {
    var response = UrlFetchApp.fetch(
      'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + FIREBASE_API_KEY,
      {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({ idToken: token }),
        muteHttpExceptions: true
      }
    );
    if (response.getResponseCode() === 200) {
      var user = (JSON.parse(response.getContentText()).users || [])[0];
      if (user && !user.disabled) email = String(user.email || '').toLowerCase();
    }
  }
  if (!email || allowed.indexOf(email) === -1) {
    throw fail_('auth', 'This account is not allowed to manage the guest list.');
  }
}

function notifyEmails_() {
  var saved = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAILS') || '';
  return saved.trim() || adminEmails_().join(',');
}

function adminEmails_() {
  var saved = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '';
  return saved.split(',').map(function (e) { return e.trim().toLowerCase(); }).filter(Boolean);
}

function adminView_() {
  var list = readList_();
  return { guests: list.guests, free: list.lastRow - list.nextRow + 1 };
}

function add_(request, list) {
  var details = details_(request, null);
  if (list.nextRow > list.lastRow) {
    throw fail_('full', 'The guest area in the sheet is full. Add more rows to it first.');
  }
  var row = list.nextRow;
  writeDetails_(list, row, details);
  resetReplies_(list, row);

  // The sheet's second "Name" column joins the name and table number.
  if (list.fullNameCol) {
    var cell = list.sheet.getRange(row, list.fullNameCol);
    if (!cell.getFormula() && !cell.getValue()) {
      cell.setFormula('=CONCATENATE(' + columnLetter_(list.cols.name) + row + '," ",' +
        columnLetter_(list.cols.name + 1) + row + ')');
    }
  }
}

function update_(request, list) {
  var guest = pick_(list, [request.guest])[0];
  writeDetails_(list, guest.row, details_(request, guest));
}

// Clears the guest but keeps the row, so totals and other tabs don't shift.
function remove_(request, list) {
  var guest = pick_(list, [request.guest])[0];
  write_(list, guest.row, 'name', '');
  resetReplies_(list, guest.row);
}

function group_(request, list) {
  var picked = pick_(list, request.guests);
  var label = text_(request.label, 'Invitation name');
  var wanted = normalize_(label);
  if (!wanted) throw fail_('invalid', 'Invitation name is required.');

  var rows = picked.map(function (g) { return g.row; });
  var others = list.guests.filter(function (g) { return rows.indexOf(g.row) === -1; });
  var members = others.filter(function (g) { return normalize_(g.invitation) === wanted; });

  if (members.length && request.join !== true) {
    throw fail_('label_exists', 'There is already an invitation called "' + members[0].invitation + '".');
  }
  // Someone outside the group with this exact name could no longer find their own invitation.
  var outsider = others.some(function (g) {
    return normalize_(g.name) === wanted && members.indexOf(g) === -1;
  });
  if (outsider) {
    throw fail_('label_is_name', 'That is the name of a guest who is not in this group. Choose another invitation name.');
  }
  if (members.length + picked.length > MAX_PER_INVITATION) {
    throw fail_('too_many', 'An invitation can hold at most ' + MAX_PER_INVITATION + ' people.');
  }
  if (members.length) label = members[0].invitation;
  picked.forEach(function (g) { write_(list, g.row, 'invitation', asText_(label)); });
}

function ungroup_(request, list) {
  pick_(list, request.guests).forEach(function (g) { write_(list, g.row, 'invitation', ''); });
}

function setSent_(request, list) {
  if (typeof request.sent !== 'boolean') throw fail_('invalid', 'Choose sent or not sent.');
  pick_(list, request.guests).forEach(function (g) { write_(list, g.row, 'sent', request.sent); });
}

function setRsvp_(request, list) {
  oneOf_(request.rsvp, RSVPS, 'RSVP');
  write_(list, pick_(list, [request.guest])[0].row, 'rsvp', request.rsvp);
}

function details_(request, current) {
  // A value typed straight into the sheet may not be in our lists. Leave it be.
  function choice(field, allowed, title) {
    if (current && request[field] === current[field]) return request[field];
    return oneOf_(request[field], allowed, title);
  }
  return {
    name: asText_(text_(request.name, 'Name')),
    ageGroup: choice('ageGroup', AGE_GROUPS, 'Age group'),
    category: choice('category', CATEGORIES, 'Category'),
    guestOf: choice('guestOf', GUEST_OF, 'Guest of')
  };
}

function writeDetails_(list, row, details) {
  Object.keys(details).forEach(function (field) { write_(list, row, field, details[field]); });
}

function resetReplies_(list, row) {
  write_(list, row, 'sent', false);
  write_(list, row, 'rsvp', 'WAITING');
  write_(list, row, 'invitation', '');
  write_(list, row, 'rsvpName', '');
  OPTIONAL.forEach(function (field) { if (list.cols[field]) write_(list, row, field, ''); });
}

// Turns {row, name} pairs into guests, refusing if the sheet has changed since.
function pick_(list, wanted) {
  if (!Array.isArray(wanted) || !wanted.length) throw fail_('invalid', 'Choose at least one guest.');
  return wanted.map(function (w) {
    var match = w && list.guests.filter(function (g) { return g.row === w.row && g.name === w.name; })[0];
    if (!match) throw fail_('stale', 'The sheet has changed since this page loaded.');
    return match;
  });
}

/* ---------- Seating plan ---------- */

function seatingView_() {
  var list = readList_();
  var layout = readLayout_(list);
  var view = adminView_();
  view.tables = layout.tables.map(function (t) {
    return { id: t.id, name: t.name, shape: t.shape, seats: t.seats, x: t.x, y: t.y, rotation: t.rotation, order: t.order };
  });
  // Once someone is on the guest list they no longer belong here.
  var invited = list.guests.map(function (g) { return normalize_(g.name); });
  view.maybe = layout.maybe.map(function (m) { return m.name; }).filter(function (name) {
    return invited.indexOf(normalize_(name)) === -1;
  });
  return view;
}

function removeMaybe_(request, list) {
  var layout = readLayout_(list);
  var found = layout.maybe.filter(function (m) { return m.name === request.name; });
  if (!found.length) throw fail_('stale', 'The sheet has changed since this page loaded.');
  found.forEach(function (m) { layout.sheet.getRange(m.row, layout.maybeCol).setValue(''); });
}

// request.tables: tables added or changed. request.removedTables: table IDs.
// request.seats: guests who moved, as {row, name, from: {table, seat}, table, seat}.
// Everything is checked before anything is written.
function saveSeating_(request, list) {
  var layout = readLayout_(list);
  var changed = array_(request.tables).map(tableDetails_);
  var removed = array_(request.removedTables);
  var moves = array_(request.seats);

  var tables = {};
  var count = 0;
  layout.tables.filter(function (t) {
    return removed.indexOf(t.id) === -1 && !changed.some(function (c) { return c.id === t.id; });
  }).concat(changed).forEach(function (t) {
    var key = normalize_(t.name);
    if (tables['name:' + key]) throw fail_('invalid', 'Two tables are called "' + t.name + '".');
    tables['name:' + key] = t;
    count++;
  });
  if (count > MAX_TABLES) throw fail_('invalid', 'There are too many tables.');

  var placed = {}; // guest row -> where they will sit
  var guests = moves.length ? pick_(list, moves) : [];
  guests.forEach(function (guest, i) {
    var move = moves[i];
    var from = move.from || {};
    if (placed[guest.row]) throw fail_('invalid', guest.name + ' was moved twice.');
    if (guest.table !== from.table || guest.seat !== from.seat) {
      throw fail_('stale', 'The seating has changed since this page loaded.');
    }
    if (move.table === '') { placed[guest.row] = { table: '', seat: '' }; return; }
    var table = tables['name:' + normalize_(move.table)];
    if (!table) throw fail_('invalid', 'There is no table called "' + string_(move.table) + '".');
    if (!isWhole_(move.seat) || move.seat < 1 || move.seat > table.seats) {
      throw fail_('invalid', '"' + table.name + '" does not have that seat.');
    }
    placed[guest.row] = { table: table.name, seat: move.seat };
  });

  var taken = {};
  list.guests.forEach(function (guest) {
    var spot = placed[guest.row] || guest;
    if (!spot.table || !spot.seat) return;
    var key = normalize_(spot.table) + '|' + spot.seat;
    if (taken[key] && (placed[guest.row] || placed[taken[key]])) {
      throw fail_('stale', 'Someone else is already in that seat.');
    }
    taken[key] = guest.row;
  });

  layout.tables.forEach(function (t) {
    if (removed.indexOf(t.id) !== -1) writeTable_(layout, t.row, null);
  });
  var free = layout.freeRows.slice();
  changed.forEach(function (t) {
    var existing = layout.tables.filter(function (x) { return x.id === t.id; })[0];
    writeTable_(layout, existing ? existing.row : free.shift() || ++layout.lastRow, t);
  });
  Object.keys(placed).forEach(function (row) {
    write_(list, Number(row), 'table', placed[row].table ? asText_(placed[row].table) : '');
    write_(list, Number(row), 'seat', placed[row].seat);
  });
}

function tableDetails_(t) {
  if (!t || !/^[\w-]{1,60}$/.test(t.id)) throw fail_('invalid', 'A table could not be read.');
  if (!isWhole_(t.seats) || t.seats < 1 || t.seats > MAX_SEATS) {
    throw fail_('invalid', 'A table needs between 1 and ' + MAX_SEATS + ' seats.');
  }
  ['x', 'y', 'rotation', 'order'].forEach(function (field) {
    if (!isWhole_(t[field])) throw fail_('invalid', 'A table could not be read.');
  });
  return {
    id: t.id, name: text_(t.name, 'Table name'), shape: oneOf_(t.shape, SHAPES, 'Shape'),
    seats: t.seats, x: t.x, y: t.y, rotation: t.rotation, order: t.order
  };
}

function writeTable_(layout, row, table) {
  Object.keys(LAYOUT_HEADERS).forEach(function (field) {
    var value = table ? table[field] : '';
    layout.sheet.getRange(row, layout.cols[field]).setValue(value && typeof value === 'string' ? asText_(value) : value);
  });
}

function layoutSheet_() {
  return SpreadsheetApp.getActiveSpreadsheet().getSheets().filter(function (s) {
    return s.getName() === LAYOUT_TAB;
  })[0];
}

function readLayout_(list) {
  var sheet = layoutSheet_();
  if (!sheet || !list.cols.table || !list.cols.seat) {
    throw fail_('setup', 'The sheet is not ready for the seating plan. Run "setup" in the script again.');
  }
  var values = sheet.getDataRange().getValues();
  var cols = {};
  Object.keys(LAYOUT_HEADERS).forEach(function (field) {
    cols[field] = findColumn_(values[0], LAYOUT_HEADERS[field]);
    if (!cols[field]) throw fail_('setup', 'The Seating Layout tab has no "' + LAYOUT_HEADERS[field] + '" column.');
  });
  var tables = [], freeRows = [], maybe = [];
  var maybeCol = findColumn_(values[0], MAYBE_HEADER);
  for (var r = 2; r <= values.length; r++) {
    var cells = values[r - 1];
    var maybeName = maybeCol ? string_(cells[maybeCol - 1]) : '';
    if (maybeName) maybe.push({ row: r, name: maybeName });
    var name = string_(cells[cols.name - 1]);
    if (!name) { freeRows.push(r); continue; }
    var seats = number_(cells[cols.seats - 1], 10);
    tables.push({
      row: r,
      id: string_(cells[cols.id - 1]) || 'row' + r, // typed into the sheet by hand
      name: name,
      shape: string_(cells[cols.shape - 1]).toLowerCase() === 'long' ? 'long' : 'round',
      seats: Math.min(MAX_SEATS, Math.max(1, seats)),
      x: number_(cells[cols.x - 1], 0),
      y: number_(cells[cols.y - 1], 0),
      rotation: number_(cells[cols.rotation - 1], 0),
      order: number_(cells[cols.order - 1], r)
    });
  }
  return { sheet: sheet, cols: cols, tables: tables, freeRows: freeRows, lastRow: values.length, maybe: maybe, maybeCol: maybeCol };
}

/* ---------- Reading and writing the sheet ---------- */

function guestSheet_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets().filter(function (s) {
    return s.getName().indexOf(TAB_PREFIX) === 0;
  })[0];
  if (!sheet) throw fail_('setup', 'There is no tab called "' + TAB_PREFIX + '".');
  return sheet;
}

function readList_() {
  var sheet = guestSheet_();
  var values = sheet.getDataRange().getValues();
  var headerRow = findHeaderRow_(values);
  var header = values[headerRow - 1];

  var cols = {};
  Object.keys(HEADERS).forEach(function (field) {
    cols[field] = findColumn_(header, HEADERS[field]);
    if (!cols[field] && OPTIONAL.indexOf(field) === -1) {
      throw fail_('setup', 'The Guest List tab has no "' + HEADERS[field] + '" column.');
    }
  });

  // The guest area ends at the last row that has an RSVP value.
  var lastRow = values.length;
  while (lastRow > headerRow && values[lastRow - 1][cols.rsvp - 1] === '') lastRow--;

  var nextRow = headerRow + 1;
  var guests = [];
  for (var r = headerRow + 1; r <= lastRow; r++) {
    var cells = values[r - 1];
    var name = string_(cells[cols.name - 1]);
    if (!name) continue;
    nextRow = r + 1;
    guests.push({
      row: r,
      name: name,
      ageGroup: string_(cells[cols.ageGroup - 1]),
      category: string_(cells[cols.category - 1]),
      guestOf: string_(cells[cols.guestOf - 1]),
      sent: cells[cols.sent - 1] === true,
      rsvp: string_(cells[cols.rsvp - 1]).toUpperCase() || 'WAITING',
      invitation: string_(cells[cols.invitation - 1]),
      rsvpName: string_(cells[cols.rsvpName - 1]),
      table: cols.table ? string_(cells[cols.table - 1]) : '',
      seat: cols.seat ? Math.max(0, number_(cells[cols.seat - 1], 0)) : 0
    });
  }
  return {
    sheet: sheet, cols: cols, headerRow: headerRow, lastRow: lastRow, nextRow: nextRow, guests: guests,
    fullNameCol: findColumn_(header, HEADERS.name, cols.name + 1)
  };
}

function write_(list, row, field, value) {
  list.sheet.getRange(row, list.cols[field]).setValue(value);
}

function findHeaderRow_(values) {
  for (var r = 0; r < values.length; r++) {
    if (findColumn_(values[r], HEADERS.rsvp)) return r + 1;
  }
  throw fail_('setup', 'The Guest List tab has no "' + HEADERS.rsvp + '" column.');
}

// Returns the column number of a heading, or 0.
function findColumn_(cells, title, from) {
  for (var c = (from || 1); c <= cells.length; c++) {
    if (heading_(cells[c - 1]) === heading_(title)) return c;
  }
  return 0;
}

function heading_(value) {
  return string_(value).toLowerCase().replace(/[\u2018\u2019]/g, "'");
}

function columnIsEmpty_(values, col) {
  return values.every(function (cells) { return col > cells.length || cells[col - 1] === ''; });
}

function columnLetter_(col) {
  var letters = '';
  while (col > 0) {
    letters = String.fromCharCode(65 + (col - 1) % 26) + letters;
    col = Math.floor((col - 1) / 26);
  }
  return letters;
}

function withLock_(work) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return work(); } finally { lock.releaseLock(); }
}

/* ---------- Small helpers ---------- */

function string_(value) {
  return value === null || value === undefined ? '' : String(value).trim();
}

function array_(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw fail_('invalid', 'Could not read the request.');
  return value;
}

function isWhole_(value) {
  return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
}

function number_(value, fallback) {
  var n = value === '' ? NaN : Number(value);
  return isFinite(n) ? Math.round(n) : fallback;
}

// For matching only: ignores capitals, accents, periods and extra spaces.
function normalize_(value) {
  return string_(value).normalize('NFD').replace(/[\u0300-\u036f.]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();
}

function text_(value, title) {
  var clean = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (!clean) throw fail_('invalid', title + ' is required.');
  if (clean.length > MAX_TEXT) throw fail_('invalid', title + ' is too long.');
  return clean;
}

// The leading apostrophe tells Sheets to keep the value as plain text.
function asText_(value) {
  return "'" + value;
}

function oneOf_(value, allowed, title) {
  if (allowed.indexOf(value) === -1) throw fail_('invalid', title + ' is not one of the choices.');
  return value;
}

function has_(object, key) {
  return typeof key === 'string' && Object.prototype.hasOwnProperty.call(object, key);
}

function fail_(code, message) {
  var err = new Error(message);
  err.code = code;
  return err;
}
