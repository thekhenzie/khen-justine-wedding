// Runs both pages on this computer against a fake sheet, with a pretend login.
// Nothing here touches the real Google Sheet or Firebase.
//   node tests/dev-server.js   then open http://localhost:8123/admin.html
// ?drive=name also runs tests/drive-name.js inside the page.
'use strict';
var http = require('http');
var fs = require('fs');
var path = require('path');
var fake = require('./fake-sheet');

var ROOT = path.join(__dirname, '..');
var TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };

var sheet, script, offline = 0;
function reset() {
  sheet = fake.buildSheet([
    { row: 19, name: 'Ana Peña', inv: 'Peña Family', sent: true, rsvp: 'YES' },
    { row: 20, name: 'Ben Peña', inv: 'Peña Family' },
    { row: 21, name: 'Lia Peña', age: 'Kid', inv: 'Peña Family' },
    { row: 22, name: 'Same Name', category: 'Friends', of: 'Khen' },
    { row: 23, name: 'Same Name', category: 'Work', of: 'Tine' },
    { row: 24, name: 'Carl Reyes Jr.', age: '', category: 'Choir', rsvp: 'NO', rsvpName: 'Carlo Reyes' },
    { row: 26, name: 'Tess <b>Bold</b>', category: 'Friends' }
  ]);
  script = fake.loadScript(sheet);
  script.setup();
  script.tab('Seating Layout').cells[1][9] = 'Vic Uy';
  script.tab('Seating Layout').cells[2][9] = 'Wes Yu';
}
reset();

var STUB = '<script>(function () {' +
  'var user = { email: "owner@example.com", getIdToken: function () { return Promise.resolve("good"); } };' +
  'var listener; var auth = { currentUser: user, onAuthStateChanged: function (f) { listener = f; setTimeout(function () { f(user); }); },' +
  'signOut: function () { auth.currentUser = null; listener(null); }, signInWithEmailAndPassword: function () { auth.currentUser = user; listener(user); return Promise.resolve(); } };' +
  'var q = { orderBy: function () { return q; }, limit: function () { return q; }, onSnapshot: function () { }, get: function () { return new Promise(function () { }); }, add: function () { return Promise.resolve(); } };' +
  'window.firebase = { initializeApp: function () { }, auth: function () { return auth; }, firestore: function () { return { collection: function () { return q; } }; } };' +
  '})();</script>';

http.createServer(function (req, res) {
  var url = new (require('url').URL)(req.url, 'http://localhost');
  if (url.pathname === '/guest-list' && req.method === 'POST') {
    var body = '';
    req.on('data', function (d) { body += d; });
    // Visiting /offline makes the next request fail, to try out retrying.
    req.on('end', function () {
      if (offline > 0) { offline--; res.statusCode = 500; res.end('offline'); return; }
      setTimeout(function () { res.end(JSON.stringify(script.postRaw(body))); }, 30);
    });
    return;
  }
  if (url.pathname === '/offline') { offline = 1; res.end(); return; }
  if (url.pathname === '/cells') { res.end(JSON.stringify(sheet.cells)); return; }
  var file = path.join(ROOT, decodeURIComponent(url.pathname));
  if (file.indexOf(ROOT + path.sep) !== 0 || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.statusCode = 404; res.end(); return;
  }
  res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
  if (path.extname(file) !== '.html') { res.end(fs.readFileSync(file)); return; }
  reset();
  var drive = (url.searchParams.get('drive') || '').replace(/[^a-z-]/g, '');
  res.end(fs.readFileSync(file, 'utf8')
    .replace(/<script src="https:\/\/www\.gstatic\.com[^>]*><\/script>/g, '')
    .replace('</head>', function () { return STUB + '</head>'; })
    .replace(/PASTE_WEB_APP_URL_HERE|https:\/\/script\.google\.com\/[^"]*/, '/guest-list')
    .replace('</body>', function () { return drive ? '<script src="/tests/drive-' + drive + '.js"></script></body>' : '</body>'; }));
}).listen(+process.env.PORT || 8123, '127.0.0.1', function () { console.log('http://localhost:8123/admin.html'); });
