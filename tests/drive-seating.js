// Uses seating.html the way a person would and writes the outcome into the page title.
(function () {
  function $(id) { return document.getElementById(id); }
  function wait(test, what) {
    return new Promise(function (done, fail) {
      var tries = 0;
      (function look() {
        if (test()) return done();
        if (++tries > 1200) return fail(new Error('Timed out: ' + what + ' | ' + $('syncStatus').textContent + ' | ' + $('toast').textContent));
        setTimeout(look, 10);
      })();
    });
  }
  function check(ok, what) { if (!ok) throw new Error(what + ' | ' + $('syncStatus').textContent + ' | ' + $('toast').textContent); }
  function saved() { return wait(function () { return $('syncStatus').textContent === 'All changes saved'; }, 'saved'); }
  function chip(name) { return Array.from(document.querySelectorAll('.chip')).filter(function (c) { return c.querySelector('.name').textContent === name; })[0]; }
  function table(name) { return Array.from(document.querySelectorAll('.table')).filter(function (t) { return t.querySelector('.tname').textContent === name; })[0]; }
  function seat(name, n) { return table(name).querySelector('[data-seat-index="' + (n - 1) + '"]'); }
  function who(name, n) { var s = seat(name, n).querySelector('.sname'); return s ? s.textContent : ''; }
  function press(label) { Array.from($('dlgActions').children).filter(function (b) { return b.textContent === label; })[0].click(); }
  function post(body) { return fetch('/guest-list', { method: 'POST', body: JSON.stringify(Object.assign({ token: 'good' }, body)) }).then(function (r) { return r.json(); }); }
  function row(n) { return post({ action: 'seating' }).then(function (r) { return r.data.guests.filter(function (g) { return g.row === n; })[0]; }); }
  function addTable(name) { $('addTableBtn').click(); $('dlgBody').querySelector('input').value = name; press('Add table'); }
  function drag(from, to) {
    var data = new DataTransfer();
    from.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: data }));
    to.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }));
    from.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: data }));
  }
  var version;

  wait(function () { return $('veil').hidden; }, 'load').then(function () {
    check($('statTotal').textContent === '7' && $('statSeated').textContent === '0', 'totals');
    check(!document.querySelector('.chip b'), 'name was treated as HTML');
    check(chip('Carlo Reyes').classList.contains('declined'), 'declined mark, with the name from the RSVP');
    check(/invitation \(2\)/.test($('pool').textContent) && !chip('Vic Uy').draggable, 'not yet invited list');
    addTable('Family One');
    addTable('family one');
    check(!$('modal').hidden && /already has that name/.test($('dlgBody').textContent), 'same table name refused');
    press('Cancel');
    addTable('Friends');
    chip('Ana Peña').click(); seat('Family One', 2).click();
    drag(chip('Ben Peña'), seat('Friends', 1));
    check(who('Family One', 2) === 'Ana Peña' && who('Friends', 1) === 'Ben Peña', 'shown at once');
    check(seat('Family One', 2).classList.contains('confirmed') && !seat('Friends', 1).classList.contains('confirmed'), 'confirmed seat marked');
    check(/1 confirmed/.test(table('Family One').textContent) && $('statConfirmed').textContent === '1', 'confirmed counts');
    return saved();
  }).then(function () { return row(20); }).then(function (ben) {
    check(ben.table === 'Friends' && ben.seat === 1, 'dragged seat saved');
    drag(seat('Friends', 1), seat('Family One', 2)); // swap
    return saved();
  }).then(function () { return row(19); }).then(function (ana) {
    check(ana.table === 'Friends' && ana.seat === 1, 'swap saved');
    $('undoBtn').click();
    check(who('Family One', 2) === 'Ana Peña', 'undo');
    return saved();
  }).then(function () { return row(19); }).then(function (ana) {
    check(ana.table === 'Family One' && ana.seat === 2, 'undo saved');
    table('Friends').querySelector('.tname').click();
    $('dlgBody').querySelector('input').value = 'Best Friends';
    press('Save');
    return saved();
  }).then(function () { return row(20); }).then(function (ben) {
    check(ben.table === 'Best Friends', 'renamed table follows to the guest');
    return fetch('/offline');
  }).then(function () {
    chip('Tess <b>Bold</b>').click(); seat('Best Friends', 3).click();
    return wait(function () { return /retrying/.test($('syncStatus').textContent); }, 'retry notice');
  }).then(saved).then(function () { return row(26); }).then(function (tess) {
    check(tess.table === 'Best Friends' && tess.seat === 3, 'saved after retry');
    // Another person seats Lia while this page moves Ana: both must survive.
    return post({ action: 'saveSeating', seats: [{ row: 21, name: 'Lia Peña', from: { table: '', seat: 0 }, table: 'Best Friends', seat: 5 }] });
  }).then(function (r) {
    check(r.ok, 'other person');
    seat('Family One', 2).click(); seat('Family One', 4).click();
    return saved();
  }).then(function () {
    check(who('Best Friends', 5) === 'Lia Peña' && who('Family One', 4) === 'Ana Peña', 'both changes kept');
    check($('undoBtn').disabled, 'undo cleared after another person\'s change');
    // A change made while a save is on its way must not be lost.
    seat('Family One', 4).click(); seat('Family One', 6).click();
    return wait(function () { return !hiddenSaving(); }, 'sending');
  }).then(function () {
    seat('Best Friends', 5).click(); seat('Family One', 7).click();
    return new Promise(function (r) { setTimeout(r, 1500); }).then(saved);
  }).then(function () { return Promise.all([row(19), row(21)]); }).then(function (r) {
    check(r[0].seat === 6 && r[1].table === 'Family One' && r[1].seat === 7, 'change during a save ' + JSON.stringify(r));
    // Someone else takes the seat this page is about to use.
    return post({ action: 'saveSeating', seats: [{ row: 22, name: 'Same Name', from: { table: '', seat: 0 }, table: 'Family One', seat: 1 }] });
  }).then(function () {
    chip('Carlo Reyes').click(); seat('Family One', 1).click();
    return wait(function () { return /wasn't saved/.test($('toast').textContent); }, 'clash notice');
  }).then(function () {
    check(who('Family One', 1) === 'Same Name' && chip('Carlo Reyes'), 'latest plan shown after clash');
    $('nameInput').value = 'New Person';
    $('addNamesBtn').click(); press('Add guest');
    return wait(function () { return chip('New Person'); }, 'guest added');
  }).then(function () {
    chip('New Person').click(); seat('Family One', 9).click();
    seat('Family One', 9).click(); $('selEdit').click(); press('Remove guest');
    press('Remove');
    return wait(function () { return $('statTotal').textContent === '7' && !who('Family One', 9); }, 'guest removed');
  }).then(function () {
    table('Best Friends').querySelectorAll('.tmenu button')[1].click(); press('Delete');
    return saved();
  }).then(function () { return row(20); }).then(function (ben) {
    check(ben.table === '' && ben.seat === 0 && chip('Ben Peña'), 'deleting a table unseats its guests');
    chip('Wes Yu').querySelectorAll('button')[1].click(); press('Remove');
    return wait(function () { return !chip('Wes Yu') && /Removed/.test($('toast').textContent); }, 'name dropped');
  }).then(function () {
    chip('Vic Uy').querySelector('button').click(); press('Add guest');
    return wait(function () { return $('statTotal').textContent === '8'; }, 'invited from the list');
  }).then(function () {
    check(chip('Vic Uy').draggable && !document.querySelector('.maybe-title'), 'now a guest');
    chip('Carlo Reyes').querySelector('button').click();
    check($('dlgBody').querySelector('input').value === 'Carl Reyes Jr.', 'edits the name in the sheet');
    press('Save');
    return wait(function () { return /Saved Carl/.test($('toast').textContent); }, 'edit saved');
  }).then(function () {
    document.title = 'PASS';
  }).catch(function (err) { document.title = 'FAIL ' + err.message; });

  function hiddenSaving() { version = (version || 0) + 1; return version < 85; } // about 850 ms, mid-save
})();
