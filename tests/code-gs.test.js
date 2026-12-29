// Run with: node tests/code-gs.test.js
'use strict';
var assert = require('assert');
var fake = require('./fake-sheet');

var PEOPLE = [
  { row: 19, name: 'Ana Peña ', inv: 'Peña Family' },
  { row: 20, name: 'Ben Peña', inv: 'Peña Family' },
  { row: 21, name: 'Carl Reyes Jr.' },
  { row: 22, name: 'Same Name' },
  { row: 23, name: 'Same Name' },
  { row: 26, name: 'Dina Cruz', rsvp: 'YES', sent: true }
];

function start(people, opts) {
  var sheet = fake.buildSheet(people || PEOPLE, opts);
  var script = fake.loadScript(sheet, opts);
  return {
    sheet: sheet,
    script: script,
    post: script.post,
    admin: function (action, extra) {
      return script.post(Object.assign({ action: action, token: 'good' }, extra));
    },
    cell: function (row, col) { return sheet.cells[row - 1][col - 1]; }
  };
}
function refused(reply, code) {
  assert.strictEqual(reply.ok, false, 'expected a refusal, got ' + JSON.stringify(reply));
  assert.strictEqual(reply.error, code);
}
function okay(reply) {
  assert.strictEqual(reply.ok, true, JSON.stringify(reply));
  return reply.data;
}
function byRow(data, row) { return data.guests.filter(function (g) { return g.row === row; })[0]; }

var T1 = { id: 't1', name: 'Family One', shape: 'round', seats: 10, x: 20, y: 30, rotation: 0, order: 0 };
var T2 = { id: 't2', name: 'Friends', shape: 'long', seats: 8, x: 400, y: 30, rotation: 90, order: 1 };
function seated() {
  var t = start();
  t.script.setup();
  okay(t.admin('saveSeating', { tables: [T1, T2], seats: [
    { row: 19, name: 'Ana Peña', from: { table: '', seat: 0 }, table: 'Family One', seat: 2 },
    { row: 20, name: 'Ben Peña', from: { table: '', seat: 0 }, table: 'Friends', seat: 1 }] }));
  return t;
}

