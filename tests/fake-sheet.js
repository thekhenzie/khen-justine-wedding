// A small stand-in for Google Sheets, so apps-script/Code.gs can run on this computer.
// All names are made up.
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');

function FakeSheet(name, rows, cols) {
  this.name = name;
  this.cells = [];
  this.writes = 0;
  for (var r = 0; r < rows; r++) {
    this.cells.push([]);
    for (var c = 0; c < cols; c++) this.cells[r].push('');
  }
}
FakeSheet.prototype.getName = function () { return this.name; };
FakeSheet.prototype.getMaxColumns = function () { return this.cells[0].length; };
FakeSheet.prototype.insertColumnsAfter = function (after, n) {
  this.cells.forEach(function (row) {
    for (var i = 0; i < n; i++) row.splice(after, 0, '');
  });
};
FakeSheet.prototype.getDataRange = function () {
  return this.getRange(1, 1, this.cells.length, this.cells[0].length);
};
FakeSheet.prototype.getRange = function (row, col, numRows, numCols) {
  var sheet = this;
  if (row < 1 || col < 1 || row > sheet.cells.length || col > sheet.cells[0].length) {
    throw new Error('Range is outside the sheet');
  }
  function raw() { return sheet.cells[row - 1][col - 1]; }
  function value(v) { return v && v.formula ? '#formula' : v; }
  function store(v) {
    sheet.writes++;
    if (typeof v === 'string' && v.charAt(0) === "'") v = v.slice(1);
    else if (typeof v === 'string' && v.charAt(0) === '=') v = { formula: v };
    sheet.cells[row - 1][col - 1] = v;
  }
  return {
    getValue: function () { return value(raw()); },
    getFormula: function () { var v = raw(); return v && v.formula ? v.formula : ''; },
    setValue: function (v) { store(v); return this; },
    setFormula: function (f) { store(f); return this; },
    getValues: function () {
      return sheet.cells.slice(row - 1, row - 1 + (numRows || 1)).map(function (r) {
        return r.slice(col - 1, col - 1 + (numCols || 1)).map(value);
      });
    },
    copyTo: function () { }
  };
};

var FIRST = 19, LAST = 48;

// Same layout as the real tab: totals on top, header on row 18, guests from row 19.
// opts.shift adds that many blank columns on the left and blank rows on top.
function buildSheet(people, opts) {
  opts = opts || {};
  var s = opts.shift || 0;
  var sheet = new FakeSheet('Guest List 👪', 60 + s, 20 + s);
  function put(row, col, v) { sheet.cells[row - 1 + s][col - 1 + s] = v; }
  put(2, 3, 'GUEST LIST 💐');
  put(7, 3, 'INVITATIONS');
  put(8, 3, 'Invited Guests');
  put(10, 6, 'Waiting Confirmation');
  put(10, 7, { formula: '=countif(K19:K48,"WAITING")' });
  put(17, 3, 'GUEST LIST');
  ['Name', 'Table Number', '', 'Name', 'Age Group', 'Category', 'Guest of', 'Invitation Sent', "RSVP'd?"]
    .forEach(function (h, i) { put(18, 3 + i, h); });
  if (!opts.beforeSetup) { put(18, 12, 'Invitation'); put(18, 13, 'Name from RSVP'); }
  for (var r = FIRST; r <= LAST; r++) {
    put(r, 8, 'Family'); put(r, 9, 'Both'); put(r, 10, false); put(r, 11, 'WAITING');
  }
  people.forEach(function (p) {
    put(p.row, 3, p.name);
    put(p.row, 6, { formula: '=CONCATENATE(C' + p.row + '," ",D' + p.row + ')' });
    put(p.row, 7, p.age === undefined ? 'Adult' : p.age);
    put(p.row, 8, p.category || 'Family');
    put(p.row, 9, p.of || 'Both');
    put(p.row, 10, !!p.sent);
    put(p.row, 11, p.rsvp || 'WAITING');
    if (p.inv) put(p.row, 12, p.inv);
    if (p.rsvpName) put(p.row, 13, p.rsvpName);
  });
  return sheet;
}

// Loads the real Code.gs around a fake sheet. tokens maps a login token to an email.
function loadScript(sheet, opts) {
  opts = opts || {};
  var tokens = opts.tokens || { good: 'Owner@Example.com', stranger: 'stranger@example.com' };
  var props = { ADMIN_EMAILS: opts.adminEmails === undefined ? 'owner@example.com, second@example.com' : opts.adminEmails };
  if (opts.notifyEmails) props.NOTIFY_EMAILS = opts.notifyEmails;
  var mails = [];
  var other = new FakeSheet('Table Plan', 5, 5);
  var sheets = [other, sheet];
  var book = {
    getSheets: function () { return sheets; },
    insertSheet: function (name) { var s = new FakeSheet(name, 12, 10); sheets.push(s); return s; }
  };
  var log = [];
  var context = {
    SpreadsheetApp: {
      getActiveSpreadsheet: function () { return book; },
      flush: function () { }
    },
    LockService: { getScriptLock: function () { return { waitLock: function () { }, releaseLock: function () { } }; } },
    PropertiesService: {
      getScriptProperties: function () { return { getProperty: function (k) { return props[k] || null; } }; }
    },
    UrlFetchApp: {
      fetch: function (url, o) {
        var email = tokens[JSON.parse(o.payload).idToken];
        return {
          getResponseCode: function () { return email ? 200 : 400; },
          getContentText: function () { return JSON.stringify(email ? { users: [{ email: email }] } : { error: {} }); }
        };
      }
    },
    MailApp: {
      sendEmail: function (to, subject, body) {
        if (opts.mailFails) throw new Error('Service invoked too many times for one day: email.');
        mails.push({ to: to, subject: subject, body: body });
      }
    },
    ContentService: {
      MimeType: { JSON: 'json', TEXT: 'text' },
      createTextOutput: function (t) { return { text: t, setMimeType: function () { return this; } }; }
    },
    Logger: { log: function (m) { log.push(m); } },
    console: { error: function () { } }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'apps-script', 'Code.gs'), 'utf8'), context);
  return {
    post: function (body) { return JSON.parse(context.doPost({ postData: { contents: JSON.stringify(body) } }).text); },
    postRaw: function (text) { return JSON.parse(context.doPost({ postData: { contents: text } }).text); },
    setup: function () { context.setup(); },
    testEmail: function () { context.testEmail(); },
    mails: mails,
    log: log,
    tab: function (name) { return sheets.filter(function (s) { return s.getName() === name; })[0]; },
    other: other
  };
}

module.exports = { buildSheet: buildSheet, loadScript: loadScript };