var tests = {
  'finds an invitation by label or by any member, ignoring accents, case, spaces and periods': function () {
    var t = start();
    ['Peña Family', 'pena  family', ' ANA PENA', 'ben peña'].forEach(function (name) {
      var d = okay(t.post({ action: 'lookup', name: name }));
      assert.deepStrictEqual(d.guests.map(function (g) { return g.name; }), ['Ana Peña', 'Ben Peña']);
      assert.strictEqual(d.label, 'Peña Family');
    });
    assert.strictEqual(okay(t.post({ action: 'lookup', name: 'carl reyes jr' })).guests.length, 1);
  },
  'a lookup reveals only names, answers and who can be answered for': function () {
    var d = okay(start().post({ action: 'lookup', name: 'Dina Cruz' }));
    assert.deepStrictEqual(d, { label: 'Dina Cruz', main: 'Dina Cruz', guests: [{ name: 'Dina Cruz', rsvpName: '', rsvp: 'YES', editable: true }] });
  },
  'unknown, empty and shared names are refused without details': function () {
    var t = start();
    refused(t.post({ action: 'lookup', name: 'Nobody' }), 'not_found');
    refused(t.post({ action: 'lookup', name: ' . ' }), 'not_found');
    refused(t.post({ action: 'lookup' }), 'not_found');
    var r = t.post({ action: 'lookup', name: 'same name' });
    refused(r, 'ambiguous');
    assert.strictEqual(r.data, undefined);
  },
  'an exact label wins over a person with the same name': function () {
    var t = start([{ row: 19, name: 'Eve', inv: 'Lim' }, { row: 20, name: 'Lim' }]);
    assert.strictEqual(okay(t.post({ action: 'lookup', name: 'lim' })).guests[0].name, 'Eve');
  },
  'respond writes YES and NO, and keeps a changed name apart': function () {
    var t = start();
    var d = okay(t.post({
      action: 'respond', name: 'ana pena', guests: ['Ana Peña', 'Ben Peña'],
      responses: [{ name: 'Ana Peña', attending: true }, { name: 'Benjamin Peña', attending: false }]
    }));
    assert.strictEqual(d.attending, 1);
    assert.strictEqual(t.cell(19, 11), 'YES');
    assert.strictEqual(t.cell(20, 11), 'NO');
    assert.strictEqual(t.cell(19, 13), '');
    assert.strictEqual(t.cell(20, 13), 'Benjamin Peña');
    assert.strictEqual(t.cell(20, 3), 'Ben Peña');
    var again = okay(t.post({ action: 'lookup', name: 'Ben Peña' }));
    assert.deepStrictEqual(again.guests[1], { name: 'Ben Peña', rsvpName: 'Benjamin Peña', rsvp: 'NO', editable: true });
  },
  'the main guest answers for everyone, others only for themselves': function () {
    var t = start([
      { row: 19, name: 'Kit Mora', inv: 'Rhea Mora' }, { row: 20, name: 'Rhea Mora', inv: 'Rhea Mora' },
      { row: 21, name: 'Mora Seat 3', inv: 'Rhea Mora' }
    ]);
    function who(name) {
      var d = okay(t.post({ action: 'lookup', name: name }));
      assert.strictEqual(d.main, 'Rhea Mora');
      return d.guests.map(function (g) { return g.editable; }).join();
    }
    assert.strictEqual(who('rhea mora'), 'true,true,true');
    assert.strictEqual(who('KIT mora'), 'true,false,false');
    var names = ['Kit Mora', 'Rhea Mora', 'Mora Seat 3'];
    var d = okay(t.post({ action: 'respond', name: 'Kit Mora', guests: names,
      responses: [{ name: 'Kit Mora', attending: true }, { name: 'Hacked', attending: false }, { name: '', attending: false }] }));
    assert.strictEqual(d.attending, 1);
    assert.deepStrictEqual([19, 20, 21].map(function (r) { return t.cell(r, 11); }), ['YES', 'WAITING', 'WAITING']);
    assert.strictEqual(t.cell(20, 13), '');
    okay(t.post({ action: 'respond', name: 'Rhea Mora', guests: names,
      responses: [{ name: 'Kit Mora', attending: true }, { name: 'Rhea Mora', attending: true }, { name: 'Leo Mora', attending: true }] }));
    assert.strictEqual(who('leo mora'), 'false,false,true');
  },
  'an RSVP emails the couple, once per change': function () {
    var t = start(), mails = t.script.mails;
    var family = { action: 'respond', name: 'ana pena', guests: ['Ana Peña', 'Ben Peña'],
      responses: [{ name: 'Ana Peña', attending: true }, { name: 'Benjamin Peña', attending: false }] };
    okay(t.post(family));
    assert.strictEqual(mails.length, 1);
    assert.strictEqual(mails[0].to, 'owner@example.com,second@example.com');
    assert.strictEqual(mails[0].subject, "💌 Ana Peña RSVP'd: 1 coming, 1 not coming");
    assert(mails[0].body.indexOf('✅ Ana Peña is coming\n❌ Benjamin Peña (on your list as Ben Peña) is not coming\n') === 0, mails[0].body);
    assert(mails[0].body.indexOf('So far: 2 coming, 1 not coming, 3 still to reply.') > 0, mails[0].body);
    okay(t.post(family)); // sent twice, nothing new
    assert.strictEqual(mails.length, 1);
    okay(t.post({ action: 'respond', name: 'Benjamin Peña', guests: ['Ana Peña', 'Ben Peña'],
      responses: [{ name: 'x', attending: false }, { name: 'Benjamin Peña', attending: true }] }));
    assert.strictEqual(mails[1].subject, '💌 Benjamin Peña updated their RSVP: 1 coming');
    okay(t.post({ action: 'respond', name: 'Carl Reyes Jr.', guests: ['Carl Reyes Jr.'], responses: [{ name: 'Carl Reyes Jr.', attending: false }] }));
    assert.strictEqual(mails[2].subject, "😢 Carl Reyes Jr. RSVP'd: 1 not coming");
  },
  'RSVPs still save when the email fails, and other addresses can be used': function () {
    var reply = { action: 'respond', name: 'Carl Reyes Jr.', guests: ['Carl Reyes Jr.'], responses: [{ name: 'Carl Reyes Jr.', attending: true }] };
    var t = start(null, { mailFails: true });
    assert.deepStrictEqual(okay(t.post(reply)), { attending: 1 });
    assert.strictEqual(t.cell(21, 11), 'YES');
    t = start(null, { notifyEmails: 'both@example.com' });
    okay(t.post(reply));
    t.script.testEmail();
    assert.deepStrictEqual(t.script.mails.map(function (m) { return m.to; }), ['both@example.com', 'both@example.com']);
    t = start(null, { adminEmails: '' });
    okay(t.post(reply));
    assert.strictEqual(t.script.mails.length, 0);
  },
  'lookups and changes made by the couple send no email': function () {
    var t = start();
    okay(t.post({ action: 'lookup', name: 'Dina Cruz' }));
    okay(t.admin('setRsvp', { guest: { row: 26, name: 'Dina Cruz' }, rsvp: 'NO' }));
    assert.strictEqual(t.script.mails.length, 0);
  },
  'with no one named like the invitation, the first person is the main guest': function () {
    var t = start([{ row: 19, name: 'Rom Dizon Jr.', inv: 'Rom Dizon' }, { row: 20, name: 'Jo Dizon', inv: 'Rom Dizon' }]);
    function who(name) { return okay(t.post({ action: 'lookup', name: name })).guests.map(function (g) { return g.editable; }).join(); }
    assert.strictEqual(who('Rom Dizon'), 'true,true');
    assert.strictEqual(who('Rom Dizon Jr'), 'true,true');
    assert.strictEqual(who('Jo Dizon'), 'false,true');
  },
  'respond stores formula-like names as text': function () {
    var t = start();
    okay(t.post({ action: 'respond', name: 'Dina Cruz', guests: ['Dina Cruz'], responses: [{ name: '=1+1', attending: true }] }));
    assert.strictEqual(t.cell(26, 13), '=1+1');
  },
  'respond refuses a changed invitation or bad answers, writing nothing': function () {
    var t = start();
    refused(t.post({ action: 'respond', name: 'Ana Peña', guests: ['Ana Peña'], responses: [{ name: 'Ana Peña', attending: true }] }), 'changed');
    refused(t.post({ action: 'respond', name: 'Dina Cruz', guests: ['Dina Cruz'], responses: [] }), 'invalid');
    refused(t.post({ action: 'respond', name: 'Dina Cruz', guests: ['Dina Cruz'], responses: [{ name: '', attending: true }] }), 'invalid');
    refused(t.post({ action: 'respond', name: 'Dina Cruz', guests: ['Dina Cruz'], responses: [{ name: new Array(82).join('x'), attending: true }] }), 'invalid');
    refused(t.post({ action: 'respond', name: 'Dina Cruz', guests: ['Dina Cruz'], responses: [{ name: 'Dina', attending: 'yes' }] }), 'invalid');
    assert.strictEqual(t.sheet.writes, 0);
  },
  'admin actions need an approved login': function () {
    var t = start();
    refused(t.post({ action: 'list' }), 'auth');
    refused(t.post({ action: 'list', token: 'bad' }), 'auth');
    refused(t.post({ action: 'list', token: 'stranger' }), 'auth');
    refused(t.post({ action: 'remove', token: 'stranger', guest: { row: 19, name: 'Ana Peña' } }), 'auth');
    refused(start(PEOPLE, { adminEmails: '' }).admin('list'), 'auth');
    assert.strictEqual(t.sheet.writes, 0);
  },
  'list returns named guests only': function () {
    var d = okay(start().admin('list'));
    assert.strictEqual(d.guests.length, 6);
    assert.strictEqual(d.free, 22);
    assert.deepStrictEqual(byRow(d, 26), {
      row: 26, name: 'Dina Cruz', ageGroup: 'Adult', category: 'Family', guestOf: 'Both',
      sent: true, rsvp: 'YES', invitation: '', rsvpName: '', table: '', seat: 0
    });
  },
  'a guest whose RSVP cell was cleared still counts as waiting': function () {
    var t = start();
    t.sheet.cells[20][10] = '';
    t.sheet.cells[54][2] = 'a note below the list';
    var d = okay(t.admin('list'));
    assert.strictEqual(d.guests.length, 6);
    assert.strictEqual(byRow(d, 21).rsvp, 'WAITING');
  },
  'extra spaces in the sheet do not look like a changed name': function () {
    var t = start([{ row: 19, name: 'Gil  Tan' }]);
    okay(t.post({ action: 'respond', name: 'gil tan', guests: ['Gil  Tan'], responses: [{ name: 'Gil  Tan', attending: true }] }));
    assert.strictEqual(t.cell(19, 13), '');
  },
  'unknown actions, built-in names and broken requests are refused': function () {
    var t = start();
    refused(t.admin('nope'), 'invalid');
    refused(t.admin('constructor'), 'invalid');
    refused(t.script.postRaw('not json'), 'invalid');
    refused(t.script.postRaw('null'), 'invalid');
  },
  'marks invitations sent and not sent': function () {
    var t = start();
    var both = [{ row: 19, name: 'Ana Peña' }, { row: 20, name: 'Ben Peña' }];
    var d = okay(t.admin('setSent', { guests: both, sent: true }));
    assert.strictEqual(byRow(d, 20).sent, true);
    assert.strictEqual(t.cell(19, 10), true);
    okay(t.admin('setSent', { guests: both, sent: false }));
    assert.strictEqual(t.cell(19, 10), false);
    refused(t.admin('setSent', { guests: both, sent: 'true' }), 'invalid');
    refused(t.admin('setSent', { guests: [], sent: true }), 'invalid');
  },
  'one stale row stops the whole change': function () {
    var t = start();
    refused(t.admin('setSent', { guests: [{ row: 19, name: 'Ana Peña' }, { row: 20, name: 'Someone Else' }], sent: true }), 'stale');
    refused(t.admin('remove', { guest: { row: 24, name: '' } }), 'stale');
    refused(t.admin('remove', { guest: { row: 2, name: 'GUEST LIST' } }), 'stale');
    assert.strictEqual(t.sheet.writes, 0);
  },
  'sets an RSVP by hand': function () {
    var t = start();
    okay(t.admin('setRsvp', { guest: { row: 21, name: 'Carl Reyes Jr.' }, rsvp: 'NO' }));
    assert.strictEqual(t.cell(21, 11), 'NO');
    refused(t.admin('setRsvp', { guest: { row: 21, name: 'Carl Reyes Jr.' }, rsvp: 'MAYBE' }), 'invalid');
  },
  'groups, joins and ungroups': function () {
    var t = start();
    var carl = { row: 21, name: 'Carl Reyes Jr.' }, dina = { row: 26, name: 'Dina Cruz' };
    okay(t.admin('group', { guests: [carl, dina], label: ' Reyes  Cruz ' }));
    assert.strictEqual(t.cell(21, 12), 'Reyes Cruz');
    assert.strictEqual(okay(t.post({ action: 'lookup', name: 'dina cruz' })).guests.length, 2);
    okay(t.admin('group', { guests: [carl, dina], label: 'Reyes and Cruz' }));
    refused(t.admin('group', { guests: [carl], label: 'pena family' }), 'label_exists');
    var d = okay(t.admin('group', { guests: [carl], label: 'pena family', join: true }));
    assert.strictEqual(byRow(d, 21).invitation, 'Peña Family');
    okay(t.admin('ungroup', { guests: [carl, dina] }));
    assert.strictEqual(t.cell(21, 12), '');
    refused(t.admin('group', { guests: [carl], label: '  ' }), 'invalid');
  },
  'a label may match a member but not an outsider': function () {
    var t = start();
    var carl = { row: 21, name: 'Carl Reyes Jr.' };
    refused(t.admin('group', { guests: [carl], label: 'Dina Cruz', join: true }), 'label_is_name');
    okay(t.admin('group', { guests: [carl], label: 'Carl Reyes Jr' }));
  },
  'an invitation holds at most 20 people': function () {
    var people = [];
    for (var i = 0; i < 21; i++) people.push({ row: 19 + i, name: 'Guest ' + i });
    var t = start(people);
    var picks = people.map(function (p) { return { row: p.row, name: p.name }; });
    refused(t.admin('group', { guests: picks, label: 'Big' }), 'too_many');
    okay(t.admin('group', { guests: picks.slice(0, 20), label: 'Big' }));
    refused(t.admin('group', { guests: picks.slice(20), label: 'Big', join: true }), 'too_many');
  },
  'adds after the last named guest and fills the second name column': function () {
    var t = start();
    var d = okay(t.admin('add', { name: ' New  Guest ', ageGroup: 'Kid', category: 'Work', guestOf: 'Tine' }));
    assert.deepStrictEqual(byRow(d, 27), {
      row: 27, name: 'New Guest', ageGroup: 'Kid', category: 'Work', guestOf: 'Tine',
      sent: false, rsvp: 'WAITING', invitation: '', rsvpName: '', table: '', seat: 0
    });
    assert.strictEqual(t.cell(27, 6).formula, '=CONCATENATE(C27," ",D27)');
    refused(t.admin('add', { name: '', ageGroup: '', category: 'Work', guestOf: 'Tine' }), 'invalid');
    refused(t.admin('add', { name: 'X', ageGroup: '', category: 'Nope', guestOf: 'Tine' }), 'invalid');
  },
  'says when the guest area is full': function () {
    var t = start([{ row: 48, name: 'Last One' }]);
    refused(t.admin('add', { name: 'X', ageGroup: '', category: 'Work', guestOf: 'Tine' }), 'full');
    assert.strictEqual(t.sheet.writes, 0);
  },
  'updates details and leaves an unusual category alone': function () {
    var t = start([{ row: 19, name: 'Fay', category: 'Choir' }]);
    var d = okay(t.admin('update', { guest: { row: 19, name: 'Fay' }, name: 'Fay Go', ageGroup: '', category: 'Choir', guestOf: 'Khen' }));
    assert.strictEqual(byRow(d, 19).name, 'Fay Go');
    assert.strictEqual(byRow(d, 19).category, 'Choir');
    assert.strictEqual(byRow(d, 19).guestOf, 'Khen');
  },
  'removing a guest clears details but keeps every row': function () {
    var t = start();
    var before = t.sheet.cells.length;
    var d = okay(t.admin('remove', { guest: { row: 19, name: 'Ana Peña' } }));
    assert.strictEqual(d.guests.length, 5);
    assert.strictEqual(t.sheet.cells.length, before);
    assert.deepStrictEqual([3, 10, 11, 12, 13].map(function (c) { return t.cell(19, c); }), ['', false, 'WAITING', '', '']);
    assert.strictEqual(t.cell(20, 3), 'Ben Peña');
  },
  'setup adds the columns and corrects the total, and is safe to repeat': function () {
    var t = start(PEOPLE.map(function (p) { return { row: p.row, name: p.name }; }), { beforeSetup: true });
    refused(t.post({ action: 'lookup', name: 'Dina Cruz' }), 'setup');
    t.script.setup();
    assert.strictEqual(t.cell(18, 12), 'Invitation');
    assert.strictEqual(t.cell(18, 13), 'Name from RSVP');
    assert.strictEqual(t.cell(10, 7).formula, '=COUNTIFS(C19:C48,"<>",K19:K48,"WAITING")');
    var once = JSON.stringify(t.sheet.cells);
    t.script.setup();
    assert.strictEqual(JSON.stringify(t.sheet.cells), once);
    okay(t.post({ action: 'lookup', name: 'Dina Cruz' }));
  },
  'setup never overwrites a column that is in use': function () {
    var t = start(PEOPLE.map(function (p) { return { row: p.row, name: p.name }; }), { beforeSetup: true });
    t.sheet.cells[29][11] = 'my note';
    t.script.setup();
    assert.strictEqual(t.cell(30, 12), 'my note');
    assert.strictEqual(t.cell(18, 13), 'Invitation');
    assert.strictEqual(t.cell(18, 14), 'Name from RSVP');
  },
  'still works when rows and columns were inserted': function () {
    var t = start(PEOPLE, { shift: 2 });
    okay(t.admin('setRsvp', { guest: { row: 23, name: 'Carl Reyes Jr.' }, rsvp: 'YES' }));
    assert.strictEqual(t.cell(23, 13), 'YES');
    t.script.setup();
    assert.strictEqual(t.cell(12, 9).formula, '=COUNTIFS(E21:E50,"<>",M21:M50,"WAITING")');
  },
  'seating needs setup, but the guest list and RSVPs do not': function () {
    var t = start();
    refused(t.admin('seating'), 'setup');
    okay(t.admin('list'));
    okay(t.post({ action: 'lookup', name: 'Dina Cruz' }));
    okay(t.admin('remove', { guest: { row: 26, name: 'Dina Cruz' } }));
  },
  'setup adds the seat column and layout tab once': function () {
    var t = start();
    t.script.setup();
    assert.strictEqual(t.cell(18, 14), 'Seat');
    var layout = t.script.tab('Seating Layout');
    assert.deepStrictEqual(layout.cells[0].slice(0, 8), ['Table', 'Shape', 'Seats', 'Left', 'Top', 'Rotation', 'Order', 'ID']);
    t.script.setup();
    assert.strictEqual(layout, t.script.tab('Seating Layout'));
    assert.deepStrictEqual(okay(t.admin('seating')).tables, []);
  },
  'seating needs an approved login': function () {
    var t = seated();
    refused(t.post({ action: 'seating' }), 'auth');
    refused(t.post({ action: 'saveSeating', token: 'stranger', tables: [T1] }), 'auth');
  },
  'saves tables and seats, then reads them back': function () {
    var t = seated();
    var d = okay(t.admin('seating'));
    assert.deepStrictEqual(d.tables, [T1, T2]);
    assert.strictEqual(byRow(d, 19).table, 'Family One');
    assert.strictEqual(byRow(d, 19).seat, 2);
    assert.strictEqual(t.cell(19, 4), 'Family One');
  },
  'swaps two guests in one save': function () {
    var t = seated();
    var d = okay(t.admin('saveSeating', { seats: [
      { row: 19, name: 'Ana Peña', from: { table: 'Family One', seat: 2 }, table: 'Friends', seat: 1 },
      { row: 20, name: 'Ben Peña', from: { table: 'Friends', seat: 1 }, table: 'Family One', seat: 2 }] }));
    assert.strictEqual(byRow(d, 20).table, 'Family One');
    assert.strictEqual(byRow(d, 19).seat, 1);
  },
  'renames and removes tables, reusing the cleared row': function () {
    var t = seated();
    var renamed = Object.assign({}, T1, { name: '=Big' });
    okay(t.admin('saveSeating', { tables: [renamed], removedTables: ['t2'], seats: [
      { row: 19, name: 'Ana Peña', from: { table: 'Family One', seat: 2 }, table: '=Big', seat: 2 },
      { row: 20, name: 'Ben Peña', from: { table: 'Friends', seat: 1 }, table: '', seat: 0 }] }));
    assert.strictEqual(t.cell(19, 4), '=Big');
    assert.strictEqual(t.cell(20, 4), '');
    assert.strictEqual(t.cell(20, 14), '');
    okay(t.admin('saveSeating', { tables: [Object.assign({}, T2, { id: 't3' })] }));
    var layout = t.script.tab('Seating Layout');
    assert.strictEqual(layout.cells[2][7], 't3');
    assert.strictEqual(layout.cells[3][0], '');
  },
  'refuses seating that would clash or is out of date, writing nothing': function () {
    var t = seated();
    var before = JSON.stringify([t.sheet.cells, t.script.tab('Seating Layout').cells]);
    function no(code, request) { refused(t.admin('saveSeating', request), code); }
    var carl = { row: 21, name: 'Carl Reyes Jr.', from: { table: '', seat: 0 } };
    function seat(table, n, extra) { return { seats: [Object.assign({}, carl, { table: table, seat: n }, extra)] }; }
    no('stale', seat('Family One', 2));
    no('stale', seat('Family One', 3, { from: { table: 'Friends', seat: 4 } }));
    no('stale', seat('Family One', 3, { name: 'Other' }));
    no('invalid', seat('Nowhere', 1));
    no('invalid', seat('Friends', 9));
    no('invalid', seat('Friends', 1.5));
    no('invalid', { seats: [seat('Friends', 2).seats[0], seat('Friends', 3).seats[0]] });
    no('invalid', { tables: [Object.assign({}, T2, { name: 'family one' })] });
    no('invalid', { tables: [Object.assign({}, T1, { seats: 0 })] });
    no('invalid', { tables: [Object.assign({}, T1, { shape: 'star' })] });
    no('invalid', { tables: [Object.assign({}, T1, { id: '=x' })] });
    no('invalid', { tables: [Object.assign({}, T1, { x: 'left' })] });
    assert.strictEqual(JSON.stringify([t.sheet.cells, t.script.tab('Seating Layout').cells]), before);
  },
  'copes with tables typed by hand': function () {
    var t = seated();
    t.sheet.cells[20][3] = 7;
    var layout = t.script.tab('Seating Layout');
    layout.cells[4][0] = 'Typed Table';
    var d = okay(t.admin('seating'));
    assert.strictEqual(byRow(d, 21).table, '7');
    assert.deepStrictEqual(d.tables[2], { id: 'row5', name: 'Typed Table', shape: 'round', seats: 10, x: 0, y: 0, rotation: 0, order: 5 });
    okay(t.admin('saveSeating', { tables: [Object.assign({}, d.tables[2], { x: 50 })] }));
    assert.strictEqual(layout.cells[4][3], 50);
  },
  'people not yet invited are listed apart from the guests': function () {
    var t = seated();
    var layout = t.script.tab('Seating Layout');
    assert.strictEqual(layout.cells[0][9], 'Not Yet Invited');
    ['Vic Uy', 'dina cruz', 'Wes Yu'].forEach(function (name, i) { layout.cells[1 + i][9] = name; });
    var d = okay(t.admin('seating'));
    assert.deepStrictEqual(d.maybe, ['Vic Uy', 'Wes Yu']); // Dina is already a guest
    assert.strictEqual(d.guests.length, 6);
    assert.strictEqual(d.tables.length, 2);
    refused(t.post({ action: 'lookup', name: 'Vic Uy' }), 'not_found');
    okay(t.admin('add', { name: 'Vic Uy', ageGroup: '', category: 'Sponsor', guestOf: 'Tine' }));
    assert.deepStrictEqual(okay(t.admin('seating')).maybe, ['Wes Yu']);
    assert.deepStrictEqual(okay(t.admin('removeMaybe', { name: 'Wes Yu' })).maybe, []);
    refused(t.admin('removeMaybe', { name: 'Wes Yu' }), 'stale');
    refused(t.post({ action: 'removeMaybe', name: 'Vic Uy' }), 'auth');
    assert.strictEqual(layout.cells[1][0], 'Family One');
  },
  'removing a guest frees the seat': function () {
    var t = seated();
    okay(t.admin('remove', { guest: { row: 19, name: 'Ana Peña' } }));
    assert.strictEqual(t.cell(19, 4), '');
    assert.strictEqual(t.cell(19, 14), '');
  },
  'never touches another tab': function () {
    var t = start();
    okay(t.admin('add', { name: 'New Guest', ageGroup: '', category: 'Work', guestOf: 'Tine' }));
    t.script.setup();
    assert.strictEqual(t.script.other.writes, 0);
  }
};

var failed = 0;
Object.keys(tests).forEach(function (name) {
  try { tests[name](); console.log('ok    ' + name); }
  catch (err) { failed++; console.log('FAIL  ' + name + '\n      ' + err.message); }
});
console.log('\n' + (Object.keys(tests).length - failed) + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
